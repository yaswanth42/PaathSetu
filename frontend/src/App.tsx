import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AccessibilityProvider } from './context/AccessibilityContext';
import { OfflineProvider } from './context/OfflineContext';
import { AppLayout } from './layouts/AppLayout';
import { LoginPage } from './pages/LoginPage';
import { OnboardingPage } from './pages/OnboardingPage';
import { DashboardPage } from './pages/DashboardPage';
import { MyLearningPage } from './pages/MyLearningPage';
import { LearnModePage } from './pages/LearnModePage';
import { ExamReadyPage } from './pages/ExamReadyPage';
import { AiTutorPage } from './pages/AiTutorPage';
import { DownloadsPage } from './pages/DownloadsPage';
import { ProgressPage } from './pages/ProgressPage';
import { TeacherWorkspacePage } from './pages/TeacherWorkspacePage';
import { SettingsPage } from './pages/SettingsPage';

const ProtectedRoute: React.FC<{ children: React.ReactElement }> = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-sm text-slate-500">
        Loading PaathaSetu...
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  return children;
};

export const App: React.FC = () => {
  return (
    <AccessibilityProvider>
      <AuthProvider>
        <OfflineProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route
                path="/onboarding"
                element={
                  <ProtectedRoute>
                    <OnboardingPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/"
                element={
                  <ProtectedRoute>
                    <AppLayout />
                  </ProtectedRoute>
                }
              >
                <Route index element={<Navigate to="/dashboard" replace />} />
                <Route path="dashboard" element={<DashboardPage />} />
                <Route path="my-learning" element={<MyLearningPage />} />
                <Route path="learn" element={<LearnModePage />} />
                <Route path="exam" element={<ExamReadyPage />} />
                <Route path="tutor" element={<AiTutorPage />} />
                <Route path="downloads" element={<DownloadsPage />} />
                <Route path="progress" element={<ProgressPage />} />
                <Route path="teacher" element={<TeacherWorkspacePage />} />
                <Route path="settings" element={<SettingsPage />} />
              </Route>
              <Route path="*" element={<Navigate to="/dashboard" replace />} />
            </Routes>
          </BrowserRouter>
        </OfflineProvider>
      </AuthProvider>
    </AccessibilityProvider>
  );
};

export default App;
