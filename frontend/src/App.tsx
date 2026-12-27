import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { AccessibilityProvider } from './context/AccessibilityContext';
import { OfflineProvider } from './context/OfflineContext';
import { AppLayout } from './layouts/AppLayout';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { LearnModePage } from './pages/LearnModePage';
import { ExamReadyPage } from './pages/ExamReadyPage';
import { DownloadsPage } from './pages/DownloadsPage';
import { ChatHistoryPage } from './pages/ChatHistoryPage';
import { SettingsPage } from './pages/SettingsPage';

export const App: React.FC = () => {
  return (
    <AccessibilityProvider>
      <AuthProvider>
        <OfflineProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/signup" element={<LoginPage initialMode="register" />} />
              <Route path="/" element={<AppLayout />}>
                <Route index element={<DashboardPage />} />
                <Route path="dashboard" element={<DashboardPage />} />
                <Route path="tutor" element={<DashboardPage />} />
                <Route path="learn" element={<LearnModePage />} />
                <Route path="exam" element={<ExamReadyPage />} />
                <Route path="downloads" element={<DownloadsPage />} />
                <Route path="history" element={<ChatHistoryPage />} />
                <Route path="settings" element={<SettingsPage />} />
              </Route>
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </OfflineProvider>
      </AuthProvider>
    </AccessibilityProvider>
  );
};

export default App;
