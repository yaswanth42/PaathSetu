import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  FileText,
  Mic,
  MicOff,
  Send,
  ShieldAlert,
  Volume2,
} from 'lucide-react';
import { api } from '../services/api';
import { useOffline } from '../context/OfflineContext';
import { useSpeechRecognition } from '../hooks/useSpeechRecognition';
import { useSpeechSynthesis } from '../hooks/useSpeechSynthesis';
import type { ExplainSimpleResponse, TutorResponse } from '../types';
import { AiModeBadge, Badge, Card } from '../components/ui';

const QUICK_PROMPTS = [
  'ఈ concept నాకు సులభంగా explain చేయండి.',
  'What is frequency and its SI unit?',
  'Explain wave velocity formula v = fλ with an example.',
  'తరంగ వేగం సూత్రం వివరించండి',
  'Explain quantum tunneling in semiconductors.',
];

export const AiTutorPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const chapterId = Number(searchParams.get('chapterId')) || 1;
  const initialQ = searchParams.get('q') || '';

  const { isOnline } = useOffline();
  const voice = useSpeechRecognition();
  const tts = useSpeechSynthesis();

  const [messages, setMessages] = useState<TutorResponse[]>([]);
  const [question, setQuestion] = useState(initialQ);
  const [voiceLang, setVoiceLang] = useState<'te-IN' | 'en-IN'>('te-IN');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [simpleMap, setSimpleMap] = useState<Record<number, ExplainSimpleResponse>>({});
  const [simpleLoadingId, setSimpleLoadingId] = useState<number | null>(null);

  const handleExplainSimple = async (msg: TutorResponse) => {
    setSimpleLoadingId(msg.id);
    try {
      const res = await api.explainSimply({
        concept_title: msg.question.slice(0, 120),
        original_english: msg.answer_en,
        chapter_id: msg.chapter_id || chapterId,
      });
      setSimpleMap((prev) => ({ ...prev, [msg.id]: res }));
    } catch {
      setError('Could not load simpler explanation right now.');
    } finally {
      setSimpleLoadingId(null);
    }
  };

  useEffect(() => {
    if (!isOnline) return;
    api.getTutorHistory(chapterId).then((hist) => setMessages(hist.reverse())).catch(() => {});
  }, [chapterId, isOnline]);

  const askQuestion = async (text: string) => {
    const q = text.trim();
    if (!q) return;
    if (!isOnline) {
      setError('New AI Tutor questions require connectivity (or a configured local LLM). Your saved lessons remain readable offline in My Downloads.');
      return;
    }
    setSending(true);
    setError('');
    try {
      const res = await api.askTutor({
        question: q,
        chapter_id: chapterId,
        preferred_language: voiceLang === 'te-IN' ? 'te' : 'en',
      });
      setMessages((prev) => [...prev, res]);
      setQuestion('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach AI Tutor.');
    } finally {
      setSending(false);
    }
  };

  const handleVoiceToggle = () => {
    if (voice.listening) {
      voice.stop();
    } else {
      voice.start(voiceLang, (transcript) => setQuestion((prev) => (prev ? `${prev} ${transcript}` : transcript)));
    }
  };

  return (
    <div className="space-y-5 max-w-4xl mx-auto">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Badge variant="indigo">SOURCE-GROUNDED RAG TUTOR</Badge>
            <AiModeBadge mode={messages[messages.length - 1]?.ai_mode || 'DEMO'} />
          </div>
          <h1 className="text-2xl font-bold text-slate-900">AI Tutor (Telugu &amp; English)</h1>
          <p className="text-sm text-slate-600">
            Answers strictly from your selected chapter PDF with real page citations. Unsupported questions are flagged for your teacher instead of guessed.
          </p>
        </div>
      </div>

      {/* Quick Prompts */}
      <div className="flex flex-wrap gap-2">
        {QUICK_PROMPTS.map((qp) => (
          <button
            key={qp}
            type="button"
            onClick={() => askQuestion(qp)}
            disabled={sending}
            className="rounded-full border border-indigo-200 bg-indigo-50/70 px-3 py-1 text-xs font-medium text-indigo-800 hover:bg-indigo-100 lang-te disabled:opacity-50"
          >
            {qp}
          </button>
        ))}
      </div>

      {/* Conversation History */}
      <div className="space-y-4">
        {messages.length === 0 ? (
          <Card className="p-8 text-center text-sm text-slate-500">
            <Bot className="h-8 w-8 text-indigo-500 mx-auto mb-2" />
            Ask a question in Telugu or English using text or microphone below.
            <div className="text-xs mt-1 text-slate-400">
              Try asking an out-of-syllabus question (like quantum tunneling) to test source-grounded refusal &amp; teacher flagging!
            </div>
          </Card>
        ) : (
          messages.map((msg) => (
            <div key={msg.id} className="space-y-2.5">
              {/* Student Bubble */}
              <div className="flex justify-end">
                <div className="max-w-xl rounded-2xl rounded-tr-sm bg-indigo-600 px-4 py-3 text-sm text-white lang-te">
                  {msg.question}
                </div>
              </div>

              {/* Tutor Bubble */}
              <Card className="p-5 space-y-3 border-l-4 border-l-teal-500">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge
                      variant={
                        msg.evidence_status === 'supported'
                          ? 'emerald'
                          : msg.evidence_status === 'partial'
                            ? 'amber'
                            : 'rose'
                      }
                    >
                      {msg.evidence_status === 'supported' && <CheckCircle2 className="h-3 w-3" />}
                      {msg.evidence_status === 'partial' && <AlertTriangle className="h-3 w-3" />}
                      {msg.evidence_status === 'not_found' && <ShieldAlert className="h-3 w-3" />}
                      {msg.evidence_status === 'supported'
                        ? 'Supported by Source'
                        : msg.evidence_status === 'partial'
                          ? 'Partial Source Support'
                          : 'Not Found in Source'}
                    </Badge>
                    <span className="text-[11px] text-slate-500">
                      Match score: {(msg.confidence_score * 100).toFixed(0)}%
                    </span>
                    {msg.flagged_for_teacher && (
                      <Badge variant="amber">Flagged for Teacher Review</Badge>
                    )}
                    {msg.resolved_by_teacher && (
                      <Badge variant="emerald">Teacher Answered</Badge>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    {msg.evidence_status !== 'not_found' && (
                      <button
                        type="button"
                        disabled={simpleLoadingId === msg.id}
                        onClick={() => handleExplainSimple(msg)}
                        className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-800 hover:bg-indigo-100 disabled:opacity-50"
                      >
                        {simpleLoadingId === msg.id ? '...' : 'Explain More Simply'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => tts.speak(msg.answer_te || msg.answer_en, 'te-IN')}
                      className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-teal-50 px-2.5 py-1 text-xs font-medium text-teal-800 hover:bg-teal-100"
                    >
                      <Volume2 className="h-3.5 w-3.5" /> Read Aloud
                    </button>
                  </div>
                </div>

                {/* Telugu Explanation */}
                <div className="rounded-xl bg-indigo-50/50 border border-indigo-100 p-3.5 text-sm text-slate-900 lang-te whitespace-pre-line">
                  {msg.answer_te}
                </div>

                {/* English Answer / Preserved Source */}
                <div className="text-xs text-slate-700 whitespace-pre-line leading-relaxed">
                  {msg.answer_en}
                </div>

                {/* Preserved Technical Terms */}
                {msg.technical_terms?.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {msg.technical_terms.map((t, i) => (
                      <Badge key={i} variant={t.teacher_approved ? 'emerald' : 'slate'}>
                        {t.term_en}{t.teacher_approved ? ' ✓' : ''}
                      </Badge>
                    ))}
                  </div>
                )}

                {/* Genuine Citations */}
                {msg.citations?.length > 0 && (
                  <div className="border-t border-slate-100 pt-3 space-y-1.5">
                    <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      Source References (Verified Textbook Passages)
                    </div>
                    {msg.citations.map((c, idx) => (
                      <div key={idx} className="rounded-lg bg-slate-50 border border-slate-200 p-2.5 text-xs">
                        <div className="flex flex-wrap items-center gap-2 font-semibold text-slate-800">
                          <FileText className="h-3.5 w-3.5 text-indigo-600" />
                          <span>{c.document_title}</span>
                          <Badge variant="indigo">Page {c.page_number}, Para {c.paragraph_index}</Badge>
                          {c.verified !== false && <Badge variant="emerald">Verified</Badge>}
                          {c.heading && <span className="text-[11px] text-slate-500">{c.heading}</span>}
                        </div>
                        <p className="mt-1 text-slate-600 line-clamp-2">{c.snippet}</p>
                      </div>
                    ))}
                  </div>
                )}

                {simpleMap[msg.id] && (
                  <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-3.5 text-xs space-y-2">
                    <div className="font-bold text-indigo-900">Simplified Explanation</div>
                    <p className="text-slate-900 lang-te">{simpleMap[msg.id].simpler_telugu}</p>
                    <p className="text-amber-950 bg-amber-50 border border-amber-200 rounded-lg p-2 lang-te">
                      <strong>ఉదాహరణ:</strong> {simpleMap[msg.id].real_world_example_te}
                    </p>
                    <div className="text-slate-800 font-medium">
                      Follow-up: {simpleMap[msg.id].follow_up_question_en}
                    </div>
                  </div>
                )}

                {/* Teacher Resolution Note */}
                {msg.teacher_resolution && (
                  <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-900">
                    <strong>Teacher Response:</strong> {msg.teacher_resolution}
                  </div>
                )}
              </Card>
            </div>
          ))
        )}
      </div>

      {/* Input Composer + Voice Controls */}
      <Card className="p-4 sticky bottom-20 lg:bottom-4 shadow-card border-indigo-200">
        {error && (
          <div role="alert" aria-live="polite" className="mb-3 rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700">{error}</div>
        )}
        {voice.error && (
          <div className="mb-3 rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-800">{voice.error}</div>
        )}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            askQuestion(question);
          }}
          className="flex flex-wrap sm:flex-nowrap gap-2 items-center"
        >
          <select
            aria-label="Voice input language"
            value={voiceLang}
            onChange={(e) => setVoiceLang(e.target.value as 'te-IN' | 'en-IN')}
            className="rounded-xl border border-slate-300 bg-slate-50 px-2.5 py-2.5 text-xs font-medium"
          >
            <option value="te-IN">తెలుగు Voice</option>
            <option value="en-IN">English Voice</option>
          </select>

          <button
            type="button"
            onClick={handleVoiceToggle}
            aria-label={voice.listening ? 'Stop voice input' : 'Start voice input'}
            className={`rounded-xl border p-2.5 transition ${
              voice.listening
                ? 'border-rose-500 bg-rose-50 text-rose-600 animate-pulse'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {voice.listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
          </button>

          <input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask in Telugu or English... (e.g., What is frequency?)"
            className="flex-1 min-w-[180px] rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm lang-te focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
          />

          <button
            type="submit"
            disabled={sending || !question.trim()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            <Send className="h-4 w-4" /> {sending ? '...' : 'Ask'}
          </button>
        </form>
        <p className="mt-2 text-[11px] text-slate-500">
          Privacy: Voice input is processed transiently by your browser for this question only and is NOT recorded or stored.
          {!voice.supported && ' (Browser voice recognition unavailable — please type above.)'}
        </p>
      </Card>
    </div>
  );
};
