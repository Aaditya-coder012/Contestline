import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);

const CALENDAR_SCOPE = 'https://www.googleapis.com/auth/calendar.events';

// Access token is kept strictly in memory (never localStorage or sessionStorage).
const CALENDAR_TOKEN_TTL_MS = 50 * 60 * 1000;
let cachedCalendarToken = null;
let cachedCalendarTokenExpiresAt = 0;

function buildProvider({ includeCalendarScope = false, prompt = 'select_account', loginHint = null } = {}) {
  const provider = new GoogleAuthProvider();
  if (includeCalendarScope) provider.addScope(CALENDAR_SCOPE);
  const params = { prompt };
  if (includeCalendarScope) params.include_granted_scopes = 'true';
  if (loginHint) params.login_hint = loginHint;
  provider.setCustomParameters(params);
  return provider;
}

export async function signInWithGoogle() {
  const provider = buildProvider({ includeCalendarScope: false, prompt: 'select_account' });
  const result = await signInWithPopup(auth, provider);
  const idToken = await result.user.getIdToken();
  return { user: result.user, idToken };
}

export async function connectGoogleCalendar() {
  const email = auth.currentUser?.email || null;
  const provider = buildProvider({
    includeCalendarScope: true,
    prompt: email ? 'consent' : 'select_account consent',
    loginHint: email,
  });
  const result = await signInWithPopup(auth, provider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  const accessToken = credential?.accessToken || result?._tokenResponse?.oauthAccessToken || null;
  if (!accessToken) {
    throw new Error('Could not obtain Google Calendar permission. Please try again.');
  }
  cachedCalendarToken = accessToken;
  cachedCalendarTokenExpiresAt = Date.now() + CALENDAR_TOKEN_TTL_MS;
  return { user: result.user, accessToken: cachedCalendarToken };
}

export async function getIdToken() {
  if (!auth.currentUser) return null;
  return auth.currentUser.getIdToken();
}

export function getCalendarAccessToken() {
  if (!cachedCalendarToken) return null;
  if (cachedCalendarTokenExpiresAt && Date.now() >= cachedCalendarTokenExpiresAt) {
    cachedCalendarToken = null;
    cachedCalendarTokenExpiresAt = 0;
    return null;
  }
  return cachedCalendarToken;
}

export function clearCalendarAccessToken() {
  cachedCalendarToken = null;
  cachedCalendarTokenExpiresAt = 0;
}

export async function signOutFirebase() {
  clearCalendarAccessToken();
  await signOut(auth);
}

export function subscribeAuthState(callback) {
  return onAuthStateChanged(auth, (fbUser) => {
    if (!fbUser) clearCalendarAccessToken();
    callback(fbUser);
  });
}
