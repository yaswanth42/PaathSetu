import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  BookOpen,
  Bot,
  Download,
  GraduationCap,
  LogOut,
  Menu,
  MoreHorizontal,
  Pencil,
  Pin,
  Plus,
  Settings,
  Trash2,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  deleteLocalChatSession,
  loadLocalChatSessions,
  onChatSessionsChanged,
  renameLocalChatSession,
  togglePinLocalChatSession,
  type LocalChatSession,
} from '../services/chatHistory';

const MAIN_NAV_ITEMS = [
  { to: '/learn', label: 'Learn Mode', icon: BookOpen },
  { to: '/exam', label: 'Exam Ready Mode', icon: GraduationCap },
  { to: '/downloads', label: 'My Downloads', icon: Download },
  { to: '/settings', label: 'Settings', icon: Settings },
];

function getFirstLetter(name?: string): string {
  const trimmed = (name || '').trim();
  return trimmed ? trimmed[0].toUpperCase() : 'S';
}

function getPageLabel(pathname: string): string {
  if (pathname.startsWith('/learn')) return 'Learn Mode';
  if (pathname.startsWith('/exam')) return 'Exam Ready Mode';
  if (pathname.startsWith('/downloads')) return 'My Downloads';
  if (pathname.startsWith('/settings')) return 'Settings';
  return 'AI Tutor';
}

