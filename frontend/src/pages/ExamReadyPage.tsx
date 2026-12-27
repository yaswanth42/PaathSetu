import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Download,
  FileText,
  XCircle,
} from 'lucide-react';
import { api } from '../services/api';
import { useOffline } from '../context/OfflineContext';
import type { Quiz, QuizSubmitResponse } from '../types';
import { Badge, Card } from '../components/ui';

type ExamTab = 'notes' | 'questions' | 'quiz';

export const ExamReadyPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const chapterId = Number(searchParams.get('chapterId')) || 1;
  const { isOnline, offlinePacks, queueQuizSubmit } = useOffline();

  const [tab, setTab] = useState<ExamTab>('notes');
  const [notes, setNotes] = useState<Awaited<ReturnType<typeof api.getExamNotes>> | null>(null);
  const [examQs, setExamQs] = useState<Awaited<ReturnType<typeof api.getExamQuestions>> | null>(null);
  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [quizResult, setQuizResult] = useState<QuizSubmitResponse | null>(null);
  const [followUpSelections, setFollowUpSelections] = useState<Record<number, string>>({});
  const [revealedAnswers, setRevealedAnswers] = useState<Record<number, boolean>>({});
  const [submitting, setSubmitting] = useState(false);
  const [startTime] = useState<number>(() => Date.now());
  const [offlineMsg, setOfflineMsg] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      if (!isOnline) {
        const cached = offlinePacks.find((p) => p.chapter_id === chapterId && p.quiz);
        if (cached?.quiz && active) setQuiz(cached.quiz);
        return;
      }
      try {
        const [n, q, qz] = await Promise.all([
          api.getExamNotes(chapterId),
          api.getExamQuestions(chapterId),
          api.getQuiz(chapterId, 'exam'),
        ]);
        if (!active) return;
        setNotes(n);
        setExamQs(q);
        setQuiz(qz);
      } catch {
        // ignore
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [chapterId, isOnline, offlinePacks]);

  const downloadNotes = () => {
    if (!notes) return;
    const lines = [
      `PAATHASETU — EXAM READY ONE-PAGE REVISION NOTES`,
      `Chapter: ${notes.chapter_title}`,
      `${notes.is_demo ? '[DEMO CONTENT]' : ''}`,
      ``,
      `== ONE-PAGE SUMMARY ==`,
      ...notes.one_page_summary.map((s) => `- ${s}`),
      ``,
      `== IMPORTANT TECHNICAL DEFINITIONS (ENGLISH + TELUGU) ==`,
      ...notes.key_definitions.map(
        (d) => `• ${d.term}: ${d.definition_en}\n  Telugu: ${d.explanation_te}${d.exam_tip ? `\n  Exam Tip: ${d.exam_tip}` : ''}`
      ),
      ``,
      `== FORMULAS ==`,
      ...notes.formulas.map((f) => `• ${f.expression}  (${f.meaning || f.name_en || ''}) [Unit: ${f.unit || '-'}]`),
      ``,
      `== SYMBOLS & SI UNITS ==`,
      ...notes.units_and_symbols.map((u) => `• ${u.symbol} = ${u.name} (${u.unit})`),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `PaathaSetu_ExamReady_Ch${chapterId}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSubmitQuiz = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quiz) return;
    const unanswered = quiz.questions.filter((q) => !(answers[q.id] || '').trim()).length;
    if (unanswered === quiz.questions.length) {
      setOfflineMsg('Please answer at least one question before submitting the quiz.');
      return;
    }
    setSubmitting(true);
    setOfflineMsg('');
    const elapsed = Math.max(5, Math.round((Date.now() - startTime) / 1000));
    const answerList = quiz.questions.map((q) => ({
      question_id: q.id,
      selected_answer: answers[q.id] || '',
    }));

    try {
      if (!isOnline) {
        await queueQuizSubmit(quiz.id, answerList, elapsed);
        setOfflineMsg('Offline quiz attempt saved locally and queued for sync when you reconnect.');
        return;
      }
      const res = await api.submitQuiz(quiz.id, {
        answers: answerList,
        time_spent_seconds: elapsed,
        client_submission_id: `web-${quiz.id}-${Date.now()}`,
      });
      setQuizResult(res);
    } catch {
      await queueQuizSubmit(quiz.id, answerList, elapsed);
      setOfflineMsg('Network issue detected — quiz attempt queued safely for sync.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header distinctly styled for Exam Ready mode */}
      <div className="rounded-2xl border border-teal-200 bg-gradient-to-r from-slate-900 to-teal-900 text-white p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap gap-2 mb-2">
            <Badge variant="teal" className="bg-teal-500/20 text-teal-100 border-teal-400/30">
              EXAM READY MODE · ENGLISH TERMINOLOGY PRESERVED
            </Badge>
            {notes?.is_demo && (
              <Badge variant="amber" className="bg-amber-400/20 text-amber-100 border-amber-300/30">
                DEMO CONTENT
              </Badge>
            )}
          </div>
          <h1 className="text-2xl font-bold">{notes?.chapter_title || 'Exam Ready Revision'}</h1>
          <p className="text-sm text-teal-100 mt-1">
            Retain exact English definitions, symbols, formulas &amp; SI units — reinforced with Telugu explanations.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 print:hidden">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/20"
          >
            Print Sheet
          </button>
          <button
            type="button"
            onClick={downloadNotes}
            disabled={!notes}
            className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3.5 py-2 text-xs font-semibold text-slate-900 hover:bg-slate-100 disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" /> Download Revision Notes
          </button>
          <Link
            to={`/learn?chapterId=${chapterId}`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/20"
          >
            <BookOpen className="h-3.5 w-3.5" /> Back to Learn Mode
          </Link>
        </div>
      </div>

      {/* Mode Tabs */}
      <div className="flex gap-2 border-b border-slate-200 pb-2 overflow-x-auto">
        {[
          { id: 'notes', label: 'One-Page Revision Notes', icon: FileText },
          { id: 'questions', label: 'Short & Long Exam Qs', icon: BookOpen },
          { id: 'quiz', label: 'Practice Quiz & Feedback', icon: ClipboardCheck },
        ].map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id as ExamTab)}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition shrink-0 ${
              tab === id ? 'bg-teal-600 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Icon className="h-4 w-4" />
            {label}
          </button>
        ))}
      </div>

      {/* TAB 1: One-Page Revision Notes */}
      {tab === 'notes' && (
        <div className="space-y-5">
          {!notes ? (
            <Card className="p-6 text-sm text-slate-500">
              {isOnline ? 'Loading revision notes...' : 'Connect once to download chapter notes for offline exam revision.'}
            </Card>
          ) : (
            <>
              <Card className="p-5 bg-teal-50/40 border-teal-200/70">
                <h2 className="text-base font-bold text-slate-900 mb-2">One-Page Quick Revision Summary</h2>
                <ul className="space-y-1.5 text-sm text-slate-700 list-disc list-inside">
                  {notes.one_page_summary.map((s, idx) => <li key={idx}>{s}</li>)}
                </ul>
              </Card>

              <div className="grid lg:grid-cols-2 gap-4">
                {notes.key_definitions.map((def, idx) => (
                  <Card key={idx} className="p-5 space-y-2 border-l-4 border-l-teal-600">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-bold text-base text-slate-900">{def.term}</h3>
                      {def.teacher_approved ? (
                        <Badge variant="emerald">Approved Glossary</Badge>
                      ) : (
                        <Badge variant="amber">Pending Review</Badge>
                      )}
                    </div>
                    <p className="text-sm text-slate-800">
                      <strong className="text-xs uppercase text-slate-500 mr-1.5">English Definition:</strong>
                      {def.definition_en}
                    </p>
                    <p className="text-sm text-indigo-900 lang-te">
                      <strong className="text-xs uppercase text-indigo-500 mr-1.5 font-sans">Telugu:</strong>
                      {def.explanation_te}
                    </p>
                    {def.exam_tip && (
                      <div className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-1.5 text-xs text-amber-900">
                        <strong>Exam Tip:</strong> {def.exam_tip}
                      </div>
                    )}
                  </Card>
                ))}
              </div>

              <div className="grid md:grid-cols-2 gap-5">
                <Card className="p-5">
                  <h2 className="text-base font-bold text-slate-900 mb-3">Formula Reference Sheet</h2>
                  <div className="space-y-2.5">
                    {notes.formulas.map((f, idx) => (
                      <div key={idx} className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
                        <div>
                          <div className="font-mono text-lg font-bold text-slate-900">{f.expression}</div>
                          <div className="text-xs text-slate-600">{f.meaning || f.name_en}</div>
                        </div>
                        <Badge variant="teal">{f.unit || '-'}</Badge>
                      </div>
                    ))}
                  </div>
                </Card>

                <Card className="p-5">
                  <h2 className="text-base font-bold text-slate-900 mb-3">Symbols &amp; SI Units</h2>
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-left text-xs text-slate-500 border-b border-slate-200">
                        <th className="py-2">Symbol</th>
                        <th className="py-2">Quantity</th>
                        <th className="py-2">SI Unit</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {notes.units_and_symbols.map((u, idx) => (
                        <tr key={idx}>
                          <td className="py-2 font-mono font-bold text-indigo-800">{u.symbol}</td>
                          <td className="py-2 text-slate-700">{u.name}</td>
                          <td className="py-2 font-medium text-teal-700">{u.unit}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </Card>
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB 2: Short & Long Exam Questions */}
      {tab === 'questions' && (
        <div className="grid lg:grid-cols-2 gap-5">
          <Card className="p-5 space-y-3">
            <h2 className="text-base font-bold text-slate-900">Short-Answer Exam Questions (2–3 Marks)</h2>
            {(examQs?.short_answer_questions || []).map((q, idx) => (
              <div key={idx} className="rounded-xl border border-slate-200 p-4 space-y-2">
                <div className="text-[11px] font-medium text-teal-700">{q.topic}</div>
                <div className="text-sm font-semibold text-slate-900">{q.q_en}</div>
                <button
                  type="button"
                  onClick={() => setRevealedAnswers((p) => ({ ...p, [idx]: !p[idx] }))}
                  className="text-xs font-semibold text-indigo-600 hover:underline"
                >
                  {revealedAnswers[idx] ? 'Hide Model Answer' : 'Show Model Answer'}
                </button>
                {revealedAnswers[idx] && (
                  <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 text-xs space-y-1">
                    <div className="text-slate-900 font-medium">{q.a_en}</div>
                    <div className="text-indigo-800 lang-te">{q.a_te}</div>
                  </div>
                )}
              </div>
            ))}
          </Card>

          <Card className="p-5 space-y-3">
            <h2 className="text-base font-bold text-slate-900">Long-Answer Exam Questions (8–10 Marks)</h2>
            {(examQs?.long_answer_questions || []).map((q, idx) => (
              <div key={idx} className="rounded-xl border border-slate-200 p-4 space-y-2">
                <div className="text-[11px] font-medium text-indigo-700">{q.topic}</div>
                <div className="text-sm font-semibold text-slate-900">{q.q_en}</div>
                <div className="text-xs font-medium text-slate-500 pt-1">Key points to include in your exam answer:</div>
                <ul className="list-disc list-inside text-xs text-slate-700 space-y-1">
                  {q.points.map((pt, pi) => <li key={pi}>{pt}</li>)}
                </ul>
              </div>
            ))}
          </Card>
        </div>
      )}

      {/* TAB 3: Interactive Quiz & Misconception Feedback */}
      {tab === 'quiz' && (
        <div className="space-y-5">
          {offlineMsg && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
              {offlineMsg}
            </div>
          )}

          {!quiz ? (
            <Card className="p-6 text-sm text-slate-500">No cached quiz available yet.</Card>
          ) : !quizResult ? (
            <form onSubmit={handleSubmitQuiz} className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-slate-900">{quiz.title}</h2>
                <Badge variant="indigo">{quiz.questions.length} Questions</Badge>
              </div>
              {quiz.questions.map((q, idx) => (
                <Card key={q.id} className="p-5 space-y-3">
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span className="font-bold text-slate-800">Q{idx + 1}.</span>
                    <Badge variant="slate">{q.question_type.replace('_', ' ').toUpperCase()}</Badge>
                    <Badge variant="teal">{q.difficulty}</Badge>
                  </div>
                  <div className="text-sm font-semibold text-slate-900">{q.prompt_en}</div>
                  {q.prompt_te && <div className="text-sm text-indigo-800 lang-te">{q.prompt_te}</div>}

                  {q.question_type === 'short_answer' ? (
                    <input
                      value={answers[q.id] || ''}
                      onChange={(e) => setAnswers((p) => ({ ...p, [q.id]: e.target.value }))}
                      placeholder="Type your concise answer..."
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    />
                  ) : (
                    <div className="grid sm:grid-cols-2 gap-2.5 pt-1">
                      {q.options.map((opt) => (
                        <label
                          key={opt}
                          className={`flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-sm cursor-pointer transition ${
                            answers[q.id] === opt
                              ? 'border-teal-600 bg-teal-50 text-teal-900 font-medium'
                              : 'border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          <input
                            type="radio"
                            name={`q-${q.id}`}
                            checked={answers[q.id] === opt}
                            onChange={() => setAnswers((p) => ({ ...p, [q.id]: opt }))}
                            className="accent-teal-600"
                          />
                          <span>{opt}</span>
                        </label>
                      ))}
                    </div>
                  )}
                </Card>
              ))}
              <button
                type="submit"
                disabled={submitting}
                className="rounded-xl bg-teal-600 px-6 py-3 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
              >
                {submitting ? 'Scoring Quiz...' : 'Submit Quiz & See Feedback'}
              </button>
            </form>
          ) : (
            <div className="space-y-5">
              {/* Score Banner */}
              <Card className="p-6 bg-gradient-to-r from-indigo-50 to-teal-50 border-teal-200">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <div className="text-xs font-semibold uppercase text-teal-700">Quiz Score</div>
                    <div className="text-4xl font-bold text-slate-900 mt-1">{quizResult.score}%</div>
                    <div className="text-sm text-slate-600 mt-0.5">
                      {quizResult.correct_count} / {quizResult.total_questions} correct · {quizResult.time_spent_seconds}s
                    </div>
                  </div>
                  <div className="max-w-md space-y-1 text-right">
                    <div className="text-sm font-semibold text-slate-900">{quizResult.recommended_action_en}</div>
                    <div className="text-xs text-indigo-800 lang-te">{quizResult.recommended_action_te}</div>
                    <button
                      type="button"
                      onClick={() => { setQuizResult(null); setAnswers({}); setFollowUpSelections({}); }}
                      className="mt-2 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                    >
                      Retake Quiz
                    </button>
                  </div>
                </div>
              </Card>

              {/* Detailed Misconception Feedback */}
              {quizResult.feedback.map((item, idx) => {
                const fu = item.follow_up_question;
                const fuSelected = followUpSelections[item.question_id];
                return (
                  <Card
                    key={item.question_id}
                    className={`p-5 border-l-4 ${item.is_correct ? 'border-l-emerald-500' : 'border-l-rose-500'}`}
                  >
                    <div className="flex items-start gap-2">
                      {item.is_correct ? (
                        <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
                      ) : (
                        <XCircle className="h-5 w-5 text-rose-600 shrink-0 mt-0.5" />
                      )}
                      <div className="flex-1 space-y-2">
                        <div className="text-sm font-semibold text-slate-900">
                          Q{idx + 1}: {item.prompt_en}
                        </div>
                        <div className="flex flex-wrap gap-3 text-xs">
                          <span>Your answer: <strong>{item.selected_answer || 'Unanswered'}</strong></span>
                          <span className="text-emerald-700">Correct: <strong>{item.correct_answer}</strong></span>
                        </div>
                        <p className="text-xs text-slate-700">{item.explanation_en}</p>
                        <p className="text-xs text-indigo-900 lang-te">{item.explanation_te}</p>

                        {!item.is_correct && item.misconception_note_te && (
                          <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3.5 space-y-1.5">
                            <div className="flex items-center gap-1.5 text-xs font-bold text-amber-900">
                              <AlertTriangle className="h-4 w-4" /> Misconception Detected ({item.concept_tag.replace('_', ' ')})
                            </div>
                            <p className="text-sm text-amber-950 lang-te">{item.misconception_note_te}</p>
                            {item.misconception_example && (
                              <p className="text-xs text-slate-800 lang-te"><strong>ఉదాహరణ:</strong> {item.misconception_example}</p>
                            )}
                            {fu?.prompt_en && (
                              <div className="pt-2 border-t border-amber-200/80 space-y-2">
                                <div className="text-xs font-semibold text-slate-900">{fu.prompt_en}</div>
                                <div className="text-xs text-indigo-900 lang-te">{fu.prompt_te}</div>
                                <div className="flex flex-wrap gap-2">
                                  {(fu.options || []).map((opt) => (
                                    <button
                                      key={opt}
                                      type="button"
                                      onClick={() => setFollowUpSelections((p) => ({ ...p, [item.question_id]: opt }))}
                                      className={`rounded-lg border px-3 py-1 text-xs font-medium ${
                                        fuSelected === opt
                                          ? opt === fu.correct_answer
                                            ? 'border-emerald-600 bg-emerald-100 text-emerald-900'
                                            : 'border-rose-500 bg-rose-100 text-rose-900'
                                          : 'border-slate-300 bg-white hover:bg-slate-50'
                                      }`}
                                    >
                                      {opt}
                                    </button>
                                  ))}
                                </div>
                                {fuSelected && (
                                  <div className="text-xs font-medium text-emerald-800 lang-te">
                                    {fuSelected === fu.correct_answer ? `✓ ${fu.explanation_te}` : `Try again — check the definition above.`}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
