import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, getStoredToken } from '../services/api';
import {
  enqueueSyncItem,
  getAllOfflineLessonPacks,
  getPendingSyncItems,
  removeOfflineLessonPack,
  removeSyncItem,
  saveLessonPackOffline,
} from '../services/indexedDb';
import type { Lesson, OfflineLessonPack, Quiz } from '../types';

interface OfflineContextValue {
  isOnline: boolean;
  offlinePacks: OfflineLessonPack[];
  pendingSyncCount: number;
  syncing: boolean;
  saveLessonOffline: (lesson: Lesson, chapterTitle: string, quiz?: Quiz | null) => Promise<number>;
  deleteOfflineLesson: (lessonId: number) => Promise<void>;
  isLessonSavedOffline: (lessonId: number) => boolean;
  queueProgressUpdate: (payload: {
    chapter_id: number;
    lesson_id: number;
    status: 'not_started' | 'in_progress' | 'completed';
    completion_percent: number;
    time_spent_seconds: number;
    last_mode: 'learn' | 'exam';
  }) => Promise<void>;
  queueQuizSubmit: (
    quizId: number,
    answers: { question_id: number; selected_answer: string }[],
    timeSpentSeconds: number
  ) => Promise<void>;
  syncPending: () => Promise<void>;
  refreshOfflineState: () => Promise<void>;
}

const OfflineContext = createContext<OfflineContextValue | undefined>(undefined);

export const OfflineProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isOnline, setIsOnline] = useState<boolean>(navigator.onLine);
  const [offlinePacks, setOfflinePacks] = useState<OfflineLessonPack[]>([]);
  const [pendingSyncCount, setPendingSyncCount] = useState<number>(0);
  const [syncing, setSyncing] = useState<boolean>(false);

  const refreshOfflineState = useCallback(async () => {
    try {
      const [packs, pending] = await Promise.all([getAllOfflineLessonPacks(), getPendingSyncItems()]);
      setOfflinePacks(packs);
      setPendingSyncCount(pending.length);
    } catch {
      // IndexedDB unavailable in restricted environments
    }
  }, []);

  const syncPending = useCallback(async () => {
    if (!navigator.onLine) return;
    setSyncing(true);
    try {
      const pending = await getPendingSyncItems();
      for (const item of pending) {
        try {
          if (item.type === 'progress_update') {
            await api.updateProgress(item.payload as Parameters<typeof api.updateProgress>[0]);
          } else if (item.type === 'quiz_submit') {
            const p = item.payload as {
              quiz_id: number;
              answers: { question_id: number; selected_answer: string }[];
              time_spent_seconds: number;
              client_submission_id: string;
            };
            await api.submitQuiz(p.quiz_id, {
              answers: p.answers,
              time_spent_seconds: p.time_spent_seconds,
              client_submission_id: p.client_submission_id,
            });
          }
          await removeSyncItem(item.id);
        } catch {
          // Stop on network failure and retry on next online event
          break;
        }
      }
      await refreshOfflineState();
    } finally {
      setSyncing(false);
    }
  }, [refreshOfflineState]);

  useEffect(() => {
    refreshOfflineState();
    const handleOnline = () => {
      setIsOnline(true);
      syncPending();
    };
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [refreshOfflineState, syncPending]);

  const saveLessonOffline = async (lesson: Lesson, chapterTitle: string, quiz?: Quiz | null) => {
    const serialized = JSON.stringify({ lesson, quiz });
    const sizeKb = Math.max(1, Math.round(new Blob([serialized]).size / 1024));
    const pack: OfflineLessonPack = {
      lesson_id: lesson.id,
      chapter_id: lesson.chapter_id,
      chapter_title: chapterTitle,
      lesson,
      quiz: quiz || null,
      downloaded_at: new Date().toISOString(),
      size_kb: sizeKb,
    };
    await saveLessonPackOffline(pack);
    if (navigator.onLine && getStoredToken()) {
      api.recordDownload({ lesson_id: lesson.id, chapter_id: lesson.chapter_id, pack_size_kb: sizeKb }).catch(() => {});
    }
    await refreshOfflineState();
    return sizeKb;
  };

  const deleteOfflineLesson = async (lessonId: number) => {
    await removeOfflineLessonPack(lessonId);
    await refreshOfflineState();
  };

  const isLessonSavedOffline = (lessonId: number) =>
    offlinePacks.some((p) => p.lesson_id === lessonId);

  const queueProgressUpdate: OfflineContextValue['queueProgressUpdate'] = async (payload) => {
    if (navigator.onLine) {
      try {
        await api.updateProgress(payload);
        return;
      } catch {
        // Fallback to sync queue
      }
    }
    await enqueueSyncItem({
      id: `prog-${payload.lesson_id}-${Date.now()}`,
      type: 'progress_update',
      payload,
      created_at: new Date().toISOString(),
    });
    await refreshOfflineState();
  };

  const queueQuizSubmit: OfflineContextValue['queueQuizSubmit'] = async (
    quizId,
    answers,
    timeSpentSeconds
  ) => {
    const clientId = `offline-${quizId}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    await enqueueSyncItem({
      id: clientId,
      type: 'quiz_submit',
      payload: {
        quiz_id: quizId,
        answers,
        time_spent_seconds: timeSpentSeconds,
        client_submission_id: clientId,
      },
      created_at: new Date().toISOString(),
    });
    await refreshOfflineState();
  };

  return (
    <OfflineContext.Provider
      value={{
        isOnline,
        offlinePacks,
        pendingSyncCount,
        syncing,
        saveLessonOffline,
        deleteOfflineLesson,
        isLessonSavedOffline,
        queueProgressUpdate,
        queueQuizSubmit,
        syncPending,
        refreshOfflineState,
      }}
    >
      {children}
    </OfflineContext.Provider>
  );
};

export function useOffline(): OfflineContextValue {
  const ctx = useContext(OfflineContext);
  if (!ctx) throw new Error('useOffline must be used inside OfflineProvider');
  return ctx;
}
