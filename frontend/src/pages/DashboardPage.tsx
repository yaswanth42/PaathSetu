import React, { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Check,
  Copy,
  FileText,
  Mic,
  MicOff,
  Paperclip,
  Plus,
  Send,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useOffline } from '../context/OfflineContext';
import { useSpeechRecognition } from '../hooks/useSpeechRecognition';
import { useSpeechSynthesis } from '../hooks/useSpeechSynthesis';
import {
  loadLocalChatSessions,
  upsertLocalChatSession,
} from '../services/chatHistory';
import type { ExplainSimpleResponse, TutorResponse } from '../types';

const SUGGESTED_PROMPTS = [
  'What is frequency and its SI unit?',
  'Explain wave velocity formula v = fλ with an example.',
  'ఈ concept నాకు సులభంగా explain చేయండి.',
  'తరంగ వేగం సూత్రం వివరించండి',
];

interface AttachedContext {
  name: string;
  kind: 'pdf' | 'text';
  documentId?: number;
  textPreview?: string;
}

export const DashboardPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedSessionId = searchParams.get('sessionId');
  const newChatNonce = searchParams.get('new');
  const requestedChapterId = Number(searchParams.get('chapterId')) || 1;
  const initialQuery = searchParams.get('q') || '';

  const { user } = useAuth();
  const { isOnline } = useOffline();
  const voice = useSpeechRecognition();
  const tts = useSpeechSynthesis();

  const [sessionId, setSessionId] = useState<string>(() => `chat-${Date.now()}`);
  const [chapterId, setChapterId] = useState<number>(requestedChapterId);
  const [messages, setMessages] = useState<TutorResponse[]>([]);
  const [question, setQuestion] = useState(initialQuery);
  const [voiceLang, setVoiceLang] = useState<'te-IN' | 'en-IN'>(
    user?.preferred_language === 'en' ? 'en-IN' : 'te-IN'
  );
  const [attachment, setAttachment] = useState<AttachedContext | null>(null);
  const [uploading, setUploading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [speakingId, setSpeakingId] = useState<number | null>(null);
  const [simpleMap, setSimpleMap] = useState<Record<number, ExplainSimpleResponse>>({});
  const [simpleLoadingId, setSimpleLoadingId] = useState<number | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const endRef = useRef<HTMLDivElement>(null);

  // Start fresh chat when sidebar "New Chat" button is clicked
  useEffect(() => {
    if (!newChatNonce) return;
    tts.stop();
    setSpeakingId(null);
    setSessionId(`chat-${Date.now()}`);
    setMessages([]);
    setQuestion('');
    setAttachment(null);
    setSimpleMap({});
    setError('');
  }, [newChatNonce]);

  // Load saved session when opened from AI Tutor sidebar
  useEffect(() => {
    if (!requestedSessionId) return;
    const sessions = loadLocalChatSessions();
    const found = sessions.find((s) => s.id === requestedSessionId);
    if (found) {
      setSessionId(found.id);
      setMessages(found.messages);
      if (found.chapterId) setChapterId(found.chapterId);
      if (found.attachmentName) {
        setAttachment({ name: found.attachmentName, kind: 'pdf' });
      }
    }
  }, [requestedSessionId]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  useEffect(() => {
    if (!textareaRef.current) return;
    textareaRef.current.style.height = 'auto';
    textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 160)}px`;
  }, [question]);

  const startNewChat = () => {
    tts.stop();
    setSpeakingId(null);
    setSessionId(`chat-${Date.now()}`);
    setMessages([]);
    setQuestion('');
    setAttachment(null);
    setSimpleMap({});
    setError('');
    if (requestedSessionId) {
      setSearchParams({});
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    setError('');

    const lowerName = file.name.toLowerCase();
    if (lowerName.endsWith('.txt') || lowerName.endsWith('.md')) {
      try {
        const text = (await file.text()).trim();
        if (!text) {
          setError('The selected text file is empty.');
          return;
        }
        setAttachment({
          name: file.name,
          kind: 'text',
          textPreview: text.slice(0, 1200),
        });
      } catch {
        setError('Could not read the selected text file.');
      }
      return;
    }

    if (!lowerName.endsWith('.pdf')) {
      setError('Please upload a PDF (.pdf), text (.txt), or Markdown (.md) file.');
      return;
    }

    if (!isOnline) {
      setError('Uploading a PDF requires an internet/server connection.');
      return;
    }

    setUploading(true);
    try {
      const doc = await api.uploadDocument(
        file,
        file.name.replace(/\.pdf$/i, ''),
        chapterId
      );
      setAttachment({
        name: doc.title || file.name,
        kind: 'pdf',
        documentId: doc.id,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to upload file.');
    } finally {
      setUploading(false);
    }
  };

  const askQuestion = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || sending) return;
    if (!isOnline) {
      setError('Sending new questions requires connectivity. Saved lessons are available in My Downloads.');
      return;
    }

    const composedQuestion =
      attachment?.kind === 'text' && attachment.textPreview
        ? `${trimmed}\n\n[Attached excerpt from ${attachment.name}]: ${attachment.textPreview.slice(0, 500)}`
        : trimmed;

    setSending(true);
    setError('');
    try {
      const res = await api.askTutor({
        question: composedQuestion,
        chapter_id: attachment?.documentId ? undefined : chapterId,
        document_id: attachment?.documentId,
        preferred_language: voiceLang === 'te-IN' ? 'te' : 'en',
      });
      const displayMsg: TutorResponse = {
        ...res,
        id: res.id || Date.now(),
        question: trimmed,
        created_at: res.created_at || new Date().toISOString(),
      };
      setMessages((prev) => {
        const next = [...prev, displayMsg];
        upsertLocalChatSession({
          id: sessionId,
          title: next[0].question.slice(0, 80),
          messages: next,
          updatedAt: new Date().toISOString(),
          chapterId,
          attachmentName: attachment?.name,
        });
        return next;
      });
      setQuestion('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach AI Tutor.');
    } finally {
      setSending(false);
    }
  };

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
      setError('Could not load a simpler explanation right now.');
    } finally {
      setSimpleLoadingId(null);
    }
  };

  const handleCopy = async (msg: TutorResponse) => {
    try {
      await navigator.clipboard.writeText(`${msg.answer_te}\n\n${msg.answer_en}`);
      setCopiedId(msg.id);
      setTimeout(() => setCopiedId((curr) => (curr === msg.id ? null : curr)), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleSpeak = (msg: TutorResponse) => {
    if (speakingId === msg.id && tts.speaking) {
      tts.stop();
      setSpeakingId(null);
      return;
    }
    setSpeakingId(msg.id);
    tts.speak(msg.answer_te || msg.answer_en, 'te-IN');
  };

  const handleVoiceToggle = () => {
    if (voice.listening) {
      voice.stop();
    } else {
      voice.start(voiceLang, (transcript) =>
        setQuestion((prev) => (prev ? `${prev} ${transcript}` : transcript))
      );
    }
  };

  const firstName = user?.name ? user.name.trim().split(/\s+/)[0] : '';

  return (
    <div className="flex-1 flex flex-col min-h-[calc(100vh-4rem)] max-w-4xl w-full mx-auto px-4 lg:px-6">
      {/* Subtle chat actions bar when a conversation is active */}
      {messages.length > 0 && (
        <div className="flex items-center justify-between gap-3 py-3 border-b border-slate-200/70">
          <div className="text-xs font-medium text-slate-500 truncate">
            {messages[0].question}
          </div>
          <button
            type="button"
            onClick={startNewChat}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 shrink-0 transition"
          >
            <Plus className="h-3.5 w-3.5" /> New Chat
          </button>
        </div>
      )}

      {/* Scrollable Chat Stream / Empty Welcome State */}
      <div className="flex-1 flex flex-col py-6">
        {messages.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center py-8">
            <div className="h-12 w-12 rounded-2xl bg-gradient-to-br from-indigo-600 to-teal-500 flex items-center justify-center text-white shadow-sm mb-5">
              <Sparkles className="h-6 w-6" />
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
              {firstName ? `Hello, ${firstName}` : 'How can I help you learn today?'}
            </h1>
            <p className="mt-2 text-sm text-slate-500 max-w-md">
              Ask in Telugu or English, attach a PDF or notes file, or speak your question.
            </p>

            <div className="mt-7 grid sm:grid-cols-2 gap-2.5 w-full max-w-2xl">
              {SUGGESTED_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => askQuestion(prompt)}
                  disabled={sending}
                  className="text-left rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 hover:border-indigo-300 hover:bg-indigo-50/40 transition lang-te disabled:opacity-50"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-6 pb-4">
            {messages.map((msg, idx) => (
              <div key={`${msg.id}-${idx}`} className="space-y-4">
                {/* User Message */}
                <div className="flex justify-end">
                  <div className="max-w-[85%] sm:max-w-xl rounded-2xl rounded-br-sm bg-indigo-600 px-4 py-3 text-sm text-white leading-relaxed lang-te shadow-sm">
                    {msg.question}
                  </div>
                </div>

                {/* Assistant Message */}
                <div className="flex items-start gap-3">
                  <div className="h-8 w-8 rounded-xl bg-gradient-to-br from-indigo-600 to-teal-500 text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                    పా
                  </div>
                  <div className="flex-1 min-w-0 space-y-3 rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-sm">
                    {/* Telugu Answer */}
                    <div className="text-sm text-slate-900 lang-te whitespace-pre-line leading-relaxed">
                      {msg.answer_te}
                    </div>

                    {/* English Source / Explanation */}
                    {msg.answer_en && (
                      <div className="border-t border-slate-100 pt-3 text-xs sm:text-sm text-slate-600 whitespace-pre-line leading-relaxed">
                        {msg.answer_en}
                      </div>
                    )}

                    {/* Technical Terms */}
                    {msg.technical_terms?.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {msg.technical_terms.map((t, i) => (
                          <span
                            key={i}
                            className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-medium text-slate-700"
                          >
                            {t.term_en}
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Citations */}
                    {msg.citations?.length > 0 && (
                      <div className="pt-2 space-y-1.5">
                        <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                          Sources
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {msg.citations.map((c, ci) => (
                            <div
                              key={ci}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-600"
                              title={c.snippet}
                            >
                              <FileText className="h-3 w-3 text-indigo-500 shrink-0" />
                              <span className="truncate max-w-[180px]">{c.document_title}</span>
                              <span className="text-slate-400">· p.{c.page_number}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Simpler Explanation Block */}
                    {simpleMap[msg.id] && (
                      <div className="rounded-xl border border-indigo-100 bg-indigo-50/50 p-3.5 text-xs space-y-2">
                        <div className="font-semibold text-indigo-900">Simpler Explanation</div>
                        <p className="text-slate-800 lang-te text-sm">{simpleMap[msg.id].simpler_telugu}</p>
                        <p className="text-slate-700 bg-white border border-indigo-100 rounded-lg p-2.5 lang-te">
                          <strong>ఉదాహరణ:</strong> {simpleMap[msg.id].real_world_example_te}
                        </p>
                      </div>
                    )}

                    {/* Action Bar */}
                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                      {msg.evidence_status !== 'not_found' && (
                        <button
                          type="button"
                          disabled={simpleLoadingId === msg.id}
                          onClick={() => handleExplainSimple(msg)}
                          className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-indigo-700 hover:bg-indigo-50 disabled:opacity-50 transition"
                        >
                          <Sparkles className="h-3.5 w-3.5" />
                          {simpleLoadingId === msg.id ? 'Simplifying...' : 'Explain Simpler'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleSpeak(msg)}
                        className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 transition"
                      >
                        {speakingId === msg.id && tts.speaking ? (
                          <VolumeX className="h-3.5 w-3.5 text-indigo-600" />
                        ) : (
                          <Volume2 className="h-3.5 w-3.5" />
                        )}
                        {speakingId === msg.id && tts.speaking ? 'Stop' : 'Read Aloud'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCopy(msg)}
                        className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 transition"
                      >
                        {copiedId === msg.id ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-600" /> Copied
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" /> Copy
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}

            {sending && (
              <div className="flex items-start gap-3">
                <div className="h-8 w-8 rounded-xl bg-gradient-to-br from-indigo-600 to-teal-500 text-white text-xs font-bold flex items-center justify-center shrink-0">
                  పా
                </div>
                <div className="rounded-2xl border border-slate-200/80 bg-white px-4 py-3 text-sm text-slate-500">
                  Thinking...
                </div>
              </div>
            )}
            <div ref={endRef} />
          </div>
        )}
      </div>

      {/* Bottom Sticky Composer */}
      <div className="sticky bottom-0 pb-5 pt-2 bg-gradient-to-t from-slate-50 via-slate-50/95 to-transparent">
        {error && (
          <div
            role="alert"
            className="mb-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs text-rose-700"
          >
            {error}
          </div>
        )}
        {voice.error && (
          <div className="mb-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs text-amber-800">
            {voice.error}
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            askQuestion(question);
          }}
          className="rounded-2xl border border-slate-200 bg-white shadow-sm focus-within:border-indigo-400 focus-within:ring-2 focus-within:ring-indigo-100 transition p-3"
        >
          {/* Attachment chip */}
          {(attachment || uploading) && (
            <div className="mb-2 flex items-center gap-2">
              <div className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-800">
                <FileText className="h-3.5 w-3.5" />
                <span className="truncate max-w-[260px]">
                  {uploading ? 'Processing file...' : attachment?.name}
                </span>
                {!uploading && (
                  <button
                    type="button"
                    aria-label="Remove attached file"
                    onClick={() => setAttachment(null)}
                    className="ml-1 text-indigo-500 hover:text-indigo-800"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          )}

          <textarea
            ref={textareaRef}
            rows={1}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                askQuestion(question);
              }
            }}
            placeholder="Ask in Telugu or English, or attach a PDF / text file..."
            className="w-full resize-none border-0 bg-transparent px-1.5 py-1 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-0 lang-te max-h-40"
          />

          <div className="mt-2 flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
            <div className="flex items-center gap-1.5">
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.txt,.md"
                onChange={handleFileChange}
                className="hidden"
              />
              <button
                type="button"
                disabled={uploading}
                onClick={() => fileInputRef.current?.click()}
                title="Attach PDF or text file"
                aria-label="Attach file"
                className="inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 disabled:opacity-50 transition"
              >
                <Paperclip className="h-4 w-4" />
                <span className="hidden sm:inline">Upload</span>
              </button>

              <div className="h-4 w-px bg-slate-200 mx-0.5" />

              <select
                aria-label="Voice input language"
                value={voiceLang}
                onChange={(e) => setVoiceLang(e.target.value as 'te-IN' | 'en-IN')}
                className="rounded-lg bg-slate-50 border border-slate-200 px-2 py-1 text-xs font-medium text-slate-700 focus:outline-none"
              >
                <option value="te-IN">తెలుగు</option>
                <option value="en-IN">English</option>
              </select>

              <button
                type="button"
                onClick={handleVoiceToggle}
                aria-label={voice.listening ? 'Stop voice input' : 'Start voice input'}
                title={voice.listening ? 'Listening... click to stop' : 'Speak your question'}
                className={`rounded-xl p-1.5 transition ${
                  voice.listening
                    ? 'bg-rose-50 text-rose-600 animate-pulse'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {voice.listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              </button>
            </div>

            <button
              type="submit"
              disabled={sending || uploading || !question.trim()}
              aria-label="Send message"
              className="inline-flex items-center justify-center rounded-xl bg-indigo-600 h-9 w-9 text-white hover:bg-indigo-700 disabled:opacity-40 transition"
            >
              <Send className="h-4 w-4" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
