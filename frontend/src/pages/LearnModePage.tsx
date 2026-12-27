import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Bookmark,
  Bot,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  GraduationCap,
  Lightbulb,
  Sparkles,
} from 'lucide-react';
import { api } from '../services/api';
import { useOffline } from '../context/OfflineContext';
import { useSpeechSynthesis } from '../hooks/useSpeechSynthesis';
import { getAllOfflineLessonPacks, getOfflineLessonPack } from '../services/indexedDb';
import type { ExplainSimpleResponse, Lesson } from '../types';
import { AiModeBadge, AudioBar, Badge, Card } from '../components/ui';

export const LearnModePage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const requestedLessonId = Number(searchParams.get('lessonId')) || 0;
  const requestedChapterId = Number(searchParams.get('chapterId')) || 1;

  const { isOnline, saveLessonOffline, isLessonSavedOffline, queueProgressUpdate } = useOffline();
  const tts = useSpeechSynthesis();

  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [activeLesson, setActiveLesson] = useState<Lesson | null>(null);
  const [explanationDepth, setExplanationDepth] = useState<'simple' | 'detailed'>('simple');
  const [expandedEnglish, setExpandedEnglish] = useState(true);
  const [expandedTelugu, setExpandedTelugu] = useState(true);
  const [revealedChecks, setRevealedChecks] = useState<Record<number, boolean>>({});
  const [simpleView, setSimpleView] = useState<ExplainSimpleResponse | null>(null);
  const [simpleLoading, setSimpleLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState('');

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3200);
  };

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        if (!isOnline) {
          const allPacks = await getAllOfflineLessonPacks();
          if (allPacks.length > 0 && active) {
            const offlineLessons = allPacks.map((p) => p.lesson);
            setLessons(offlineLessons);
            const match = offlineLessons.find((l) => l.id === requestedLessonId) || offlineLessons[0];
            setActiveLesson(match);
            return;
          }
          if (requestedLessonId) {
            const cached = await getOfflineLessonPack(requestedLessonId);
            if (cached && active) {
              setLessons([cached.lesson]);
              setActiveLesson(cached.lesson);
              return;
            }
          }
        }
        const list = await api.getLessons(requestedChapterId);
        if (!active) return;
        setLessons(list);
        if (list.length > 0) {
          const match = list.find((l) => l.id === requestedLessonId) || list[0];
          setActiveLesson(match);
        }
      } catch {
        const allPacks = await getAllOfflineLessonPacks();
        if (allPacks.length > 0 && active) {
          const offlineLessons = allPacks.map((p) => p.lesson);
          setLessons(offlineLessons);
          setActiveLesson(offlineLessons.find((l) => l.id === requestedLessonId) || offlineLessons[0]);
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [requestedChapterId, requestedLessonId, isOnline]);

  const selectLesson = (lesson: Lesson) => {
    tts.stop();
    setActiveLesson(lesson);
    setRevealedChecks({});
    setSimpleView(null);
    queueProgressUpdate({
      chapter_id: lesson.chapter_id,
      lesson_id: lesson.id,
      status: lesson.progress_status === 'completed' ? 'completed' : 'in_progress',
      completion_percent: Math.max(lesson.completion_percent, 40),
      time_spent_seconds: 30,
      last_mode: 'learn',
    }).catch(() => {});
  };

  const handleBookmark = async () => {
    if (!activeLesson || !isOnline) return;
    try {
      const res = await api.toggleBookmark(activeLesson.id);
      setActiveLesson({ ...activeLesson, is_bookmarked: res.bookmarked });
      setLessons((prev) => prev.map((l) => (l.id === activeLesson.id ? { ...l, is_bookmarked: res.bookmarked } : l)));
      showToast(res.bookmarked ? 'Lesson bookmarked.' : 'Bookmark removed.');
    } catch {
      showToast('Could not update bookmark while offline.');
    }
  };

  const handleSaveOffline = async () => {
    if (!activeLesson) return;
    try {
      const quiz = isOnline ? await api.getQuiz(activeLesson.chapter_id).catch(() => null) : null;
      const kb = await saveLessonOffline(activeLesson, `Chapter ${activeLesson.chapter_id}`, quiz);
      showToast(`Saved offline (${kb} KB) with text & quiz for no-internet study!`);
    } catch {
      showToast('Could not save lesson pack offline in this browser.');
    }
  };

  const handleExplainMoreSimply = async () => {
    if (!activeLesson) return;
    setSimpleLoading(true);
    try {
      if (!isOnline) {
        const firstEx = activeLesson.real_world_examples?.[0];
        const firstCq = activeLesson.check_questions?.[0];
        setSimpleView({
          concept_title: activeLesson.title_en,
          simpler_telugu: activeLesson.telugu_simple,
          preserved_terms: activeLesson.difficult_terms || [],
          real_world_example_en: firstEx?.description_en || 'Review the textbook example above.',
          real_world_example_te: firstEx?.description_te || 'పై పాఠ్య ఉదాహరణను మళ్ళీ చదవండి.',
          step_by_step: (activeLesson.step_by_step || []).slice(0, 3),
          follow_up_question_en: firstCq?.question_en || 'Explain this concept in one simple sentence.',
          follow_up_question_te: firstCq?.question_te || 'ఈ భావనను ఒక చిన్న వాక్యంలో వివరించండి.',
          ai_mode: 'DEMO',
          needs_teacher_review: false,
        });
        showToast('Showing offline simplified view from cached lesson pack.');
        return;
      }
      const res = await api.explainSimply({
        concept_title: activeLesson.title_en,
        original_english: activeLesson.original_english,
        chapter_id: activeLesson.chapter_id,
        lesson_id: activeLesson.id,
      });
      setSimpleView(res);
    } catch {
      showToast('Could not generate simpler explanation right now.');
    } finally {
      setSimpleLoading(false);
    }
  };

  const handleComplete = async () => {
    if (!activeLesson) return;
    await queueProgressUpdate({
      chapter_id: activeLesson.chapter_id,
      lesson_id: activeLesson.id,
      status: 'completed',
      completion_percent: 100,
      time_spent_seconds: 120,
      last_mode: 'learn',
    });
    setActiveLesson({ ...activeLesson, progress_status: 'completed', completion_percent: 100 });
    setLessons((prev) =>
      prev.map((l) => (l.id === activeLesson.id ? { ...l, progress_status: 'completed', completion_percent: 100 } : l))
    );
    showToast(isOnline ? 'Lesson marked completed!' : 'Saved offline — will sync when online.');
  };

  if (loading) {
    return <div className="py-12 text-center text-sm text-slate-500">Loading Learn Mode lessons...</div>;
  }

  if (!activeLesson) {
    return (
      <Card className="p-8 text-center">
        <h2 className="text-lg font-bold text-slate-900">No lesson loaded</h2>
        <p className="text-sm text-slate-600 mt-1">Upload a PDF in My Learning or reconnect to load the demo chapter.</p>
        <Link to="/my-learning" className="mt-4 inline-block rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white">
          Go to My Learning
        </Link>
      </Card>
    );
  }

  const savedOffline = isLessonSavedOffline(activeLesson.id);

  return (
    <div className="space-y-6">
      {/* Mode Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1.5">
            <Badge variant="indigo">LEARN MODE · CONCEPT UNDERSTANDING</Badge>
            <AiModeBadge mode={activeLesson.content_source} />
            {activeLesson.is_demo && <Badge variant="amber">DEMO CONTENT</Badge>}
            <Badge variant={activeLesson.approval_status === 'approved' ? 'emerald' : 'slate'}>
              {activeLesson.approval_status === 'approved' ? 'Teacher Approved' : activeLesson.approval_status.replace('_', ' ')}
            </Badge>
          </div>
          <h1 className="text-2xl font-bold text-slate-900">{activeLesson.title_en}</h1>
          <p className="text-base text-indigo-700 font-medium lang-te">{activeLesson.title_te}</p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleBookmark}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold ${
              activeLesson.is_bookmarked
                ? 'border-amber-300 bg-amber-50 text-amber-800'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Bookmark className="h-3.5 w-3.5" />
            {activeLesson.is_bookmarked ? 'Bookmarked' : 'Bookmark'}
          </button>
          <button
            type="button"
            onClick={handleSaveOffline}
            className="inline-flex items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-3 py-2 text-xs font-semibold text-teal-800 hover:bg-teal-100"
          >
            <Download className="h-3.5 w-3.5" />
            {savedOffline ? 'Updated Offline Pack' : 'Save Offline'}
          </button>
          <Link
            to={`/exam?chapterId=${activeLesson.chapter_id}&lessonId=${activeLesson.id}`}
            className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-3 py-2 text-xs font-semibold text-white hover:bg-teal-700"
          >
            <GraduationCap className="h-3.5 w-3.5" /> Switch to Exam Ready
          </Link>
        </div>
      </div>

      {toast && (
        <div role="status" aria-live="polite" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
          {toast}
        </div>
      )}

      {/* Topic Selector Rail */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {lessons.map((l) => (
          <button
            key={l.id}
            type="button"
            onClick={() => selectLesson(l)}
            className={`shrink-0 rounded-xl border px-3.5 py-2 text-left transition ${
              l.id === activeLesson.id
                ? 'border-indigo-600 bg-indigo-600 text-white shadow-sm'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <div className="text-[11px] opacity-80">Page {l.page_number}</div>
            <div className="text-xs font-semibold">{l.title_en}</div>
          </button>
        ))}
      </div>

      {/* Audio Explanation Bar + Explain More Simply Action */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex-1 min-w-[260px]">
            <AudioBar
              label="Telugu Audio Lesson (Browser TTS)"
              supported={tts.supported}
              speaking={tts.speaking}
              paused={tts.paused}
              rate={tts.rate}
              onRateChange={tts.setRate}
              onPlay={() => tts.speak(activeLesson.audio_script_te || activeLesson.telugu_simple, 'te-IN')}
              onTogglePause={tts.togglePause}
              onReplay={tts.replay}
              onStop={tts.stop}
            />
          </div>
          <button
            type="button"
            disabled={simpleLoading}
            onClick={handleExplainMoreSimply}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 shrink-0"
          >
            <Sparkles className="h-3.5 w-3.5" />
            {simpleLoading ? 'Simplifying...' : 'Explain More Simply'}
          </button>
        </div>

        {simpleView && (
          <Card className="p-5 border-2 border-indigo-300 bg-indigo-50/40 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Badge variant="indigo">SIMPLIFIED VIEW</Badge>
                <AiModeBadge mode={simpleView.ai_mode} />
                {simpleView.needs_teacher_review && <Badge variant="amber">Needs Teacher Review</Badge>}
              </div>
              <button
                type="button"
                onClick={() => setSimpleView(null)}
                className="text-xs font-semibold text-slate-600 hover:underline"
              >
                Close
              </button>
            </div>
            <div className="text-sm text-slate-900 lang-te font-medium">{simpleView.simpler_telugu}</div>
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs space-y-1">
              <div className="font-bold text-amber-900">Familiar Real-World Example</div>
              <div className="text-slate-700">{simpleView.real_world_example_en}</div>
              <div className="text-amber-950 lang-te">{simpleView.real_world_example_te}</div>
            </div>
            <ol className="space-y-1.5 text-xs">
              {simpleView.step_by_step.map((st) => (
                <li key={st.step} className="flex gap-2">
                  <span className="font-bold text-indigo-700 shrink-0">{st.step}.</span>
                  <div>
                    <span className="text-slate-800">{st.en}</span>
                    <div className="text-indigo-800 lang-te">{st.te}</div>
                  </div>
                </li>
              ))}
            </ol>
            <div className="rounded-xl bg-white border border-indigo-200 p-3 text-xs space-y-0.5">
              <div className="font-semibold text-slate-900">Follow-up check: {simpleView.follow_up_question_en}</div>
              <div className="text-indigo-700 lang-te">{simpleView.follow_up_question_te}</div>
            </div>
          </Card>
        )}
      </div>

      {/* A & B: Side-by-side Original English + Simple/Detailed Telugu */}
      <div className="grid lg:grid-cols-2 gap-5">
        <Card className="overflow-hidden">
          <button
            type="button"
            onClick={() => setExpandedEnglish((v) => !v)}
            className="w-full flex items-center justify-between px-5 py-3.5 bg-slate-50 border-b border-slate-100 text-left"
          >
            <span className="text-sm font-bold text-slate-800">A. Original English Textbook Concept</span>
            {expandedEnglish ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>
          {expandedEnglish && (
            <div className="p-5 text-sm text-slate-700 leading-relaxed whitespace-pre-line">
              {activeLesson.original_english}
            </div>
          )}
        </Card>

        <Card className="overflow-hidden border-indigo-200">
          <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 bg-indigo-50/70 border-b border-indigo-100">
            <button
              type="button"
              onClick={() => setExpandedTelugu((v) => !v)}
              className="flex items-center gap-2 text-sm font-bold text-indigo-900"
            >
              <span>B. Simple Telugu Explanation</span>
              {expandedTelugu ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </button>
            <div className="inline-flex rounded-lg border border-indigo-200 bg-white p-0.5 text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => setExplanationDepth('simple')}
                className={`px-2.5 py-1 rounded-md ${explanationDepth === 'simple' ? 'bg-indigo-600 text-white' : 'text-indigo-700'}`}
              >
                Simple
              </button>
              <button
                type="button"
                onClick={() => setExplanationDepth('detailed')}
                className={`px-2.5 py-1 rounded-md ${explanationDepth === 'detailed' ? 'bg-indigo-600 text-white' : 'text-indigo-700'}`}
              >
                Detailed
              </button>
            </div>
          </div>
          {expandedTelugu && (
            <div className="p-5 text-sm text-slate-800 lang-te whitespace-pre-line">
              {explanationDepth === 'simple' ? activeLesson.telugu_simple : activeLesson.telugu_detailed}
            </div>
          )}
        </Card>
      </div>

      {/* C: Difficult Technical Terminology */}
      {activeLesson.difficult_terms?.length > 0 && (
        <Card className="p-5">
          <h2 className="text-base font-bold text-slate-900 mb-3">C. Difficult Technical Terminology (Exam Words Preserved)</h2>
          <div className="grid sm:grid-cols-2 gap-3">
            {activeLesson.difficult_terms.map((t, idx) => (
              <div key={idx} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-sm text-indigo-800">{t.term_en}</span>
                  {t.teacher_approved && <Badge variant="emerald">Teacher Approved</Badge>}
                </div>
                <p className="mt-1 text-sm text-slate-800 lang-te">{t.meaning_te}</p>
                {t.note_en && <p className="mt-1 text-xs text-slate-500">{t.note_en}</p>}
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* D: Real-World Examples */}
      {activeLesson.real_world_examples?.length > 0 && (
        <Card className="p-5 bg-gradient-to-br from-amber-50/50 to-white border-amber-200/70">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2 mb-3">
            <Lightbulb className="h-4 w-4 text-amber-500" /> D. Familiar Real-World Examples
          </h2>
          <div className="grid md:grid-cols-2 gap-4">
            {activeLesson.real_world_examples.map((ex, idx) => (
              <div key={idx} className="rounded-xl border border-amber-200/80 bg-white p-4">
                <div className="font-bold text-sm text-slate-900">{ex.title_en}</div>
                <div className="text-xs font-medium text-amber-800 lang-te mt-0.5">{ex.title_te}</div>
                <p className="mt-2 text-xs text-slate-600">{ex.description_en}</p>
                <p className="mt-2 text-sm text-slate-800 lang-te">{ex.description_te}</p>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* E: Step-by-Step + G: Formulas */}
      <div className="grid lg:grid-cols-2 gap-5">
        <Card className="p-5">
          <h2 className="text-base font-bold text-slate-900 mb-3">E. Step-by-Step Explanation</h2>
          <ol className="space-y-3">
            {activeLesson.step_by_step.map((s) => (
              <li key={s.step} className="flex gap-3">
                <span className="h-6 w-6 rounded-full bg-indigo-100 text-indigo-700 font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">
                  {s.step}
                </span>
                <div className="text-sm">
                  <div className="text-slate-800 font-medium">{s.en}</div>
                  <div className="text-slate-600 lang-te text-xs mt-0.5">{s.te}</div>
                </div>
              </li>
            ))}
          </ol>
        </Card>

        <Card className="p-5">
          <h2 className="text-base font-bold text-slate-900 mb-3">G. Important Formulas &amp; SI Units</h2>
          {activeLesson.formulas?.length ? (
            <div className="space-y-3">
              {activeLesson.formulas.map((f, idx) => (
                <div key={idx} className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-4">
                  <div className="font-mono text-xl font-bold text-indigo-900">{f.expression}</div>
                  <div className="text-xs font-medium text-slate-700 mt-1">{f.name_en} {f.name_te ? `· ${f.name_te}` : ''}</div>
                  {f.unit && <div className="text-xs text-teal-700 mt-1">SI Unit: <strong>{f.unit}</strong></div>}
                  {f.variables && f.variables.length > 0 && (
                    <ul className="mt-2 text-xs text-slate-600 list-disc list-inside space-y-0.5">
                      {f.variables.map((v, vi) => <li key={vi}>{v}</li>)}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-500">No mathematical formulas attached to this topic.</p>
          )}
        </Card>
      </div>

      {/* F: Worked Numerical Example */}
      {activeLesson.worked_examples?.length > 0 && (
        <Card className="p-5">
          <h2 className="text-base font-bold text-slate-900 mb-3">F. Worked Numerical Example</h2>
          {activeLesson.worked_examples.map((w, idx) => (
            <div key={idx} className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2">
              <div className="text-sm font-semibold text-slate-900">{w.problem_en}</div>
              <div className="text-sm text-indigo-800 lang-te">{w.problem_te}</div>
              <ol className="list-decimal list-inside text-xs text-slate-700 space-y-1 pt-2">
                {w.steps.map((st, si) => <li key={si}>{st}</li>)}
              </ol>
              <div className="mt-2 inline-block rounded-lg bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-900">
                Answer: {w.answer}
              </div>
            </div>
          ))}
        </Card>
      )}

      {/* H: Key Takeaways + I: Understanding Check */}
      <div className="grid lg:grid-cols-2 gap-5">
        <Card className="p-5">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2 mb-3">
            <Sparkles className="h-4 w-4 text-teal-600" /> H. Key Takeaways
          </h2>
          <ul className="space-y-2.5">
            {activeLesson.key_takeaways.map((kt, idx) => (
              <li key={idx} className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                <div className="text-sm font-medium text-slate-900">{kt.en}</div>
                <div className="text-xs text-slate-600 lang-te mt-0.5">{kt.te}</div>
              </li>
            ))}
          </ul>
        </Card>

        <Card className="p-5">
          <h2 className="text-base font-bold text-slate-900 mb-3">I. Short Understanding Check</h2>
          <div className="space-y-3">
            {activeLesson.check_questions.map((cq, idx) => (
              <div key={idx} className="rounded-xl border border-slate-200 p-3.5 space-y-2">
                <div className="text-sm font-semibold text-slate-900">{cq.question_en}</div>
                <div className="text-xs text-indigo-700 lang-te">{cq.question_te}</div>
                <button
                  type="button"
                  onClick={() => setRevealedChecks((p) => ({ ...p, [idx]: !p[idx] }))}
                  className="text-xs font-semibold text-teal-700 hover:underline"
                >
                  {revealedChecks[idx] ? 'Hide Answer' : 'Show Answer'}
                </button>
                {revealedChecks[idx] && (
                  <div className="rounded-lg bg-teal-50 border border-teal-100 p-2.5 text-xs space-y-1">
                    <div className="text-slate-800">{cq.answer_en}</div>
                    <div className="text-teal-900 lang-te">{cq.answer_te}</div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Bottom Action Bar */}
      <Card className="p-4 flex flex-wrap items-center justify-between gap-3">
        <Link
          to={`/tutor?chapterId=${activeLesson.chapter_id}&q=${encodeURIComponent(`Explain ${activeLesson.title_en} with an example`)}`}
          className="inline-flex items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2 text-sm font-semibold text-indigo-700 hover:bg-indigo-100"
        >
          <Bot className="h-4 w-4" /> Ask Follow-up to AI Tutor
        </Link>

        <button
          type="button"
          onClick={handleComplete}
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
        >
          <CheckCircle2 className="h-4 w-4" />
          {activeLesson.progress_status === 'completed' ? 'Completed (100%)' : 'Mark Lesson Complete'}
        </button>
      </Card>
    </div>
  );
};
