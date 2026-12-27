import React from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Download, RefreshCw, Trash2, Wifi, WifiOff } from 'lucide-react';
import { useOffline } from '../context/OfflineContext';
import { Badge, Card } from '../components/ui';

export const DownloadsPage: React.FC = () => {
  const { isOnline, offlinePacks, pendingSyncCount, syncing, syncPending, deleteOfflineLesson } = useOffline();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">My Offline Downloads</h1>
          <p className="text-sm text-slate-600 mt-1">
            Lesson packs saved locally in IndexedDB remain fully readable (with Telugu explanations, formulas &amp; cached quizzes) even without internet connectivity.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant={isOnline ? 'emerald' : 'rose'}>
            {isOnline ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
            {isOnline ? 'Online' : 'Offline'}
          </Badge>
          {pendingSyncCount > 0 && (
            <button
              type="button"
              onClick={syncPending}
              disabled={!isOnline || syncing}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
              Sync {pendingSyncCount} Pending Item(s)
            </button>
          )}
        </div>
      </div>

      <Card className="p-4 bg-indigo-50/50 border-indigo-200 text-xs text-indigo-900 leading-relaxed">
        <strong>Offline Limitation Notice:</strong> Previously downloaded lessons, revision notes, and cached quizzes work 100% offline.
        New AI Tutor LLM generation requests cannot run offline unless an actual local model (e.g., Ollama) is installed on your host machine.
      </Card>

      {offlinePacks.length === 0 ? (
        <Card className="p-10 text-center space-y-3">
          <Download className="h-8 w-8 text-slate-400 mx-auto" />
          <h2 className="text-base font-bold text-slate-800">No offline lesson packs yet</h2>
          <p className="text-sm text-slate-500">
            Open any lesson in Learn Mode and click <strong>Save Offline</strong> to download it onto this device.
          </p>
          <Link to="/learn" className="inline-block rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white">
            Browse Learn Mode
          </Link>
        </Card>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {offlinePacks.map((pack) => (
            <Card key={pack.lesson_id} className="p-5 flex flex-col justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Badge variant="teal">Saved in IndexedDB</Badge>
                  <span className="text-xs text-slate-500">{pack.size_kb} KB</span>
                </div>
                <h3 className="mt-2.5 text-base font-bold text-slate-900">{pack.lesson.title_en}</h3>
                <p className="text-sm text-indigo-700 lang-te">{pack.lesson.title_te}</p>
                <p className="text-xs text-slate-500 mt-1">
                  Downloaded: {new Date(pack.downloaded_at).toLocaleString()}
                  {pack.quiz ? ' · Includes cached quiz' : ''}
                </p>
              </div>
              <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100">
                <Link
                  to={`/learn?lessonId=${pack.lesson_id}&chapterId=${pack.chapter_id}`}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  <BookOpen className="h-3.5 w-3.5" /> Open Offline Lesson
                </Link>
                <button
                  type="button"
                  onClick={() => deleteOfflineLesson(pack.lesson_id)}
                  className="inline-flex items-center gap-1 rounded-xl border border-rose-200 px-3 py-2 text-xs font-medium text-rose-700 hover:bg-rose-50"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Remove
                </button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};
