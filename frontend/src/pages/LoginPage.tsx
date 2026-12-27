import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookOpen, GraduationCap, ShieldCheck, WifiOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export const LoginPage: React.FC = () => {
  const { login, register } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('student@paathasetu.demo');
  const [password, setPassword] = useState('DemoStudent@2026');
  const [role, setRole] = useState<'student' | 'teacher'>('student');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user =
        mode === 'login'
          ? await login(email, password)
          : await register({
              name,
              email,
              password,
              role,
              preferred_language: 'te',
              education_level: 'First-Year B.Tech / Polytechnic',
              preferred_subject: 'Engineering Physics',
              learning_preference: 'both',
            });
      if (!user.onboarded) {
        navigate('/onboarding');
      } else if (user.role === 'teacher') {
        navigate('/teacher');
      } else {
        navigate('/dashboard');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const quickDemoLogin = async (type: 'student' | 'teacher') => {
    setError('');
    setSubmitting(true);
    try {
      const demoEmail = type === 'student' ? 'student@paathasetu.demo' : 'teacher@paathasetu.demo';
      const demoPass = type === 'student' ? 'DemoStudent@2026' : 'DemoTeacher@2026';
      await login(demoEmail, demoPass);
      navigate(type === 'teacher' ? '/teacher' : '/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not reach backend server.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="w-full max-w-5xl grid md:grid-cols-2 rounded-3xl overflow-hidden border border-slate-200 bg-white shadow-card">
        {/* Left brand panel */}
        <div className="bg-gradient-to-br from-indigo-700 via-indigo-600 to-teal-600 text-white p-8 lg:p-10 flex flex-col justify-between">
          <div>
            <div className="inline-flex items-center gap-3 mb-8">
              <div className="h-11 w-11 rounded-2xl bg-white/15 backdrop-blur flex items-center justify-center text-xl font-bold">
                పా
              </div>
              <div>
                <h1 className="text-2xl font-bold tracking-tight">PaathaSetu</h1>
                <p className="text-indigo-100 text-sm lang-te">పాఠసేతు · Team DUAL LENS</p>
              </div>
            </div>

            <h2 className="text-2xl lg:text-3xl font-bold leading-snug">
              Understand in Telugu.
              <br />
              Succeed in English Exams.
            </h2>
            <p className="mt-4 text-sm text-indigo-100 leading-relaxed lang-te">
              తెలుగు-మాధ్యమ ఇంజనీరింగ్ మరియు పాలిటెక్నిక్ విద్యార్థుల కోసం ఆఫ్‌లైన్-ఫ్రెండ్లీ AI లెర్నింగ్ సహాయకుడు.
              సాంకేతిక పదాలను కోల్పోకుండా సులభమైన తెలుగులో అర్థం చేసుకోండి.
            </p>

            <div className="mt-8 space-y-3 text-sm text-indigo-50">
              <div className="flex items-center gap-3">
                <BookOpen className="h-4 w-4 text-teal-200 shrink-0" />
                <span>Learn Mode — Simple Telugu explanations &amp; worked examples</span>
              </div>
              <div className="flex items-center gap-3">
                <GraduationCap className="h-4 w-4 text-teal-200 shrink-0" />
                <span>Exam Ready Mode — Exact English terms, formulas &amp; quizzes</span>
              </div>
              <div className="flex items-center gap-3">
                <WifiOff className="h-4 w-4 text-teal-200 shrink-0" />
                <span>Offline PWA — Download lesson packs for low-connectivity study</span>
              </div>
              <div className="flex items-center gap-3">
                <ShieldCheck className="h-4 w-4 text-teal-200 shrink-0" />
                <span>Source-Grounded RAG Tutor &amp; Teacher Approval Workspace</span>
              </div>
            </div>
          </div>

          <p className="mt-8 text-xs text-indigo-200/90">
            Pilot Prototype · Runs locally in DEMO mode with zero paid API keys required.
          </p>
        </div>

        {/* Right form panel */}
        <div className="p-8 lg:p-10 flex flex-col justify-center">
          <div className="flex gap-2 p-1 rounded-xl bg-slate-100 mb-6 w-fit">
            <button
              type="button"
              onClick={() => setMode('login')}
              className={`px-4 py-1.5 rounded-lg text-sm font-medium ${mode === 'login' ? 'bg-white shadow-sm text-slate-900' : 'text-slate-600'}`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => setMode('register')}
              className={`px-4 py-1.5 rounded-lg text-sm font-medium ${mode === 'register' ? 'bg-white shadow-sm text-slate-900' : 'text-slate-600'}`}
            >
              Create Account
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                  placeholder="Enter your name"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                placeholder="student@paathasetu.demo"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Password</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              />
            </div>

            {mode === 'register' && (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Account Role</label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as 'student' | 'teacher')}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm bg-white"
                >
                  <option value="student">Student</option>
                  <option value="teacher">Teacher / Faculty</option>
                </select>
              </div>
            )}

            {error && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="ps-btn-primary w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 transition"
            >
              {submitting ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Register & Start Learning'}
            </button>
          </form>

          <div className="mt-6 pt-6 border-t border-slate-100">
            <p className="text-xs font-medium text-slate-500 mb-3">Quick Demonstration Accounts (seeded prototype data)</p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={submitting}
                onClick={() => quickDemoLogin('student')}
                className="rounded-xl border border-indigo-200 bg-indigo-50/70 px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
              >
                Demo Student
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => quickDemoLogin('teacher')}
                className="rounded-xl border border-teal-200 bg-teal-50/70 px-3 py-2 text-xs font-semibold text-teal-700 hover:bg-teal-100"
              >
                Demo Teacher
              </button>
            </div>
            <div className="mt-3 text-[11px] text-slate-500 space-y-0.5">
              <div>Student: <code>student@paathasetu.demo</code> / <code>DemoStudent@2026</code></div>
              <div>Teacher: <code>teacher@paathasetu.demo</code> / <code>DemoTeacher@2026</code></div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
