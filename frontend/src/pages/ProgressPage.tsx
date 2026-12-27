import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Award, CheckCircle2, Clock, Flame } from 'lucide-react';
import { api } from '../services/api';
import type { ProgressSummary } from '../types';
import { Badge, Card } from '../components/ui';

export const ProgressPage: React.FC = () => {
  const [data, setData] = useState<ProgressSummary | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.getProgress().then(setData).catch((e) => setError(e instanceof Error ? e.message : 'Unable to load progress.'));
  }, []);

  if (error) {
    return <Card className="p-6 text-sm text-rose-700">{error}</Card>;
  }
  if (!data) {
    return <div className="py-12 text-center text-sm text-slate-500">Loading your progress analytics...</div>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Learning Progress &amp; Personalization</h1>
        <p className="text-sm text-slate-600 mt-1">
          Every metric and revision recommendation below is computed strictly from your recorded lesson progress and quiz attempts.
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-4">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <CheckCircle2 className="h-4 w-4 text-emerald-500" /> Completion
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-2">{data.overall_completion_percent}%</div>
          <div className="text-xs text-slate-500">{data.completed_lessons} of {data.total_lessons} lessons</div>
        </Card>
        <Card className="p-4">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <Award className="h-4 w-4 text-indigo-500" /> Avg Quiz Score
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-2">
            {data.average_quiz_score != null ? `${data.average_quiz_score}%` : '—'}
          </div>
          <div className="text-xs text-slate-500">{data.quiz_attempts_count} attempt(s)</div>
        </Card>
        <Card className="p-4">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <Clock className="h-4 w-4 text-teal-600" /> Time Studied
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-2">{data.total_time_minutes} min</div>
          <div className="text-xs text-slate-500">Across lessons &amp; quizzes</div>
        </Card>
        <Card className="p-4">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <Flame className="h-4 w-4 text-amber-500" /> Learning Streak
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-2">{data.learning_streak_days} day(s)</div>
          <div className="text-xs text-slate-500">{data.bookmark_count} bookmark(s)</div>
        </Card>
      </div>

      {/* Topics Requiring Revision */}
      <Card className="p-5 space-y-3">
        <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-amber-500" /> Topics Requiring Revision
        </h2>
        {data.topics_to_revise.length === 0 ? (
          <p className="text-sm text-slate-500">
            No weak concepts detected yet. Complete a practice quiz in Exam Ready Mode for personalized revision recommendations.
          </p>
        ) : (
          <div className="grid sm:grid-cols-2 gap-3">
            {data.topics_to_revise.map((t) => (
              <div key={t.concept} className="flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50/70 p-3.5">
                <div>
                  <div className="font-semibold text-sm text-slate-900">{t.label}</div>
                  <div className="text-xs text-amber-800">Missed {t.missed_count} time(s)</div>
                </div>
                <Link to="/learn" className="text-xs font-semibold text-indigo-700 hover:underline">
                  Revise →
                </Link>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Quiz Attempt History */}
      <Card className="p-5 space-y-3">
        <h2 className="text-base font-bold text-slate-900">Recent Quiz Attempts</h2>
        {data.recent_attempts.length === 0 ? (
          <p className="text-sm text-slate-500">No quiz attempts recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-slate-500 border-b border-slate-200">
                  <th className="py-2 pr-4">Date</th>
                  <th className="py-2 pr-4">Score</th>
                  <th className="py-2 pr-4">Correct</th>
                  <th className="py-2">Weak Concepts</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.recent_attempts.map((a) => (
                  <tr key={a.id}>
                    <td className="py-2.5 pr-4 text-xs text-slate-600">
                      {a.created_at ? new Date(a.created_at).toLocaleString() : '—'}
                    </td>
                    <td className="py-2.5 pr-4">
                      <Badge variant={a.score >= 70 ? 'emerald' : 'amber'}>{a.score}%</Badge>
                    </td>
                    <td className="py-2.5 pr-4 text-slate-700">{a.correct_count}/{a.total_questions}</td>
                    <td className="py-2.5 text-xs text-slate-600">
                      {a.weak_concepts.length ? a.weak_concepts.join(', ') : 'None!'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
};
