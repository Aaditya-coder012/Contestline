import { createContext, useCallback, useEffect, useMemo, useState } from 'react';
import * as authService from '../services/authService.js';
import { markCalendarConnected } from '../services/calendarService.js';
import {
  clearCalendarAccessToken,
  connectGoogleCalendar,
  signInWithGoogle,
  signOutFirebase,
  subscribeAuthState,
} from '../services/firebaseAuth.js';

export const AuthContext = createContext(null);

function friendlyAuthError(err) {
  const code = err?.code || '';
  if (code === 'auth/popup-blocked') return 'Pop-up was blocked by your browser. Please allow pop-ups and try again.';
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return 'Google sign-in was cancelled. If Google showed a testing-mode access block, sign in with the project test account or add your email under Test users in Google Cloud Console.';
  }
  if (code === 'auth/unauthorized-domain') {
    return 'This domain is not authorized for Google Sign-In yet. Open the app via the preview URL and try again.';
  }
  if (code === 'auth/access-denied' || /access_denied|verification/i.test(err?.message || '')) {
    return 'Google blocked access because this OAuth app is in Testing mode. Sign in with an approved test account or add your email to Test users in Google Cloud Console.';
  }
  return err?.message || 'Sign-in did not complete. Please try again.';
}

// Global state is intentionally limited to authentication.
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [status, setStatus] = useState('loading'); // loading | authenticated | anonymous
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authError, setAuthError] = useState(null);

  const refresh = useCallback(async () => {
    try {
      const u = await authService.getCurrentUser();
      setUser(u);
      setStatus('authenticated');
      return u;
    } catch {
      setUser(null);
      setStatus('anonymous');
      return null;
    }
  }, []);

  useEffect(() => {
    let active = true;
    const unsubscribe = subscribeAuthState(async () => {
      if (!active) return;
      await refresh();
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [refresh]);

  const login = useCallback(async () => {
    setIsSigningIn(true);
    setAuthError(null);
    try {
      await signInWithGoogle();
      const u = await authService.getCurrentUser();
      setUser(u);
      setStatus('authenticated');
      return u;
    } catch (err) {
      setAuthError(friendlyAuthError(err));
      return null;
    } finally {
      setIsSigningIn(false);
    }
  }, []);

  const connectCalendar = useCallback(async () => {
    setAuthError(null);
    try {
      const { accessToken } = await connectGoogleCalendar();
      const updated = await markCalendarConnected(accessToken);
      setUser(updated);
      setStatus('authenticated');
      return updated;
    } catch (err) {
      throw new Error(friendlyAuthError(err));
    }
  }, []);

  const logout = useCallback(async () => {
    clearCalendarAccessToken();
    try { await signOutFirebase().catch(() => {}); } catch { /* ignore */ }
    try { await authService.logout(); } finally {
      setUser(null);
      setStatus('anonymous');
      setAuthError(null);
    }
  }, []);

  const value = useMemo(
    () => ({ user, status, isSigningIn, authError, setAuthError, setUser, refresh, login, connectCalendar, logout }),
    [user, status, isSigningIn, authError, refresh, login, connectCalendar, logout]
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
