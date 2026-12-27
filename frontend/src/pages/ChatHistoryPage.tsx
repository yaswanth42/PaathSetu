import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  FileText,
  History,
  MessageSquare,
  Search,
  Trash2,
} from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import {
  clearLocalChatSessions,
  deleteLocalChatSession,
  loadLocalChatSessions,
  type LocalChatSession,
} from '../services/chatHistory';
import type { TutorResponse } from '../types';
import { Card } from '../components/ui';

export const ChatHistoryPage: React.FC = () => {
  const { user } = useAuth();
  const [sessions, setSessions] = useState<LocalChatSession[]>(() => loadLocalChatSessions());
  const [accountHistory, setAccountHistory] = useState<TutorResponse[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!user) {
      setAccountHistory([]);
      return;
    }
    setLoading(true);
    api
      .getTutorHistory()
      .then((rows) => setAccountHistory(rows))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [user]);

  const handleDeleteSession = (id: string) => {
    setSessions(deleteLocalChatSession(id));
  };

  const handleDeleteAccountItem = async (id: number) => {
    try {
      await api.deleteTutorHistoryItem(id);
      setAccountHistory((prev) => prev.filter((item) => item.id !== id));
    } catch {
      // ignore
    }
  };

  const handleClearAll = async () => {
    clearLocalChatSessions();
    setSessions([]);
    if (user) {
      try {
        await api.clearTutorHistory();
        setAccountHistory([]);
      } catch {
        // ignore
      }
    }
  };

  const term = search.trim().toLowerCase();
  const filteredSessions = term
    ? sessions.filter(
        (s) =>
          s.title.toLowerCase().includes(term) ||
          s.messages.some(
            (m) =>
              m.question.toLowerCase().includes(term) ||
              m.answer_te.toLowerCase().includes(term) ||
              m.answer_en.toLowerCase().includes(term)
          )
      )
    : sessions;

  const filteredAccount = term
    ? accountHistory.filter(
        (m) =>
          m.question.toLowerCase().includes(term) ||
          m.answer_te.toLowerCase().includes(term) ||
          m.answer_en.toLowerCase().includes(term)
      )
    : accountHistory;

  const hasAny = filteredSessions.length > 0 || filteredAccount.length > 0;

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Chat History</h1>
          <p className="text-sm text-slate-500 mt-1">
            Review or continue your previous AI Tutor conversations.
          </p>
        </div>
        {(sessions.length > 0 || accountHistory.length > 0) && (
          <button
            type="button"
            onClick={handleClearAll}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3.5 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50 transition"
          >
            <Trash2 className="h-3.5 w-3.5" /> Clear History
          </button>
        )}
      </div>

      {/* Search Bar */}
      <div className="relative">
        <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search conversations..."
          className="w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 py-2.5 text-sm focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
        />
      </div>

      {!hasAny && !loading ? (
        <Card className="p-10 text-center space-y-3">
          <History className="h-8 w-8 text-slate-300 mx-auto" />
          <h2 className="text-base font-semibold text-slate-800">No conversations yet</h2>
          <p className="text-sm text-slate-500">
            Start asking questions in the AI Tutor and your conversations will appear here.
          </p>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            Start a Chat <ArrowRight className="h-4 w-4" />
          </Link>
        </Card>
      ) : (
        <div className="space-y-6">
          {/* Saved Conversation Threads */}
          {filteredSessions.length > 0 && (
            <div className="space-y-3">
              <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                Recent Sessions
              </h2>
              <div className="space-y-2.5">
                {filteredSessions.map((session) => (
                  <Card
                    key={session.id}
                    className="p-4 flex items-center justify-between gap-4 hover:border-indigo-200 transition"
                  >
                    <Link
                      to={`/?sessionId=${encodeURIComponent(session.id)}`}
                      className="flex items-start gap-3 flex-1 min-w-0"
                    >
                      <div className="h-9 w-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                        <MessageSquare className="h-4 w-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-semibold text-slate-900 truncate lang-te">
                          {session.title}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <span>{session.messages.length} message(s)</span>
                          <span>·</span>
                          <span>{new Date(session.updatedAt).toLocaleString()}</span>
                          {session.attachmentName && (
                            <span className="inline-flex items-center gap-1 text-indigo-600">
                              <FileText className="h-3 w-3" /> {session.attachmentName}
                            </span>
                          )}
                        </div>
                      </div>
                    </Link>
                    <div className="flex items-center gap-2 shrink-0">
                      <Link
                        to={`/?sessionId=${encodeURIComponent(session.id)}`}
                        className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        Open
                      </Link>
                      <button
                        type="button"
                        aria-label="Delete session"
                        onClick={() => handleDeleteSession(session.id)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </Card>
                ))}
              </div>
            </div>
          )}

          {/* Account Synced Q&A History */}
          {user && filteredAccount.length > 0 && (
            <div className="space-y-3">
              <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                Saved to Account
              </h2>
              <div className="space-y-2.5">
                {filteredAccount.map((item) => (
                  <Card key={item.id} className="p-4 space-y-2">
                    <div className="flex items-start justify-between gap-3">
                      <div className="text-sm font-semibold text-slate-900 lang-te">
                        {item.question}
                      </div>
                      <button
                        type="button"
                        aria-label="Delete entry"
                        onClick={() => handleDeleteAccountItem(item.id)}
                        className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 shrink-0"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <p className="text-xs text-slate-600 lang-te line-clamp-2">{item.answer_te}</p>
                    <div className="flex items-center justify-between text-[11px] text-slate-400">
                      <span>{item.created_at ? new Date(item.created_at).toLocaleString() : ''}</span>
                      <Link
                        to={`/?q=${encodeURIComponent(item.question)}`}
                        className="font-medium text-indigo-600 hover:underline"
                      >
                        Ask again
                      </Link>
                    </div>
                  </Card>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