export const AppLayout: React.FC = () => {
  const { user, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [sidebarMode, setSidebarMode] = useState<'nav' | 'chats'>('nav');
  const [sessions, setSessions] = useState<LocalChatSession[]>(() => loadLocalChatSessions());
  const [menuChatId, setMenuChatId] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');

  const profileRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const location = useLocation();
  const navigate = useNavigate();

  const searchParams = new URLSearchParams(location.search);
  const activeSessionId = searchParams.get('sessionId');

  const isChatHome =
    location.pathname === '/' ||
    location.pathname === '/dashboard' ||
    location.pathname === '/tutor';

  useEffect(() => {
    const sync = () => setSessions(loadLocalChatSessions());
    return onChatSessionsChanged(sync);
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuChatId(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    setProfileOpen(false);
    setMenuChatId(null);
  }, [location.pathname, location.search]);

  const handleLogout = () => {
    logout();
    setProfileOpen(false);
    navigate('/');
  };

  const handleNewChat = () => {
    setMenuChatId(null);
    setMobileOpen(false);
    navigate(`/?new=${Date.now()}`);
  };

  const handleSelectChat = (id: string) => {
    setMenuChatId(null);
    setMobileOpen(false);
    navigate(`/?sessionId=${encodeURIComponent(id)}`);
  };

  const handlePin = (id: string) => {
    setSessions(togglePinLocalChatSession(id));
    setMenuChatId(null);
  };

  const startRename = (s: LocalChatSession) => {
    setRenamingId(s.id);
    setRenameValue(s.title);
    setMenuChatId(null);
  };

  const commitRename = (id: string) => {
    if (renameValue.trim()) {
      setSessions(renameLocalChatSession(id, renameValue));
    }
    setRenamingId(null);
    setRenameValue('');
  };

  const handleDelete = (id: string) => {
    setSessions(deleteLocalChatSession(id));
    setMenuChatId(null);
    if (activeSessionId === id) {
      navigate('/');
    }
  };

  const renderSidebarBody = (onNavClick?: () => void) => {
    if (sidebarMode === 'chats') {
      return (
        <div className="flex-1 flex flex-col min-h-0">
          {/* Top Back + New Chat bar */}
          <div className="px-3 py-3 border-b border-slate-100 flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setSidebarMode('nav');
                setMenuChatId(null);
                setRenamingId(null);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition"
              title="Back to menu"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back</span>
            </button>
            <button
              type="button"
              onClick={handleNewChat}
              className="ml-auto inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700 transition"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>New Chat</span>
            </button>
          </div>

          {/* ChatGPT-style Conversation List */}
          <div className="flex-1 overflow-y-auto px-2 py-3 space-y-0.5" aria-label="AI Tutor chat history">
            {sessions.length === 0 ? (
              <div className="px-3 py-8 text-center text-xs text-slate-400">
                No previous chats yet.
              </div>
            ) : (
              sessions.map((s) => {
                const isActive = isChatHome && activeSessionId === s.id;
                const isRenaming = renamingId === s.id;
                const isMenuOpen = menuChatId === s.id;

                return (
                  <div
                    key={s.id}
                    className={`group relative flex items-center rounded-xl transition ${
                      isActive ? 'bg-indigo-50 text-indigo-800' : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {isRenaming ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          commitRename(s.id);
                        }}
                        className="flex-1 px-2.5 py-1.5"
                      >
                        <input
                          autoFocus
                          value={renameValue}
                          onChange={(e) => setRenameValue(e.target.value)}
                          onBlur={() => commitRename(s.id)}
                          onKeyDown={(e) => {
                            if (e.key === 'Escape') {
                              setRenamingId(null);
                              setRenameValue('');
                            }
                          }}
                          className="w-full rounded-lg border border-indigo-400 bg-white px-2 py-1 text-xs text-slate-900 focus:outline-none"
                        />
                      </form>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => handleSelectChat(s.id)}
                          className="flex-1 min-w-0 flex items-center gap-2 px-3 py-2.5 text-left text-xs font-medium"
                        >
                          {s.pinned && (
                            <Pin className="h-3 w-3 text-indigo-500 shrink-0" />
                          )}
                          <span className="truncate lang-te">{s.title}</span>
                        </button>

                        <div
                          className="relative pr-1.5 shrink-0"
                          ref={isMenuOpen ? menuRef : undefined}
                        >
                          <button
                            type="button"
                            aria-label="Chat options"
                            onClick={(e) => {
                              e.stopPropagation();
                              setMenuChatId((curr) => (curr === s.id ? null : s.id));
                            }}
                            className={`p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 transition ${
                              isMenuOpen
                                ? 'opacity-100 bg-slate-200/70 text-slate-700'
                                : 'opacity-100 lg:opacity-0 lg:group-hover:opacity-100 focus:opacity-100'
                            }`}
                          >
                            <MoreHorizontal className="h-4 w-4" />
                          </button>

                          {isMenuOpen && (
                            <div className="absolute right-0 top-8 z-50 w-36 rounded-xl border border-slate-200 bg-white p-1 shadow-lg">
                              <button
                                type="button"
                                onClick={() => handlePin(s.id)}
                                className="w-full flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                              >
                                <Pin className="h-3.5 w-3.5" />
                                {s.pinned ? 'Unpin' : 'Pin'}
                              </button>
                              <button
                                type="button"
                                onClick={() => startRename(s)}
                                className="w-full flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                                Rename
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDelete(s.id)}
                                className="w-full flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                Delete
                              </button>
                            </div>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      );
    }

    return (
      <nav className="flex-1 overflow-y-auto px-3 py-5 space-y-1" aria-label="Main navigation">
        {MAIN_NAV_ITEMS.slice(0, 3).map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            onClick={onNavClick}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-indigo-50 text-indigo-700'
                  : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900'
              }`
            }
          >
            <Icon className="h-[18px] w-[18px] shrink-0" />
            <span>{label}</span>
          </NavLink>
        ))}

        {/* AI Tutor expands chat history right inside the same sidebar area */}
        <button
          type="button"
          onClick={() => {
            setSessions(loadLocalChatSessions());
            setSidebarMode('chats');
            if (!isChatHome) navigate('/');
          }}
          className={`w-full flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors text-left ${
            isChatHome
              ? 'bg-indigo-50 text-indigo-700'
              : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900'
          }`}
        >
          <Bot className="h-[18px] w-[18px] shrink-0" />
          <span>AI Tutor</span>
        </button>

        {MAIN_NAV_ITEMS.slice(3).map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            onClick={onNavClick}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-indigo-50 text-indigo-700'
                  : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900'
              }`
            }
          >
            <Icon className="h-[18px] w-[18px] shrink-0" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
    );
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-slate-200/80 bg-white">
        <div className="h-16 flex items-center px-5 border-b border-slate-100 shrink-0">
          <Link to="/" className="flex items-center gap-3 group">
            <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-indigo-600 to-teal-500 flex items-center justify-center text-white font-bold text-sm shadow-sm group-hover:shadow transition">
              పా
            </div>
            <span className="text-lg font-bold text-slate-900 tracking-tight">PaataSethu</span>
          </Link>
        </div>

        {renderSidebarBody()}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]" onClick={() => setMobileOpen(false)} />
          <div className="relative z-10 w-72 max-w-[82vw] bg-white h-full flex flex-col shadow-xl">
            <div className="h-16 flex items-center justify-between px-4 border-b border-slate-100 shrink-0">
              <Link
                to="/"
                onClick={() => setMobileOpen(false)}
                className="flex items-center gap-2.5"
              >
                <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-indigo-600 to-teal-500 flex items-center justify-center text-white font-bold text-sm">
                  పా
                </div>
                <span className="font-bold text-slate-900">PaataSethu</span>
              </Link>
              <button
                type="button"
                aria-label="Close menu"
                onClick={() => setMobileOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {renderSidebarBody(() => setMobileOpen(false))}
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-h-screen min-w-0">
        {/* Clean Minimal Top Navbar */}
        <header className="sticky top-0 z-30 h-16 border-b border-slate-200/80 bg-white/90 backdrop-blur px-4 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
            >
              <Menu className="h-5 w-5" />
            </button>
            <Link to="/" className="lg:hidden flex items-center gap-2 shrink-0">
              <div className="h-7 w-7 rounded-lg bg-gradient-to-br from-indigo-600 to-teal-500 flex items-center justify-center text-white font-bold text-xs">
                పా
              </div>
              <span className="font-bold text-slate-900 text-sm">PaataSethu</span>
            </Link>
            <span className="hidden lg:block text-sm font-semibold text-slate-700 truncate">
              {getPageLabel(location.pathname)}
            </span>
          </div>

          {/* Top-Right Profile (Alphabet Circle Only) / Auth */}
          <div className="relative shrink-0" ref={profileRef}>
            {!user ? (
              <div className="flex items-center gap-2">
                <Link
                  to="/login"
                  className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-700 hover:bg-slate-50 transition"
                >
                  Log In
                </Link>
                <Link
                  to="/signup"
                  className="rounded-xl bg-indigo-600 px-3.5 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-indigo-700 transition"
                >
                  Sign Up
                </Link>
              </div>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setProfileOpen((v) => !v)}
                  aria-expanded={profileOpen}
                  aria-label="Profile"
                  className="h-9 w-9 rounded-full bg-indigo-600 text-white text-sm font-bold flex items-center justify-center hover:bg-indigo-700 transition shadow-sm"
                >
                  {getFirstLetter(user.name)}
                </button>

                {profileOpen && (
                  <div className="absolute right-0 mt-2 w-64 rounded-2xl border border-slate-200 bg-white shadow-lg overflow-hidden z-50">
                    <div className="p-4 space-y-2 text-xs border-b border-slate-100">
                      <div>
                        <div className="text-[11px] text-slate-400">Name</div>
                        <div className="text-sm font-semibold text-slate-900 truncate">{user.name}</div>
                      </div>
                      <div>
                        <div className="text-[11px] text-slate-400">Email</div>
                        <div className="text-xs font-medium text-slate-700 truncate">{user.email}</div>
                      </div>
                    </div>

                    <div className="p-2">
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="w-full flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50 transition"
                      >
                        <LogOut className="h-4 w-4" />
                        Sign Out
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </header>

        <main
          className={`flex-1 w-full min-w-0 overflow-x-hidden ${
            isChatHome
              ? 'flex flex-col'
              : 'px-4 lg:px-8 py-6 pb-24 lg:pb-10 max-w-5xl mx-auto'
          }`}
        >
          <Outlet />
        </main>
      </div>
    </div>
  );
};
