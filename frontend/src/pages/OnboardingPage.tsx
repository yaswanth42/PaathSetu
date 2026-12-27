import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Card } from '../components/ui';

export const OnboardingPage: React.FC = () => {
  const { user, updatePreferences } = useAuth();
  const navigate = useNavigate();
  const [preferredLanguage, setPreferredLanguage] = useState<'te' | 'en'>(user?.preferred_language || 'te');
  const [educationLevel, setEducationLevel] = useState(user?.education_level || 'First-Year B.Tech / Polytechnic');
  const [preferredSubject, setPreferredSubject] = useState(user?.preferred_subject || 'Engineering Physics');
  const [learningPreference, setLearningPreference] = useState<'text' | 'audio' | 'both'>(user?.learning_preference || 'both');
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updatePreferences({
        preferred_language: preferredLanguage,
        education_level: educationLevel,
        preferred_subject: preferredSubject,
        learning_preference: learningPreference,
        onboarded: true,
      });
      navigate('/dashboard');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto py-8">
      <Card className="p-6 lg:p-8">
        <h1 className="text-2xl font-bold text-slate-900">Personalize Your Learning Companion</h1>
        <p className="text-sm text-slate-600 mt-1 lang-te">
          మీ భాష మరియు అధ్యయన ప్రాధాన్యతలను ఎంచుకోండి — ఇవి Settings లో ఎప్పుడైనా మార్చుకోవచ్చు.
        </p>

        <form onSubmit={handleSave} className="mt-6 space-y-5">
          <div>
            <label className="block text-sm font-medium text-slate-800 mb-2">Preferred Language</label>
            <div className="grid grid-cols-2 gap-3">
              {[
                { value: 'te', title: 'తెలుగు (Telugu-first)', desc: 'Simple Telugu + English exam terms' },
                { value: 'en', title: 'English', desc: 'Concise English + optional Telugu hints' },
              ].map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setPreferredLanguage(opt.value as 'te' | 'en')}
                  className={`rounded-xl border p-3.5 text-left transition ${
                    preferredLanguage === opt.value
                      ? 'border-indigo-600 bg-indigo-50 text-indigo-900'
                      : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div className="font-semibold text-sm lang-te">{opt.title}</div>
                  <div className="text-xs text-slate-600 mt-0.5">{opt.desc}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-800 mb-1.5">Education Level</label>
              <select
                value={educationLevel}
                onChange={(e) => setEducationLevel(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm bg-white"
              >
                <option>First-Year B.Tech / Polytechnic</option>
                <option>Diploma Engineering (Semester 1–2)</option>
                <option>B.Sc / Degree College (First Year)</option>
                <option>Intermediate (MPC / BiPC)</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-800 mb-1.5">Primary Subject</label>
              <select
                value={preferredSubject}
                onChange={(e) => setPreferredSubject(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm bg-white"
              >
                <option>Engineering Physics</option>
                <option>Engineering Mathematics I</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-800 mb-2">Learning Preference</label>
            <div className="grid grid-cols-3 gap-2.5">
              {(['text', 'audio', 'both'] as const).map((pref) => (
                <button
                  key={pref}
                  type="button"
                  onClick={() => setLearningPreference(pref)}
                  className={`rounded-xl border px-3 py-2.5 text-sm font-medium capitalize ${
                    learningPreference === pref
                      ? 'border-teal-600 bg-teal-50 text-teal-800'
                      : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {pref === 'both' ? 'Text + Audio' : pref}
                </button>
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            {saving ? 'Saving preferences...' : 'Start Learning with PaathaSetu'}
          </button>
        </form>
      </Card>
    </div>
  );
};
