import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Download,
  Flame,
  GraduationCap,
  Sparkles,
} from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useOffline } from '../context/OfflineContext';
import type { Chapter, ProgressSummary, Subject } from '../types';
import { Badge, Card } from '../components/ui';

export const DashboardPage: React.FC = () => {
  const { user } = useAuth();
  const { isOnline, offlinePacks } = useOffline();
  const [progress, setProgress] = useState<ProgressSummary | null>(null);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      if (!isOnline) {
        setLoading(false);
        return;
      }
      try {
        const [prog, subjs] = await Promise.all([api.getProgress(), api.getSubjects()]);
        if (!active) return;
        setProgress(prog);
        setSubjects(subjs);
        if (subjs.length > 0) {
          const chs = await api.getChapters(subjs[0].id);
          if (active) setChapters(chs);
        }
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load dashboard data.');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [isOnline]);

  return (
    <div className="space-y-6">
      {/* Welcome Hero */}
      <div className="rounded-3xl bg-gradient-to-r from-indigo-700 via-indigo-600 to-teal-600 p-6 lg:p-8 text-white shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="max-w-2xl">
            <Badge variant="slate" className="bg-white/15 border-white/25 text-white mb-3">
              DEMO CONTENT · First-Year Engineering Physics Pilot
            </Badge>
            <h1 className="text-2xl lg:text-3xl font-bold tracking-tight">
              Welcome back, {user?.name?.split(' ')[0] || 'Student'}
            </h1>
            <p className="mt-1.5 text-sm lg:text-base text-indigo-100 lang-te">
              తెలుగులో సులభంగా అర్థం చేసుకోండి — ఆంగ్ల సాంకేతిక పదాలతో పరీక్షలకు సిద్ధం కండి.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Link
              to="/learn"
              className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-indigo-700 hover:bg-indigo-50"
            >
              <BookOpen className="h-4 w-4" /> Learn Mode
            </Link>
            <Link
              to="/exam"
              className="inline-flex items-center gap-2 rounded-xl bg-teal-500/90 border border-white/20 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-500"
            >
              <GraduationCap className="h-4 w-4" /> Exam Ready
            </Link>
          </div>
        </div>
      </div>

      {!isOnline && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          You are currently offline. You can open your{' '}
          <strong>{offlinePacks.length} downloaded lesson pack(s)</strong> in{' '}
          <Link to="/downloads" className="underline font-semibold">
            My Downloads
          </Link>
          . New AI tutoring requests will resume when internet connectivity returns.
        </div>
      )}

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">{error}</div>
      )}

      {/* Key KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-4">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Completed Lessons</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">
            {loading ? '—' : `${progress?.completed_lessons ?? 0} / ${progress?.total_lessons ?? 0}`}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {progress ? `${progress.overall_completion_percent}% overall progress` : 'Offline view'}
          </div>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Quiz Performance</span>
            <Award className="h-4 w-4 text-indigo-500" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">
            {loading ? '—' : progress?.average_quiz_score != null ? `${progress.average_quiz_score}%` : 'No quiz yet'}
          </div>
          <div className="mt-1 text-xs text-slate-500">{progress?.quiz_attempts_count ?? 0} attempt(s) recorded</div>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Saved Offline</span>
            <Download className="h-4 w-4 text-teal-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">{offlinePacks.length}</div>
          <div className="mt-1 text-xs text-slate-500">Lesson packs on this device</div>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Active Streak</span>
            <Flame className="h-4 w-4 text-amber-500" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">
            {loading ? '—' : `${progress?.learning_streak_days ?? 0} day(s)`}
          </div>
          <div className="mt-1 text-xs text-slate-500">{progress?.total_time_minutes ?? 0} min studied</div>
        </Card>
      </div>

      {/* Recommended Activity + Continue Learning */}
      <div className="grid lg:grid-cols-3 gap-6">
        <Card className="p-5 lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">Continue Learning</h2>
            <Link to="/my-learning" className="text-xs font-semibold text-indigo-600 hover:underline">
              Browse all chapters
            </Link>
          </div>
          {progress?.recent_lessons?.length ? (
            <div className="space-y-3">
              {progress.recent_lessons.map((item) => (
                <Link
                  key={item.lesson_id}
                  to={`/learn?lessonId=${item.lesson_id}`}
                  className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 p-3.5 hover:border-indigo-300 hover:bg-indigo-50/40 transition"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-sm text-slate-900 truncate">{item.title_en}</div>
                    <div className="text-xs text-slate-500 lang-te truncate">{item.title_te}</div>
                    <div className="mt-2 h-1.5 w-48 max-w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-indigo-600"
                        style={{ width: `${Math.min(100, item.completion_percent)}%` }}
                      />
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <Badge variant={item.status === 'completed' ? 'emerald' : 'indigo'}>
                      {Math.round(item.completion_percent)}%
                    </Badge>
                    <div className="text-[11px] text-slate-400 mt-1 capitalize">{item.last_mode} mode</div>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <div className="rounded-xl bg-slate-50 p-6 text-center text-sm text-slate-500">
              Open a lesson in Learn Mode to start tracking your progress here.
            </div>
          )}
        </Card>

        <Card className="p-5 flex flex-col justify-between bg-gradient-to-b from-teal-50/70 to-white border-teal-200/70">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 mb-2">
              <Sparkles className="h-4 w-4" /> Recommended Next
            </div>
            <h3 className="text-base font-bold text-slate-900">
              {progress?.recommended_next?.title || 'Start Waves & Wave Motion'}
            </h3>
            <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
              {progress?.recommended_next?.reason || 'Begin with our pilot Engineering Physics demonstration chapter.'}
            </p>
          </div>
          <Link
            to={progress?.recommended_next?.route || '/learn'}
            className="mt-5 inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-700"
          >
            Go Now <ArrowRight className="h-4 w-4" />
          </Link>
        </Card>
      </div>

      {/* Subjects & Chapters */}
      <div className="space-y-3">
        <h2 className="text-base font-bold text-slate-900">Available Subjects</h2>
        <div className="grid md:grid-cols-2 gap-4">
          {subjects.map((subj) => (
            <Card key={subj.id} className="p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <Badge variant="indigo">{subj.code}</Badge>
                    {subj.is_demo && <Badge variant="amber">DEMO</Badge>}
                  </div>
                  <h3 className="mt-2 text-lg font-bold text-slate-900">{subj.name_en}</h3>
                  <p className="text-sm text-teal-700 lang-te">{subj.name_te}</p>
                </div>
                <span className="text-xs text-slate-500">{subj.chapter_count} chapter(s)</span>
              </div>
              <p className="mt-2 text-xs text-slate-600 leading-relaxed">{subj.description}</p>
              {subj.code === 'PHY101' && chapters.length > 0 && (
                <div className="mt-4 pt-4 border-t border-slate-100 space-y-2">
                  {chapters.map((ch) => (
                    <div key={ch.id} className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-slate-800">{ch.title_en}</span>
                      <div className="flex gap-2">
                        <Link to={`/learn?chapterId=${ch.id}`} className="font-semibold text-indigo-600 hover:underline">
                          Learn
                        </Link>
                        <Link to={`/exam?chapterId=${ch.id}`} className="font-semibold text-teal-600 hover:underline">
                          Exam Ready
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
};
