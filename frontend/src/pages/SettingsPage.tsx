import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { LogOut, RefreshCw, User as UserIcon, Wifi, WifiOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useAccessibility } from '../context/AccessibilityContext';
import { useOffline } from '../context/OfflineContext';
import { Card } from '../components/ui';

export const SettingsPage: React.FC = () => {
  const { user, logout, updatePreferences } = useAuth();
  const {
    fontSize,
    setFontSize,
    increaseFont,
    decreaseFont,
  } = useAccessibility();
  const { isOnline, offlinePacks, pendingSyncCount, syncing, syncPending } = useOffline();

  const [preferredLanguage, setPreferredLanguage] = useState<'te' | 'en'>(
    user?.preferred_language || 'te'
  );
  const [educationLevel, setEducationLevel] = useState(
    user?.education_level || 'First-Year B.Tech / Polytechnic'
  );
  const [preferredSubject, setPreferredSubject] = useState(
    user?.preferred_subject || 'Engineering Physics'
  );
  const [learningPref, setLearningPref] = useState<'text' | 'audio' | 'both'>(
    user?.learning_preference || 'both'
  );
  const [savedMsg, setSavedMsg] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    try {
      await updatePreferences({
        preferred_language: preferredLanguage,
        education_level: educationLevel,
        preferred_subject: preferredSubject,
        learning_preference: learningPref,
      });
      setSavedMsg('Preferences saved.');
      setTimeout(() => setSavedMsg(''), 2500);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Settings</h1>
        <p className="text-sm text-slate-500 mt-1">
          Manage your profile, reading comfort, language preferences, and offline status.
        </p>
      </div>

      {/* Account & Student Details */}
      <Card className="p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2">
          <UserIcon className="h-4 w-4 text-slate-500" />
          <h2 className="text-base font-bold text-slate-900">Account &amp; Profile</h2>
        </div>

        {user ? (
          <div className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-3 text-sm">
              <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
                <div className="text-xs text-slate-500">Full Name</div>
                <div className="font-semibold text-slate-900 mt-0.5">{user.name}</div>
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
                <div className="text-xs text-slate-500">Email</div>
                <div className="font-semibold text-slate-900 mt-0.5 truncate">{user.email}</div>
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
                <div className="text-xs text-slate-500">Education Level</div>
                <div className="font-semibold text-slate-900 mt-0.5">{user.education_level}</div>
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
                <div className="text-xs text-slate-500">Preferred Subject</div>
                <div className="font-semibold text-slate-900 mt-0.5">{user.preferred_subject}</div>
              </div>
            </div>
            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 transition"
            >
              <LogOut className="h-3.5 w-3.5" /> Sign Out
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-slate-50 border border-slate-100 p-4">
            <div className="text-sm text-slate-600">
              Sign in to save your chat history, bookmarks, and learning preferences across devices.
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Link
                to="/login"
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                Log In
              </Link>
              <Link
                to="/signup"
                className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                Sign Up
              </Link>
            </div>
          </div>
        )}
      </Card>

      {/* Reading & Accessibility (moved from navbar) */}
      <Card className="p-5 sm:p-6 space-y-5">
        <h2 className="text-base font-bold text-slate-900">Display &amp; Accessibility</h2>

        <div className="space-y-3">
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="text-sm font-medium text-slate-800">Reading Font Size</div>
              <div className="text-xs text-slate-500">Adjust text size across lessons and chat.</div>
            </div>
            <div className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-50 p-1 text-xs">
              <button
                type="button"
                onClick={decreaseFont}
                aria-label="Decrease font size"
                className="px-2.5 py-1 rounded-lg hover:bg-white font-semibold text-slate-700"
              >
                A-
              </button>
              <span className="px-2.5 font-semibold text-slate-800">{fontSize}px</span>
              <button
                type="button"
                onClick={increaseFont}
                aria-label="Increase font size"
                className="px-2.5 py-1 rounded-lg hover:bg-white font-semibold text-slate-700"
              >
                A+
              </button>
            </div>
          </div>
          <input
            type="range"
            min={14}
            max={22}
            value={fontSize}
            onChange={(e) => setFontSize(Number(e.target.value))}
            className="w-full accent-indigo-600"
          />
          <p className="text-xs text-slate-500 lang-te">
            ఉదాహరణ: తరంగ చలనం (Wave motion) ఒక చోట నుండి మరొక చోటుకు శక్తిని మోసుకెళ్తుంది.
          </p>
        </div>
      </Card>

      {/* Learning Preferences */}
      {user && (
        <Card className="p-5 sm:p-6 space-y-4">
          <h2 className="text-base font-bold text-slate-900">Learning Preferences</h2>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Preferred Language
                </label>
                <select
                  value={preferredLanguage}
                  onChange={(e) => setPreferredLanguage(e.target.value as 'te' | 'en')}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  <option value="te">Telugu (తెలుగు-first)</option>
                  <option value="en">English</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Delivery Preference
                </label>
                <select
                  value={learningPref}
                  onChange={(e) => setLearningPref(e.target.value as 'text' | 'audio' | 'both')}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  <option value="both">Text + Audio</option>
                  <option value="text">Text Only</option>
                  <option value="audio">Audio First</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Education Level
                </label>
                <input
                  value={educationLevel}
                  onChange={(e) => setEducationLevel(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Preferred Subject
                </label>
                <input
                  value={preferredSubject}
                  onChange={(e) => setPreferredSubject(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
              >
                {saving ? 'Saving...' : 'Save Preferences'}
              </button>
              {savedMsg && <span className="text-xs font-medium text-emerald-700">{savedMsg}</span>}
            </div>
          </form>
        </Card>
      )}

      {/* Connectivity & Offline Sync (moved from navbar) */}
      <Card className="p-5 sm:p-6 space-y-3">
        <h2 className="text-base font-bold text-slate-900">Connection &amp; Offline Storage</h2>
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 border border-slate-100 p-4">
          <div className="flex items-center gap-2.5 text-sm">
            {isOnline ? (
              <Wifi className="h-4 w-4 text-emerald-600" />
            ) : (
              <WifiOff className="h-4 w-4 text-rose-600" />
            )}
            <div>
              <div className="font-semibold text-slate-900">
                {isOnline ? 'Connected' : 'Offline'}
              </div>
              <div className="text-xs text-slate-500">
                {offlinePacks.length} lesson pack(s) saved on this device
                {pendingSyncCount > 0 ? ` · ${pendingSyncCount} pending sync` : ''}
              </div>
            </div>
          </div>

          {pendingSyncCount > 0 && (
            <button
              type="button"
              onClick={syncPending}
              disabled={!isOnline || syncing}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
              Sync Now
            </button>
          )}
        </div>
      </Card>
    </div>
  );
};
