import React, { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  BookOpen,
  Bot,
  Compass,
  Download,
  GraduationCap,
  Home,
  LineChart,
  LogOut,
  Menu,
  RefreshCw,
  Settings,
  ShieldCheck,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useAccessibility } from '../context/AccessibilityContext';
import { useOffline } from '../context/OfflineContext';
import { AiModeBadge } from '../components/ui';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: Home },
  { to: '/my-learning', label: 'My Learning', icon: Compass },
  { to: '/learn', label: 'Learn Mode', icon: BookOpen },
  { to: '/exam', label: 'Exam Ready', icon: GraduationCap },
  { to: '/tutor', label: 'AI Tutor', icon: Bot },
  { to: '/downloads', label: 'My Downloads', icon: Download },
  { to: '/progress', label: 'Progress', icon: LineChart },
  { to: '/teacher', label: 'Teacher Workspace', icon: ShieldCheck, teacherOnly: false },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export const AppLayout: React.FC = () => {
  const { user, health, logout } = useAuth();
  const { isOnline, pendingSyncCount, syncing, syncPending } = useOffline();
  const { fontSize, increaseFont, decreaseFont, highContrast, toggleHighContrast } = useAccessibility();
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-slate-200 bg-white">
        <div className="flex items-center gap-3 px-5 py-5 border-b border-slate-100">
          <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-indigo-600 to-teal-500 flex items-center justify-center text-white font-bold text-sm shadow-sm">
            పా
          </div>
          <div>
            <Link to="/dashboard" className="text-base font-bold text-slate-900 tracking-tight leading-none block">
              PaathaSetu
            </Link>
            <span className="text-[11px] text-slate-500 lang-te">పాఠసేతు · AI Companion</span>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="Main navigation">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-indigo-50 text-indigo-700'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-slate-100 p-4 space-y-3">
          <div className="rounded-xl bg-slate-50 p-3 text-xs">
            <div className="font-semibold text-slate-800 truncate">{user?.name}</div>
            <div className="text-slate-500 capitalize mt-0.5">{user?.role} account · {user?.preferred_language === 'te' ? 'తెలుగు' : 'English'}</div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-900/40" onClick={() => setMobileOpen(false)} />
          <div className="relative z-10 w-72 max-w-[82vw] bg-white h-full flex flex-col shadow-xl">
            <div className="flex items-center justify-between px-4 py-4 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-indigo-600 to-teal-500 flex items-center justify-center text-white font-bold text-sm">
                  పా
                </div>
                <span className="font-bold text-slate-900">PaathaSetu</span>
              </div>
              <button
                type="button"
                aria-label="Close menu"
                onClick={() => setMobileOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-1">
              {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium ${
                      isActive ? 'bg-indigo-50 text-indigo-700' : 'text-slate-700 hover:bg-slate-100'
                    }`
                  }
                >
                  <Icon className="h-4 w-4" />
                  <span>{label}</span>
                </NavLink>
              ))}
            </nav>
            <div className="border-t border-slate-100 p-4">
              <button
                type="button"
                onClick={handleLogout}
                className="w-full flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700"
              >
                <LogOut className="h-3.5 w-3.5" /> Sign Out
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-h-screen">
        {/* Top Header */}
        <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur px-4 lg:px-8 py-3 flex flex-wrap items-center gap-3 justify-between">
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
            >
              <Menu className="h-5 w-5" />
            </button>
            <AiModeBadge mode={health?.ai_overall_mode || 'DEMO'} />
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium border ${
                isOnline
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-rose-50 text-rose-700 border-rose-200'
              }`}
            >
              {isOnline ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
              {isOnline ? 'Online' : 'Offline Mode'}
            </span>
            {pendingSyncCount > 0 && (
              <button
                type="button"
                onClick={syncPending}
                disabled={!isOnline || syncing}
                className="inline-flex items-center gap-1 rounded-full bg-indigo-50 border border-indigo-200 px-2.5 py-0.5 text-xs font-medium text-indigo-700 hover:bg-indigo-100 disabled:opacity-60"
              >
                <RefreshCw className={`h-3 w-3 ${syncing ? 'animate-spin' : ''}`} />
                {pendingSyncCount} pending sync
              </button>
            )}
          </div>

          {/* Quick Accessibility Controls */}
          <div className="flex items-center gap-2">
            <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs" role="group" aria-label="Text size controls">
              <button
                type="button"
                onClick={decreaseFont}
                aria-label="Decrease font size"
                className="px-2 py-1 rounded hover:bg-white font-semibold text-slate-700"
              >
                A-
              </button>
              <span className="px-1.5 text-slate-500">{fontSize}</span>
              <button
                type="button"
                onClick={increaseFont}
                aria-label="Increase font size"
                className="px-2 py-1 rounded hover:bg-white font-semibold text-slate-700"
              >
                A+
              </button>
            </div>
            <button
              type="button"
              onClick={toggleHighContrast}
              aria-pressed={highContrast}
              className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                highContrast
                  ? 'border-slate-900 bg-slate-900 text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              Contrast
            </button>
          </div>
        </header>

        <main className="flex-1 px-4 lg:px-8 py-6 pb-24 lg:pb-10 max-w-7xl w-full mx-auto min-w-0 overflow-x-hidden">
          <Outlet />
        </main>

        {/* Mobile Bottom Navigation */}
        <nav
          aria-label="Mobile quick navigation"
          className="lg:hidden fixed bottom-0 inset-x-0 z-30 border-t border-slate-200 bg-white flex justify-around py-2 px-1"
        >
          {[
            { to: '/dashboard', label: 'Home', icon: Home },
            { to: '/learn', label: 'Learn', icon: BookOpen },
            { to: '/exam', label: 'Exam', icon: GraduationCap },
            { to: '/tutor', label: 'Tutor', icon: Bot },
            { to: '/downloads', label: 'Offline', icon: Download },
          ].map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex flex-col items-center gap-0.5 px-2 py-1 rounded-lg text-[11px] font-medium ${
                  isActive ? 'text-indigo-700 bg-indigo-50' : 'text-slate-500'
                }`
              }
            >
              <Icon className="h-4 w-4" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
      </div>
    </div>
  );
};
