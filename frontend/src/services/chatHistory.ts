import type { TutorResponse } from '../types';

export interface LocalChatSession {
  id: string;
  title: string;
  messages: TutorResponse[];
  updatedAt: string;
  pinned?: boolean;
  chapterId?: number;
  attachmentName?: string;
}

const STORAGE_KEY = 'paatasethu_chat_sessions_v1';
const CHANGE_EVENT = 'paatasethu-chat-sessions-changed';

function notifyChange(): void {
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function onChatSessionsChanged(listener: () => void): () => void {
  window.addEventListener(CHANGE_EVENT, listener);
  return () => window.removeEventListener(CHANGE_EVENT, listener);
}

function sortSessions(sessions: LocalChatSession[]): LocalChatSession[] {
  return [...sessions].sort((a, b) => {
    const pinDiff = Number(Boolean(b.pinned)) - Number(Boolean(a.pinned));
    if (pinDiff !== 0) return pinDiff;
    return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
  });
}

export function loadLocalChatSessions(): LocalChatSession[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as LocalChatSession[];
    return Array.isArray(parsed) ? sortSessions(parsed) : [];
  } catch {
    return [];
  }
}

export function saveLocalChatSessions(sessions: LocalChatSession[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(sortSessions(sessions).slice(0, 50)));
    notifyChange();
  } catch {
    // ignore storage quota errors
  }
}

export function upsertLocalChatSession(session: LocalChatSession): LocalChatSession[] {
  const prev = loadLocalChatSessions();
  const prevMatch = prev.find((s) => s.id === session.id);
  const merged: LocalChatSession = {
    ...session,
    pinned: session.pinned ?? prevMatch?.pinned ?? false,
    title: prevMatch?.title && prevMatch.messages.length > 0 ? prevMatch.title : session.title,
  };
  const updated = sortSessions([merged, ...prev.filter((s) => s.id !== session.id)]);
  saveLocalChatSessions(updated);
  return updated;
}

export function togglePinLocalChatSession(sessionId: string): LocalChatSession[] {
  const updated = sortSessions(
    loadLocalChatSessions().map((s) =>
      s.id === sessionId ? { ...s, pinned: !s.pinned } : s
    )
  );
  saveLocalChatSessions(updated);
  return updated;
}

export function renameLocalChatSession(sessionId: string, newTitle: string): LocalChatSession[] {
  const trimmed = newTitle.trim();
  if (!trimmed) return loadLocalChatSessions();
  const updated = loadLocalChatSessions().map((s) =>
    s.id === sessionId ? { ...s, title: trimmed } : s
  );
  saveLocalChatSessions(updated);
  return updated;
}

export function deleteLocalChatSession(sessionId: string): LocalChatSession[] {
  const updated = loadLocalChatSessions().filter((s) => s.id !== sessionId);
  saveLocalChatSessions(updated);
  return updated;
}

export function clearLocalChatSessions(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
    notifyChange();
  } catch {
    // ignore
  }
}
