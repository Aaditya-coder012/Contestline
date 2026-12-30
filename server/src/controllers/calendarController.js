const env = require('../config/env');
const logger = require('../config/logger');
const { CALENDAR_SCOPES } = require('../config/google');
const contestService = require('../services/contest/contestService');
const authService = require('../services/auth/authService');
const calendarService = require('../services/calendar/calendarService');
const calendarSync = require('../services/calendar/calendarSyncService');
const userService = require('../services/user/userService');
const { randomToken, safeEqual } = require('../utils/crypto');
const { sendSuccess } = require('../utils/apiResponse');
const { AppError, notFound } = require('../utils/errors');

const settingsRedirect = (res, result) => res.redirect(`${env.CLIENT_URL}/settings?calendar=${encodeURIComponent(result)}`);

exports.connect = async (req, res, next) => {
  try {
    const state = randomToken(24);
    req.session.calendarOauthState = state;
    const url = calendarService.buildConnectUrl({ state, loginHint: req.user.email });
    await authService.saveSession(req);
    res.redirect(url);
  } catch (err) { next(err); }
};

async function verifyCalendarAccessTokenScope(accessToken) {
  const defaultExpiry = new Date(Date.now() + 55 * 60 * 1000);
  try {
    const res = await fetch(`https://www.googleapis.com/oauth2/v3/tokeninfo?access_token=${encodeURIComponent(accessToken)}`, {
      signal: AbortSignal.timeout(4000),
    });
    if (res.status === 400 || res.status === 401 || res.status === 403) {
      return { ok: false, expiresAt: null, reason: 'invalid_token' };
    }
    if (!res.ok) return { ok: true, expiresAt: defaultExpiry, reason: null }; // do not block on transient Google 5xx outage
    const info = await res.json();
    const scopes = String(info?.scope || '').split(/\s+/);
    const ok = scopes.some((s) => s === 'https://www.googleapis.com/auth/calendar.events' || s === 'https://www.googleapis.com/auth/calendar');
    const expiresInSec = Number(info?.expires_in);
    const expiresAt = Number.isFinite(expiresInSec) && expiresInSec > 0
      ? new Date(Date.now() + Math.max(60, expiresInSec - 60) * 1000)
      : defaultExpiry;
    return { ok, expiresAt, reason: ok ? null : 'missing_scope' };
  } catch {
    return { ok: true, expiresAt: defaultExpiry, reason: null };
  }
}

exports.markConnected = async (req, res, next) => {
  try {
    if (!req.googleAccessToken) {
      throw new AppError(400, 'CALENDAR_TOKEN_MISSING', 'Google Calendar permission is required.');
    }
    const { ok: hasScope, expiresAt, reason } = await verifyCalendarAccessTokenScope(req.googleAccessToken);
    if (!hasScope) {
      if (reason === 'invalid_token') {
        throw new AppError(403, 'CALENDAR_SCOPE_MISSING', 'Google rejected the Calendar access token. Please allow calendar access and try connecting again.');
      }
      throw new AppError(403, 'CALENDAR_SCOPE_MISSING', 'Google Calendar permission was not granted. Please allow calendar access on the Google consent screen.');
    }
    const updated = await userService.saveCalendarConnection(req.user._id, {
      accessToken: req.googleAccessToken,
      accessTokenExpiresAt: expiresAt,
      scopes: CALENDAR_SCOPES,
    });
    return sendSuccess(res, { user: userService.toPublicUser(updated) });
  } catch (err) { next(err); }
};

exports.disconnect = async (req, res, next) => {
  try {
    const updated = await userService.disconnectCalendar(req.user._id);
    return sendSuccess(res, { user: userService.toPublicUser(updated) });
  } catch (err) { next(err); }
};

