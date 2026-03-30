import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '@/features/auth/AuthContext';
import { LoginPage } from '@/features/auth/LoginPage';
import { ProtectedRoute } from '@/features/auth/ProtectedRoute';
import { NamaLogPage } from '@/features/nama-log/NamaLogPage';

const normalizeBasePath = (value: string): string => {
  const trimmed = value.trim();
  if (!trimmed || trimmed === '/') return '/';
  const withoutEdges = trimmed.replace(/^\/+|\/+$/g, '');
  return withoutEdges ? `/${withoutEdges}` : '/';
};

const resolveRouterBasename = (): string => {
  const configured = normalizeBasePath(import.meta.env.BASE_URL || '/');
  if (configured === '/' || typeof window === 'undefined') {
    return configured;
  }

  const pathname = window.location.pathname || '/';
  if (pathname === configured || pathname.startsWith(`${configured}/`)) {
    return configured;
  }

  return '/';
};

const App: React.FC = () => {
  return (
    <AuthProvider>
      <BrowserRouter basename={resolveRouterBasename()}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route element={<ProtectedRoute />}>
            <Route path="/" element={<Navigate to="/log/audio" replace />} />
            <Route path="/log/audio" element={<NamaLogPage mode="audio" />} />
            <Route path="/log/manual" element={<NamaLogPage mode="manual" />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
};

export default App;
