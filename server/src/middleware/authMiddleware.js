const userService = require('../services/user/userService');
const { verifyFirebaseIdToken } = require('../services/auth/firebaseTokenVerifier');
const logger = require('../config/logger');
const { unauthorized } = require('../utils/errors');

// Attaches req.user when a valid Firebase Bearer token or session exists. Never fails the request by itself.
async function attachUser(req, res, next) {
  try {
    req.googleAccessToken =
      req.get('x-google-access-token') ||
      (typeof req.body?.googleAccessToken === 'string' && req.body.googleAccessToken) ||
      (typeof req.body?.accessToken === 'string' && req.body.accessToken) ||
      null;
    const authHeader = req.get('authorization') || '';
    if (authHeader.startsWith('Bearer ')) {
      const token = authHeader.slice(7).trim();
      if (token) {
        try {
          const profile = await verifyFirebaseIdToken(token);
          if (profile) {
            req.user = await userService.findOrCreateFirebaseUser(profile);
            return next();
          }
        } catch (err) {
          logger.warn('Bearer token verification failed', { message: err.message });
          return next();
        }
      }
    }
    const id = req.session?.userId;
    if (!id) return next();
    const user = await userService.findByIdOrNull(id);
    if (user) req.user = user;
    else delete req.session.userId; // stale session (user deleted)
    next();
  } catch (err) { next(err); }
}

const requireAuth = (req, res, next) => (req.user ? next() : next(unauthorized()));

module.exports = { attachUser, requireAuth };