exports.callback = async (req, res) => {
  try {
    if (!req.user) return res.redirect(`${env.CLIENT_URL}/?auth=required`);
    if (req.query.error) return settingsRedirect(res, 'denied');
    const { code, state } = req.query;
    const expected = req.session.calendarOauthState;
    delete req.session.calendarOauthState;
    if (typeof code !== 'string' || typeof state !== 'string' || !expected || !safeEqual(state, expected)) return settingsRedirect(res, 'invalid_state');

    const tokens = await calendarService.exchangeCode(code);
    if (!calendarService.hasCalendarScope(tokens)) return settingsRedirect(res, 'scope_missing');
    const withToken = await userService.getByIdWithCalendarToken(req.user._id);
    if (!tokens.refresh_token && !withToken?.calendar?.encryptedRefreshToken) return settingsRedirect(res, 'no_refresh_token');

    await userService.saveCalendarConnection(req.user._id, { refreshToken: tokens.refresh_token, scopes: String(tokens.scope).split(/\s+/) });
    return settingsRedirect(res, 'connected');
  } catch (err) {
    logger.warn('Calendar authorization failed', { code: err.code, message: err.message });
    return settingsRedirect(res, 'error');
  }
};

exports.sync = async (req, res, next) => {
  try {
    const contest = await contestService.findContestRawById(req.validated.params.contestId);
    if (!contest) throw notFound('Contest not found');
    if (contest.endTime <= new Date()) throw new AppError(409, 'CONTEST_ENDED', 'This contest has already ended.');
    const user = await userService.getByIdWithCalendarToken(req.user._id);
    const { action, mapping } = await calendarSync.syncContestForUser({
      user,
      contest,
      accessToken: req.googleAccessToken,
    });
    return sendSuccess(res, {
      action,
      sync: { status: mapping.status, syncedAt: mapping.syncedAt, googleEventId: mapping.googleEventId, reminderMinutes: 60 },
    }, { status: action === 'created' ? 201 : 200 });
  } catch (err) { next(err); }
};

exports.autoSync = async (req, res, next) => {
  try {
    const user = await userService.getByIdWithCalendarToken(req.user._id);
    if (!user.autoSync) {
      return sendSuccess(res, { attempted: 0, created: 0, updated: 0, restored: 0, unchanged: 0, failed: 0, lastError: null, errorCode: null });
    }
    if (!req.googleAccessToken && !user.calendar?.connected) {
      throw new AppError(403, 'CALENDAR_NOT_CONNECTED', 'Connect Google Calendar first.');
    }
    const contests = await contestService.findRawContestsForPlatforms(user.followedPlatforms, new Date(), 20);
    const stats = { attempted: contests.length, created: 0, updated: 0, restored: 0, unchanged: 0, failed: 0, lastError: null, errorCode: null };
    const queue = [...contests];
    let fatalError = null;
    const workers = Array.from({ length: Math.min(3, queue.length) }, async () => {
      while (queue.length && !fatalError) {
        const contest = queue.shift();
        try {
          const { action } = await calendarSync.syncContestForUser({
            user,
            contest,
            accessToken: req.googleAccessToken,
          });
          if (action === 'created') stats.created++;
          else if (action === 'updated') stats.updated++;
          else if (action === 'restored') stats.restored++;
          else stats.unchanged++;
        } catch (err) {
          if (err.code === 'CALENDAR_NOT_CONNECTED' || err.code === 'CALENDAR_REAUTH_REQUIRED') {
            fatalError = fatalError || err;
            return;
          }
          stats.failed++;
          if (!stats.lastError) {
            stats.lastError = String(err.message || 'Could not sync one or more contests.').slice(0, 200);
            stats.errorCode = err.code || 'CALENDAR_SYNC_FAILED';
          }
        }
      }
    });
    await Promise.all(workers);
    if (fatalError) throw fatalError;
    return sendSuccess(res, stats);
  } catch (err) { next(err); }
};

exports.removeEvent = async (req, res, next) => {
  try {
    const user = await userService.getByIdWithCalendarToken(req.user._id);
    const { removed } = await calendarSync.removeContestFromCalendar({
      user,
      contestId: req.validated.params.contestId,
      accessToken: req.googleAccessToken,
    });
    return sendSuccess(res, { removed });
  } catch (err) { next(err); }
};
