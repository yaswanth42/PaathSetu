import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, ShieldCheck, XCircle } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import type { GlossaryTerm } from '../types';
import { Badge, Card } from '../components/ui';

type Tab = 'approvals' | 'glossary' | 'flagged';

export const TeacherWorkspacePage: React.FC = () => {
  const { user } = useAuth();
  const [tab, setTab] = useState<Tab>('approvals');
  const [analytics, setAnalytics] = useState<Awaited<ReturnType<typeof api.getTeacherAnalytics>> | null>(null);
  const [materials, setMaterials] = useState<Awaited<ReturnType<typeof api.getTeacherMaterials>> | null>(null);
  const [glossary, setGlossary] = useState<GlossaryTerm[]>([]);
  const [flagged, setFlagged] = useState<Awaited<ReturnType<typeof api.getFlaggedQuestions>>>([]);

  const [newTerm, setNewTerm] = useState({ term_en: '', explanation_te: '', definition_en: '', formula: '', unit: '' });
  const [resolutionDrafts, setResolutionDrafts] = useState<Record<number, string>>({});
  const [toast, setToast] = useState('');

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  const loadAll = async () => {
    if (user?.role !== 'teacher') return;
    const [an, mat, gl, fl] = await Promise.all([
      api.getTeacherAnalytics(),
      api.getTeacherMaterials(),
      api.getTeacherGlossary(),
      api.getFlaggedQuestions(),
    ]);
    setAnalytics(an);
    setMaterials(mat);
    setGlossary(gl);
    setFlagged(fl);
  };

  useEffect(() => {
    loadAll().catch(() => {});
  }, [user?.role]);

  if (user?.role !== 'teacher') {
    return (
      <Card className="p-8 max-w-xl mx-auto text-center space-y-4">
        <ShieldCheck className="h-10 w-10 text-teal-600 mx-auto" />
        <h1 className="text-xl font-bold text-slate-900">Access Restricted — Faculty Only</h1>
        <p className="text-sm text-slate-600">
          This workspace is restricted to faculty/teacher accounts for approving Telugu explanations, curating subject glossaries, and resolving AI-flagged student questions.
        </p>
        <p className="text-xs text-slate-500">
          You are currently signed in as a <strong>{user?.role || 'student'}</strong> account. Please sign out and sign in with a faculty account to continue.
        </p>
        <Link
          to="/dashboard"
          className="inline-block rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          Back to Student Dashboard
        </Link>
      </Card>
    );
  }

  const handleReview = async (targetType: 'lesson' | 'document' | 'glossary', targetId: number, status: 'approved' | 'rejected') => {
    await api.submitTeacherReview({ target_type: targetType, target_id: targetId, status });
    showToast(`Marked ${targetType} #${targetId} as ${status}.`);
    loadAll();
  };

  const handleAddGlossary = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTerm.term_en.trim() || !newTerm.explanation_te.trim()) return;
    await api.saveGlossaryTerm({
      subject_id: 1,
      term_en: newTerm.term_en,
      explanation_te: newTerm.explanation_te,
      definition_en: newTerm.definition_en,
      formula: newTerm.formula,
      unit: newTerm.unit,
      status: 'approved',
    });
    setNewTerm({ term_en: '', explanation_te: '', definition_en: '', formula: '', unit: '' });
    showToast('Saved teacher-approved glossary term! It now takes priority in AI responses.');
    loadAll();
  };

  const handleResolveFlag = async (id: number) => {
    const text = (resolutionDrafts[id] || '').trim();
    if (text.length < 3) return;
    await api.resolveFlaggedQuestion(id, text);
    setResolutionDrafts((p) => ({ ...p, [id]: '' }));
    showToast('Flagged student question resolved.');
    loadAll();
  };

  return (
    <div className="space-y-6">
      <div>
        <Badge variant="teal" className="mb-1.5">TEACHER HUMAN-IN-THE-LOOP WORKSPACE</Badge>
        <h1 className="text-2xl font-bold text-slate-900">Faculty Review &amp; Glossary Control</h1>
        <p className="text-sm text-slate-600 mt-1">
          Teacher-approved Telugu glossary entries take priority over generated explanations across Learn Mode, Exam Ready Mode, and AI Tutor.
        </p>
      </div>

      {toast && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
          {toast}
        </div>
      )}

      {/* Analytics Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-4">
          <div className="text-xs text-slate-500">Approved Lessons</div>
          <div className="text-2xl font-bold text-slate-900 mt-1">
            {analytics ? `${analytics.approved_lessons}/${analytics.lessons_count}` : '—'}
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-slate-500">Approved Glossary</div>
          <div className="text-2xl font-bold text-teal-700 mt-1">{analytics?.approved_glossary_terms ?? '—'}</div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-slate-500">Unresolved Flags</div>
          <div className="text-2xl font-bold text-amber-600 mt-1">{analytics?.unresolved_flagged_questions ?? '—'}</div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-slate-500">Avg Student Quiz</div>
          <div className="text-2xl font-bold text-indigo-700 mt-1">
            {analytics?.average_student_quiz_score != null ? `${analytics.average_student_quiz_score}%` : '—'}
          </div>
        </Card>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-slate-200 pb-2 overflow-x-auto">
        {[
          { id: 'approvals', label: 'Lesson & PDF Approvals' },
          { id: 'glossary', label: `Technical Glossary (${glossary.length})` },
          { id: 'flagged', label: `Flagged Questions (${flagged.length})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id as Tab)}
            className={`rounded-xl px-4 py-2 text-sm font-semibold shrink-0 ${
              tab === t.id ? 'bg-teal-600 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'approvals' && (
        <div className="space-y-4">
          {(materials?.lessons || []).map((l) => (
            <Card key={l.id} className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="space-y-1.5 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={l.approval_status === 'approved' ? 'emerald' : l.approval_status === 'rejected' ? 'rose' : 'amber'}>
                    {l.approval_status.replace('_', ' ')}
                  </Badge>
                  <Badge variant="slate">Page {l.page_number}</Badge>
                  <Badge variant="indigo">{l.content_source}</Badge>
                </div>
                <div className="font-bold text-slate-900">{l.title_en}</div>
                <p className="text-xs text-slate-700 lang-te line-clamp-2">{l.telugu_simple}</p>
              </div>
              <div className="flex gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleReview('lesson', l.id, 'approved')}
                  className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                </button>
                <button
                  type="button"
                  onClick={() => handleReview('lesson', l.id, 'rejected')}
                  className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                >
                  <XCircle className="h-3.5 w-3.5" /> Reject
                </button>
              </div>
            </Card>
          ))}
        </div>
      )}

      {tab === 'glossary' && (
        <div className="space-y-5">
          <Card className="p-5">
            <h2 className="text-base font-bold text-slate-900 mb-3">Add / Update Approved Technical Term</h2>
            <form onSubmit={handleAddGlossary} className="grid md:grid-cols-2 gap-3">
              <input
                required
                placeholder="English Term (e.g., Frequency)"
                value={newTerm.term_en}
                onChange={(e) => setNewTerm({ ...newTerm, term_en: e.target.value })}
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                required
                placeholder="Approved Telugu Explanation"
                value={newTerm.explanation_te}
                onChange={(e) => setNewTerm({ ...newTerm, explanation_te: e.target.value })}
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm lang-te"
              />
              <input
                placeholder="Concise English Definition (optional)"
                value={newTerm.definition_en}
                onChange={(e) => setNewTerm({ ...newTerm, definition_en: e.target.value })}
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <div className="flex gap-2">
                <input
                  placeholder="Formula (optional)"
                  value={newTerm.formula}
                  onChange={(e) => setNewTerm({ ...newTerm, formula: e.target.value })}
                  className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  placeholder="SI Unit"
                  value={newTerm.unit}
                  onChange={(e) => setNewTerm({ ...newTerm, unit: e.target.value })}
                  className="w-28 rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                className="md:col-span-2 w-fit rounded-xl bg-teal-600 px-5 py-2 text-sm font-semibold text-white hover:bg-teal-700"
              >
                Save &amp; Approve Term
              </button>
            </form>
          </Card>

          <Card className="p-5 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-slate-500 border-b border-slate-200">
                  <th className="py-2 pr-4">English Term</th>
                  <th className="py-2 pr-4">Telugu Explanation</th>
                  <th className="py-2 pr-4">Formula / Unit</th>
                  <th className="py-2">Status / Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {glossary.map((g) => (
                  <tr key={g.id}>
                    <td className="py-3 pr-4 font-semibold text-slate-900">{g.term_en}</td>
                    <td className="py-3 pr-4 text-slate-700 lang-te">{g.explanation_te}</td>
                    <td className="py-3 pr-4 text-xs font-mono text-indigo-800">
                      {g.formula || '—'} {g.unit ? `(${g.unit})` : ''}
                    </td>
                    <td className="py-3">
                      <div className="flex items-center gap-2">
                        <Badge variant={g.status === 'approved' ? 'emerald' : 'amber'}>{g.status}</Badge>
                        {g.status !== 'approved' && (
                          <button
                            type="button"
                            onClick={() => handleReview('glossary', g.id, 'approved')}
                            className="text-xs font-semibold text-emerald-700 hover:underline"
                          >
                            Approve
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </div>
      )}

      {tab === 'flagged' && (
        <div className="space-y-4">
          {flagged.length === 0 ? (
            <Card className="p-8 text-center text-sm text-slate-500">No flagged questions in queue.</Card>
          ) : (
            flagged.map((fq) => (
              <Card key={fq.id} className="p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Badge variant={fq.resolved_by_teacher ? 'emerald' : 'rose'}>
                      {fq.resolved_by_teacher ? 'Resolved' : fq.evidence_status.replace('_', ' ')}
                    </Badge>
                    <span className="text-xs text-slate-500">Confidence: {(fq.confidence_score * 100).toFixed(0)}%</span>
                  </div>
                </div>
                <div className="font-semibold text-slate-900 lang-te">{fq.question}</div>
                {fq.resolved_by_teacher ? (
                  <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-900">
                    <strong>Teacher Answer:</strong> {fq.teacher_resolution}
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    <input
                      value={resolutionDrafts[fq.id] || ''}
                      onChange={(e) => setResolutionDrafts((p) => ({ ...p, [fq.id]: e.target.value }))}
                      placeholder="Write verified answer or syllabus guidance for the student..."
                      className="flex-1 min-w-[240px] rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => handleResolveFlag(fq.id)}
                      className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                    >
                      Send Resolution
                    </button>
                  </div>
                )}
              </Card>
            ))
          )}
        </div>
      )}
    </div>
  );
};
