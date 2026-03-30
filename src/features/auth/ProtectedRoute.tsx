import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from './AuthContext';
import { isSessionExpired } from '@/services/authService';

export const ProtectedRoute: React.FC = () => {
  const { session, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="screen-center">
        <div className="loading-card">
          <p className="label">Loading</p>
          <h2>Checking your session...</h2>
        </div>
      </div>
    );
  }

  if (!session || isSessionExpired(session)) {
    return <Navigate to="/login" replace />;
  }

  return <Outlet />;
};
