import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useAccessibility } from '../context/AccessibilityContext';
import { AiModeBadge, Badge, Card } from '../components/ui';

export const SettingsPage: React.FC = () => {
  const { user, health, updatePreferences } = useAuth();
  const { fontSize, setFontSize, highContrast, toggleHighContrast } = useAccessibility();

  const [preferredLanguage, setPreferredLanguage] = useState<'te' | 'en'>(user?.preferred_language || 'te');
  const [educationLevel, setEducationLevel] = useState(user?.education_level || 'First-Year B.Tech / Polytechnic');
  const [learningPref, setLearningPref] = useState<'text' | 'audio' | 'both'>(user?.learning_preference || 'both');
  const [savedMsg, setSavedMsg] = useState('');

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await updatePreferences({
      preferred_language: preferredLanguage,
      education_level: educationLevel,
      learning_preference: learningPref,
    });
    setSavedMsg('Preferences saved.');
    setTimeout(() => setSavedMsg(''), 2500);
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Settings &amp; Accessibility</h1>
        <p className="text-sm text-slate-600 mt-1">
          Configure reading comfort, language preferences, and inspect active AI provider modes.
        </p>
      </div>

      {/* Accessibility */}
      <Card className="p-5 space-y-4">
        <h2 className="text-base font-bold text-slate-900">Accessibility &amp; Readability</h2>
        <div>
          <label className="flex items-center justify-between text-sm font-medium text-slate-700 mb-2">
            <span>Reading Font Size</span>
            <span className="font-bold text-indigo-700">{fontSize}px</span>
          </label>
          <input
            type="range"
            min={14}
            max={22}
            value={fontSize}
            onChange={(e) => setFontSize(Number(e.target.value))}
            className="w-full accent-indigo-600"
          />
          <p className="text-xs text-slate-500 mt-1 lang-te">
            ఉదాహరణ: తరంగ చలనం (Wave motion) ఒక చోట నుండి మరొక చోటుకు శక్తిని మోసుకెళ్తుంది.
          </p>
        </div>

        <label className="flex items-center justify-between rounded-xl border border-slate-200 p-3.5 cursor-pointer">
          <div>
            <div className="text-sm font-semibold text-slate-900">High Contrast Mode</div>
            <div className="text-xs text-slate-500">Sharper borders and darker text for readability on low-end displays.</div>
          </div>
          <input
            type="checkbox"
            checked={highContrast}
            onChange={toggleHighContrast}
            className="h-4 w-4 accent-indigo-600"
          />
        </label>
      </Card>

      {/* Learning Preferences */}
      <Card className="p-5 space-y-4">
        <h2 className="text-base font-bold text-slate-900">Learning Preferences</h2>
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Preferred Language</label>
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
              <label className="block text-xs font-medium text-slate-700 mb-1">Delivery Preference</label>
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
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Education Level</label>
            <input
              value={educationLevel}
              onChange={(e) => setEducationLevel(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex items-center gap-3">
            <button type="submit" className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700">
              Save Preferences
            </button>
            {savedMsg && <span className="text-xs font-medium text-emerald-700">{savedMsg}</span>}
          </div>
        </form>
      </Card>

      {/* AI Provider Diagnostics */}
      <Card className="p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900">AI &amp; Document Provider Status</h2>
          <AiModeBadge mode={health?.ai_overall_mode || 'DEMO'} />
        </div>
        <p className="text-xs text-slate-600">{health?.note || 'Connect to backend to inspect live provider diagnostics.'}</p>
        {health && (
          <div className="grid sm:grid-cols-2 gap-2.5 text-xs">
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
              <div className="text-slate-500">LLM Provider</div>
              <div className="font-semibold text-slate-900 mt-0.5">{health.providers.llm.provider}</div>
              <Badge variant={health.providers.llm.mode === 'DEMO' ? 'amber' : 'emerald'} className="mt-1">
                {health.providers.llm.mode}
              </Badge>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
              <div className="text-slate-500">Translation Provider</div>
              <div className="font-semibold text-slate-900 mt-0.5">{health.providers.translation.provider}</div>
              <Badge variant={health.providers.translation.mode === 'DEMO' ? 'amber' : 'emerald'} className="mt-1">
                {health.providers.translation.mode}
              </Badge>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
              <div className="text-slate-500">Embeddings &amp; Retrieval</div>
              <div className="font-semibold text-slate-900 mt-0.5">{health.providers.embeddings.provider}</div>
              <Badge variant="teal" className="mt-1">{health.providers.embeddings.mode}</Badge>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
              <div className="text-slate-500">PDF &amp; OCR Engine</div>
              <div className="font-semibold text-slate-900 mt-0.5">
                PyMuPDF · Tesseract {health.providers.ocr_tesseract_available ? 'Ready' : 'Not Installed'}
              </div>
              <Badge variant={health.providers.ocr_tesseract_available ? 'emerald' : 'slate'} className="mt-1">
                {health.providers.ocr_tesseract_available ? 'OCR ENABLED' : 'TEXT PDF ONLY'}
              </Badge>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
};
