const env = require('../config/env');

function extractOrigin(value) {
  if (!value || typeof value !== 'string') return null;
  try {
    return new URL(value).origin;
  } catch {
    return null;
  }
}

function getAllowedOrigins(req) {
  const allowed = new Set([env.CLIENT_ORIGIN]);
  const appOrigin = extractOrigin(process.env.APP_URL);
  if (appOrigin) allowed.add(appOrigin);

  const ngHosts = String(process.env.NG_ALLOWED_HOSTS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  for (const h of ngHosts) {
    allowed.add(`https://${h}`);
    allowed.add(`http://${h}`);
  }

  for (const h of [req.get('host'), req.get('x-forwarded-host')]) {
    if (!h) continue;
    for (const part of String(h).split(',')) {
      const host = part.trim();
      if (!host) continue;
      allowed.add(`https://${host}`);
      allowed.add(`http://${host}`);
    }
  }

  return allowed;
}

function isAllowedOrigin(req, origin) {
  if (!origin) return true;
  if (getAllowedOrigins(req).has(origin)) return true;

  // In AI Studio, the shared preview URL (ais-pre-...) shares the same app hash as APP_URL (ais-dev-...).
  const appOrigin = extractOrigin(process.env.APP_URL);
  const reqOrigin = extractOrigin(origin);
  if (appOrigin && reqOrigin) {
    try {
      const appHost = new URL(appOrigin).hostname;
      const reqHost = new URL(reqOrigin).hostname;
      const appMatch = appHost.match(/^ais-(?:dev|pre)-(.+)$/);
      const reqMatch = reqHost.match(/^ais-(?:dev|pre)-(.+)$/);
      if (appMatch && reqMatch && appMatch[1] === reqMatch[1]) {
        return true;
      }
    } catch { /* ignore */ }
  }

  return false;
}

module.exports = { isAllowedOrigin, getAllowedOrigins };
