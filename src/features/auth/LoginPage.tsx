import React, { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { APP_CONFIG } from '@/config/env';
import { useAuth } from './AuthContext';
import { isSessionExpired } from '@/services/authService';

export const LoginPage: React.FC = () => {
  const { login, register, session, authError, clearAuthError } = useAuth();
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [loginForm, setLoginForm] = useState({ username: '', password: '' });
  const [registerForm, setRegisterForm] = useState({
    username: '',
    password: '',
    confirmPassword: ''
  });
  const [submitError, setSubmitError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (session && !isSessionExpired(session)) {
    return <Navigate to="/" replace />;
  }

  const switchAuthMode = (nextMode: 'login' | 'register') => {
    if (nextMode === authMode) return;
    setAuthMode(nextMode);
    setLoginForm({ username: '', password: '' });
    setRegisterForm({ username: '', password: '', confirmPassword: '' });
    setSubmitError('');
    clearAuthError();
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitError('');
    clearAuthError();

    const username = authMode === 'register' ? registerForm.username : loginForm.username;
    const password = authMode === 'register' ? registerForm.password : loginForm.password;
    const confirmPassword = registerForm.confirmPassword;

    if (!username.trim() || !password.trim()) {
      setSubmitError('Username and password are required.');
      return;
    }

    if (authMode === 'register') {
      if (password.length < 6) {
        setSubmitError('Password must be at least 6 characters for account creation.');
        return;
      }
      if (password !== confirmPassword) {
        setSubmitError('Password and confirm password do not match.');
        return;
      }
    }

    setIsSubmitting(true);
    try {
      if (authMode === 'register') {
        await register({ username: username.trim(), password });
      } else {
        await login({ username: username.trim(), password });
      }
    } catch (error) {
      setSubmitError(
        error instanceof Error
          ? error.message
          : authMode === 'register'
            ? 'Account creation failed.'
            : 'Login failed.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="screen-center page-surface">
      <section className="login-card">
        <div className="logo-row">
          <img
            src="https://godivinity.org/wp-content/uploads/2018/05/GOD-LOGO-1024x617.jpg"
            alt="Global Organization of Divinity"
          />
          <div>
            <h1>{APP_CONFIG.appName}</h1>
            <p>Atlanta Namadwaar Internal Nama Logging</p>
          </div>
        </div>

        <div className="mode-toggle" role="radiogroup" aria-label="Authentication mode">
          <button
            type="button"
            className={authMode === 'login' ? 'mode-active' : ''}
            onClick={() => switchAuthMode('login')}
          >
            Sign In
          </button>
          <button
            type="button"
            className={authMode === 'register' ? 'mode-active' : ''}
            onClick={() => switchAuthMode('register')}
          >
            Create Account
          </button>
        </div>

        <form key={authMode} onSubmit={handleSubmit} className="form-grid" autoComplete="off">
          <label>
            Username
            <input
              type="text"
              value={authMode === 'register' ? registerForm.username : loginForm.username}
              onChange={(event) => {
                const value = event.target.value;
                if (authMode === 'register') {
                  setRegisterForm((current) => ({ ...current, username: value }));
                  return;
                }
                setLoginForm((current) => ({ ...current, username: value }));
              }}
              autoComplete={authMode === 'register' ? 'off' : 'username'}
              placeholder="Enter your username"
            />
          </label>

          <label>
            Password
            <input
              type="password"
              value={authMode === 'register' ? registerForm.password : loginForm.password}
              onChange={(event) => {
                const value = event.target.value;
                if (authMode === 'register') {
                  setRegisterForm((current) => ({ ...current, password: value }));
                  return;
                }
                setLoginForm((current) => ({ ...current, password: value }));
              }}
              autoComplete={authMode === 'register' ? 'new-password' : 'current-password'}
              placeholder={authMode === 'register' ? 'Create a password' : 'Enter your password'}
            />
          </label>

          {authMode === 'register' && (
            <label>
              Confirm Password
              <input
                type="password"
                value={registerForm.confirmPassword}
                onChange={(event) =>
                  setRegisterForm((current) => ({ ...current, confirmPassword: event.target.value }))
                }
                autoComplete="new-password"
                placeholder="Re-enter password"
              />
            </label>
          )}

          {(submitError || authError) && (
            <div className="error-banner" role="alert">
              {submitError || authError}
            </div>
          )}

          <button type="submit" disabled={isSubmitting}>
            {isSubmitting
              ? authMode === 'register'
                ? 'Creating account...'
                : 'Signing in...'
              : authMode === 'register'
                ? 'Create Account'
                : 'Sign In'}
          </button>
        </form>

        <p className="muted-note">
          This app uses a time-limited token session. If your session expires, you will be asked to log in again.
        </p>
      </section>
    </div>
  );
};
