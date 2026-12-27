import React, { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Bookmark, Download, Mic, MicOff, Send } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useOffline } from '../context/OfflineContext';
import { useSpeechRecognition } from '../hooks/useSpeechRecognition';
import { getAllOfflineLessonPacks, getOfflineLessonPack } from '../services/indexedDb';
import type { Lesson, TutorResponse } from '../types';
import { Card } from '../components/ui';

export const LearnModePage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const requestedLessonId = Number(searchParams.get('lessonId')) || 0;
  const requestedChapterId = Number(searchParams.get('chapterId')) || 1;

  const { user } = useAuth();
  const { isOnline, saveLessonOffline, isLessonSavedOffline } = useOffline();
  const voice = useSpeechRecognition();

  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [activeLesson, setActiveLesson] = useState<Lesson | null>(null);
  const [showBookmarkedOnly, setShowBookmarkedOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState('');

  // Embedded doubt chat state
  const [chatMessages, setChatMessages] = useState<TutorResponse[]>([]);
  const [doubtText, setDoubtText] = useState('');
  const [sending, setSending] = useState(false);
  const [chatError, setChatError] = useState('');
  const chatEndRef = useRef<HTMLDivElement>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2500);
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
            setActiveLesson(offlineLessons.find((l) => l.id === requestedLessonId) || offlineLessons[0]);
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
          setActiveLesson(list.find((l) => l.id === requestedLessonId) || list[0]);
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

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages, sending]);

  const handleBookmark = async () => {
    if (!activeLesson || !isOnline) return;
    if (!user) {
      showToast('Log in to bookmark lessons.');
      return;
    }
    try {
      const res = await api.toggleBookmark(activeLesson.id);
      setActiveLesson({ ...activeLesson, is_bookmarked: res.bookmarked });
      setLessons((prev) =>
        prev.map((l) => (l.id === activeLesson.id ? { ...l, is_bookmarked: res.bookmarked } : l))
      );
      showToast(res.bookmarked ? 'Bookmarked.' : 'Removed from bookmarks.');
    } catch {
      showToast('Could not update bookmark.');
    }
  };

  const handleSaveOffline = async () => {
    if (!activeLesson) return;
    try {
      let quiz = null;
      if (isOnline) {
        try {
          quiz = await api.getQuiz(activeLesson.chapter_id, 'exam');
        } catch {
          quiz = null;
        }
      }
      await saveLessonOffline(activeLesson, 'Engineering Physics — Waves & Wave Motion', quiz);
      showToast('Saved offline! Open it anytime from My Downloads.');
    } catch {
      showToast('Could not save lesson offline.');
    }
  };

  const askDoubt = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = doubtText.trim();
    if (!q || !activeLesson || sending) return;
    if (!isOnline) {
      setChatError('Asking doubts requires an internet connection.');
      return;
    }
    setSending(true);
    setChatError('');
    try {
      const res = await api.askTutor({
        question: q,
        chapter_id: activeLesson.chapter_id,
        preferred_language: user?.preferred_language || 'te',
      });
      setChatMessages((prev) => [...prev, { ...res, id: res.id || Date.now(), question: q }]);
      setDoubtText('');
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Unable to send your doubt.');
    } finally {
      setSending(false);
    }
  };

  const handleVoiceToggle = () => {
    if (voice.listening) {
      voice.stop();
    } else {
      const lang = user?.preferred_language === 'en' ? 'en-IN' : 'te-IN';
      voice.start(lang, (transcript) =>
        setDoubtText((prev) => (prev ? `${prev} ${transcript}` : transcript))
      );
    }
  };

  if (loading) {
    return <div className="py-12 text-center text-sm text-slate-500">Loading lessons...</div>;
  }

  const visibleLessons = showBookmarkedOnly ? lessons.filter((l) => l.is_bookmarked) : lessons;

  if (!activeLesson) {
    return (
      <Card className="p-8 text-center text-sm text-slate-500">
        No lessons available right now.
      </Card>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Clean Header with Bookmark */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{activeLesson.title_en}</h1>
          <p className="text-base text-indigo-700 font-medium lang-te mt-0.5">{activeLesson.title_te}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleSaveOffline}
            className="inline-flex items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-3 py-2 text-xs font-semibold text-teal-800 hover:bg-teal-100 transition"
          >
            <Download className="h-3.5 w-3.5" />
            {isLessonSavedOffline(activeLesson.id) ? 'Saved Offline' : 'Save Offline'}
          </button>
          <button
            type="button"
            onClick={() => setShowBookmarkedOnly((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition ${
              showBookmarkedOnly
                ? 'border-indigo-300 bg-indigo-50 text-indigo-700'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            Bookmarked ({lessons.filter((l) => l.is_bookmarked).length})
          </button>
          <button
            type="button"
            onClick={handleBookmark}
            aria-label={activeLesson.is_bookmarked ? 'Remove bookmark' : 'Bookmark lesson'}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
              activeLesson.is_bookmarked
                ? 'border-amber-300 bg-amber-50 text-amber-800'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Bookmark className={`h-3.5 w-3.5 ${activeLesson.is_bookmarked ? 'fill-amber-500 text-amber-500' : ''}`} />
            {activeLesson.is_bookmarked ? 'Bookmarked' : 'Bookmark'}
          </button>
        </div>
      </div>

      {toast && (
        <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-medium text-emerald-800">
          {toast}
        </div>
      )}

      {/* Topic Selector */}
      {visibleLessons.length === 0 ? (
        <Card className="p-6 text-center text-sm text-slate-500">
          No bookmarked lessons yet.
        </Card>
      ) : (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {visibleLessons.map((l) => (
            <button
              key={l.id}
              type="button"
              onClick={() => {
                setActiveLesson(l);
                setChatMessages([]);
              }}
              className={`shrink-0 rounded-xl border px-3.5 py-2 text-left transition ${
                l.id === activeLesson.id
                  ? 'border-indigo-600 bg-indigo-600 text-white shadow-sm'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center gap-1.5 text-xs font-semibold">
                {l.is_bookmarked && <Bookmark className="h-3 w-3 fill-current" />}
                <span>{l.title_en}</span>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* 1. Original Concept */}
      <Card className="overflow-hidden">
        <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-100">
          <h2 className="text-sm font-bold text-slate-800">Original Concept</h2>
        </div>
        <div className="p-5 text-sm text-slate-700 leading-relaxed whitespace-pre-line">
          {activeLesson.original_english}
        </div>
      </Card>

      {/* 2. Simple Explanation */}
      <Card className="overflow-hidden border-indigo-200">
        <div className="px-5 py-3.5 bg-indigo-50/70 border-b border-indigo-100">
          <h2 className="text-sm font-bold text-indigo-900">Simple Explanation</h2>
        </div>
        <div className="p-5 text-sm text-slate-800 lang-te leading-relaxed whitespace-pre-line">
          {activeLesson.telugu_simple}
        </div>
      </Card>

      {/* 3. Bottom Doubt Chat (ChatGPT-style inside Learn Mode) */}
      <Card className="overflow-hidden border-slate-200">
        <div className="px-5 py-3 bg-slate-50 border-b border-slate-100">
          <h2 className="text-sm font-semibold text-slate-800">Ask a Doubt</h2>
        </div>

        <div className="p-4 sm:p-5 space-y-4">
          {chatMessages.length > 0 && (
            <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
              {chatMessages.map((msg, idx) => (
                <div key={`${msg.id}-${idx}`} className="space-y-2">
                  <div className="flex justify-end">
                    <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-indigo-600 px-3.5 py-2 text-xs sm:text-sm text-white lang-te">
                      {msg.question}
                    </div>
                  </div>
                  <div className="flex justify-start">
                    <div className="max-w-[90%] rounded-2xl rounded-bl-sm bg-slate-100 px-4 py-3 text-xs sm:text-sm text-slate-800 space-y-2">
                      <p className="lang-te whitespace-pre-line">{msg.answer_te}</p>
                      {msg.answer_en && (
                        <p className="text-xs text-slate-600 border-t border-slate-200 pt-2 whitespace-pre-line">
                          {msg.answer_en}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              ))}
              {sending && (
                <div className="text-xs text-slate-400">Thinking...</div>
              )}
              <div ref={chatEndRef} />
            </div>
          )}

          {chatError && (
            <div role="alert" className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700">
              {chatError}
            </div>
          )}

          <form
            onSubmit={askDoubt}
            className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-3 py-2 focus-within:border-indigo-400 focus-within:ring-2 focus-within:ring-indigo-100 transition"
          >
            <input
              value={doubtText}
              onChange={(e) => setDoubtText(e.target.value)}
              placeholder="Type your doubt about this lesson..."
              className="flex-1 min-w-0 bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none lang-te"
            />
            <button
              type="button"
              onClick={handleVoiceToggle}
              aria-label={voice.listening ? 'Stop voice input' : 'Start voice input'}
              className={`rounded-xl p-2 transition ${
                voice.listening ? 'bg-rose-50 text-rose-600 animate-pulse' : 'text-slate-500 hover:bg-slate-100'
              }`}
            >
              {voice.listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            </button>
            <button
              type="submit"
              disabled={sending || !doubtText.trim()}
              aria-label="Send doubt"
              className="inline-flex items-center justify-center rounded-xl bg-indigo-600 h-9 w-9 text-white hover:bg-indigo-700 disabled:opacity-40 transition shrink-0"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      </Card>
    </div>
  );
};
