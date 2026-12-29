import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { api, setAuthToken } from '../lib/api';
import type { PublicUser } from '../types';

interface AuthModalProps {
  open: boolean;
  initialMode: 'login' | 'register' | 'reset';
  onClose: () => void;
  onAuthenticated: (user: PublicUser) => void;
}

export function AuthModal({ open, initialMode, onClose, onAuthenticated }: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'register' | 'reset'>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [issuedCode, setIssuedCode] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (open) {
      setMode(initialMode);
      setError(null);
      setMessage(null);
      setIssuedCode(null);
    }
  }, [open, initialMode]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setLoading(true);
    try {
      if (mode === 'login') {
        const res = await api.login({ email, password });
        setAuthToken(res.token);
        onAuthenticated(res.user);
        onClose();
      } else if (mode === 'register') {
        const res = await api.register({ email, password, username, displayName });
        setAuthToken(res.token);
        onAuthenticated(res.user);
        onClose();
      } else {
        if (!issuedCode) {
          const res = await api.requestPasswordReset(email);
          setIssuedCode(res.resetCode);
          setResetCode(res.resetCode);
          setMessage('Reset code generated. Enter your new password below.');
        } else {
          await api.confirmPasswordReset({ email, code: resetCode, newPassword });
          setIssuedCode(null);
          setResetCode('');
          setNewPassword('');
          setMode('login');
          setMessage('Password updated. You can now sign in with your new password.');
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md bg-white rounded-2xl border border-[#E6E4DB] p-6 sm:p-8 shadow-xl animate-fade-in">
        <div className="flex items-start justify-between gap-4 mb-6">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-7 h-7 rounded-lg bg-[#202124] text-[#C7F36B] font-display font-bold text-xs flex items-center justify-center">
                M
              </span>
              <p className="font-display text-2xl font-bold tracking-tight text-[#202124]">
                MINDRA
              </p>
            </div>
            <p className="mt-1 text-xs font-medium text-[#7057F5]">
              Where curious minds connect.
            </p>
            <h2 id="auth-modal-title" className="mt-1 text-sm text-[#5C5F66]">
              {mode === 'login' && 'Sign in to curate collections and share ideas.'}
              {mode === 'register' && 'Create an account to start sharing, saving, and connecting.'}
              {mode === 'reset' && 'Reset your password using a verification code.'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 -mr-2 -mt-2 text-[#5C5F66] hover:text-[#202124] rounded-lg hover:bg-[#F2F1EB]"
            aria-label="Close authentication modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Mode selector */}
        <div className="flex items-center gap-1 p-1 bg-[#F2F1EB] rounded-lg mb-6">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError(null);
              setMessage(null);
            }}
            className={`flex-1 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              mode === 'login' ? 'bg-white text-[#202124] shadow-sm' : 'text-[#5C5F66] hover:text-[#202124]'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError(null);
              setMessage(null);
            }}
            className={`flex-1 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              mode === 'register' ? 'bg-white text-[#202124] shadow-sm' : 'text-[#5C5F66] hover:text-[#202124]'
            }`}
          >
            Create Account
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('reset');
              setError(null);
              setMessage(null);
              setIssuedCode(null);
            }}
            className={`flex-1 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              mode === 'reset' ? 'bg-white text-[#202124] shadow-sm' : 'text-[#5C5F66] hover:text-[#202124]'
            }`}
          >
            Reset
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="px-3.5 py-2.5 text-sm text-[#8F1D1D] bg-[#FBF2F2] border border-[#ECCACA] rounded-lg">
              {error}
            </div>
          )}
          {message && (
            <div className="px-3.5 py-2.5 text-sm text-[#7057F5] bg-[#EEF5F2] border border-[#C7DDD4] rounded-lg">
              {message}
            </div>
          )}

          <div>
            <label htmlFor="auth-email" className="block text-xs font-medium text-[#202124] mb-1.5">
              Email address
            </label>
            <input
              id="auth-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E6E4DB] rounded-lg focus:outline-none focus:border-[#7057F5]"
            />
          </div>

          {mode === 'register' && (
            <>
              <div>
                <label htmlFor="auth-display" className="block text-xs font-medium text-[#202124] mb-1.5">
                  Display name
                </label>
                <input
                  id="auth-display"
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Nora Lind"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E6E4DB] rounded-lg focus:outline-none focus:border-[#7057F5]"
                />
              </div>
              <div>
                <label htmlFor="auth-username" className="block text-xs font-medium text-[#202124] mb-1.5">
                  Username
                </label>
                <input
                  id="auth-username"
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="nora.lind"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E6E4DB] rounded-lg focus:outline-none focus:border-[#7057F5]"
                />
              </div>
            </>
          )}

          {(mode === 'login' || mode === 'register') && (
            <div>
              <label htmlFor="auth-password" className="block text-xs font-medium text-[#202124] mb-1.5">
                Password
              </label>
              <input
                id="auth-password"
                type="password"
                required
                minLength={6}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E6E4DB] rounded-lg focus:outline-none focus:border-[#7057F5]"
              />
            </div>
          )}

          {mode === 'reset' && issuedCode && (
            <>
              <div className="px-3.5 py-2.5 bg-[#F2F1EB] border border-[#E6E4DB] rounded-lg text-xs text-[#5C5F66]">
                Preview verification code:{' '}
                <span className="font-semibold text-[#202124] tracking-wider tabular-nums">
                  {issuedCode}
                </span>
              </div>
              <div>
                <label htmlFor="auth-code" className="block text-xs font-medium text-[#202124] mb-1.5">
                  Verification code
                </label>
                <input
                  id="auth-code"
                  type="text"
                  required
                  value={resetCode}
                  onChange={(e) => setResetCode(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E6E4DB] rounded-lg focus:outline-none focus:border-[#7057F5] tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="auth-new-pass" className="block text-xs font-medium text-[#202124] mb-1.5">
                  New password
                </label>
                <input
                  id="auth-new-pass"
                  type="password"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E6E4DB] rounded-lg focus:outline-none focus:border-[#7057F5]"
                />
              </div>
            </>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 px-4 text-sm font-medium text-white bg-[#7057F5] hover:bg-[#5A40E6] disabled:opacity-60 rounded-lg transition-colors"
          >
            {loading
              ? 'Please wait...'
              : mode === 'login'
                ? 'Sign In'
                : mode === 'register'
                  ? 'Create Account'
                  : issuedCode
                    ? 'Update Password'
                    : 'Send Reset Code'}
          </button>
        </form>
      </div>
    </div>
  );
}
