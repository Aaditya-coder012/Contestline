const fs = require('fs');
const path = require('path');
const { auth: googleAuth } = require('@googleapis/calendar');
const logger = require('../../config/logger');

const CERTS_URL = 'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';
const oauthClient = new googleAuth.OAuth2();

let cachedProjectId = null;
function getFirebaseProjectId() {
  if (cachedProjectId) return cachedProjectId;
  if (process.env.FIREBASE_PROJECT_ID) {
    cachedProjectId = process.env.FIREBASE_PROJECT_ID;
    return cachedProjectId;
  }
  try {
    const cfgPath = path.resolve(__dirname, '../../../../firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
      if (cfg?.projectId) {
        cachedProjectId = cfg.projectId;
        return cachedProjectId;
      }
    }
  } catch (err) {
    logger.warn('Could not read firebase-applet-config.json', { message: err.message });
  }
  return null;
}

let certCache = { certs: null, expiresAt: 0 };
async function getPublicCerts() {
  const now = Date.now();
  if (certCache.certs && now < certCache.expiresAt) return certCache.certs;
  const res = await fetch(CERTS_URL, { signal: AbortSignal.timeout(5000) });
  if (!res.ok) throw new Error(`Failed to fetch Firebase certs: HTTP ${res.status}`);
  const certs = await res.json();
  const cc = res.headers.get('cache-control') || '';
  const match = cc.match(/max-age=(\d+)/i);
  const ttlMs = match ? Number(match[1]) * 1000 : 3600 * 1000;
  certCache = { certs, expiresAt: now + Math.max(60000, ttlMs) };
  return certs;
}

async function verifyFirebaseIdToken(idToken) {
  if (!idToken || typeof idToken !== 'string') return null;
  const projectId = getFirebaseProjectId();
  if (!projectId) return null;
  const certs = await getPublicCerts();
  const ticket = await oauthClient.verifySignedJwtWithCertsAsync(
    idToken,
    certs,
    projectId,
    [`https://securetoken.google.com/${projectId}`]
  );
  const payload = ticket.getPayload();
  if (!payload?.sub || !payload?.email) throw new Error('Firebase token missing subject or email');
  if (payload.email_verified === false) throw new Error('Google account email is not verified');
  return {
    sub: payload.sub,
    email: String(payload.email).toLowerCase().trim(),
    name: payload.name || String(payload.email).split('@')[0],
    picture: payload.picture || '',
    email_verified: true,
  };
}

module.exports = { verifyFirebaseIdToken, getFirebaseProjectId };
