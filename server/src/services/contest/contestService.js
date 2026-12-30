const env = require('../../config/env');
const { isDatabaseConnected } = require('../../config/database');
const memoryStore = require('../fallback/memoryStore');
const Contest = require('../../models/Contest');
const CalendarEvent = require('../../models/CalendarEvent');
const JobState = require('../../models/JobState');
const { STORED_STATUS, deriveStatus } = require('../../constants/contestStatus');
const { PLATFORM_IDS, getPlatform } = require('../../constants/platforms');
const { notFound } = require('../../utils/errors');
const { JOB_NAME } = require('./contestRefreshService');

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function resolvePlatforms(param, user) {
  const value = param || (user ? 'followed' : 'all');
  if (value === 'all') return null;
  if (value === 'followed') return user?.followedPlatforms?.length ? user.followedPlatforms : user ? [] : null;
  return value.split(',').filter((p) => PLATFORM_IDS.includes(p));
}

function buildFilter({ platforms, status, from, to, q }, now) {
  const filter = {};
  if (platforms) filter.platform = { $in: platforms };
  switch (status) {
    case 'upcoming': Object.assign(filter, { status: STORED_STATUS.SCHEDULED, startTime: { $gt: now } }); break;
    case 'live': Object.assign(filter, { status: STORED_STATUS.SCHEDULED, startTime: { $lte: now }, endTime: { $gt: now } }); break;
    case 'completed': Object.assign(filter, { status: STORED_STATUS.SCHEDULED, endTime: { $lte: now } }); break;
    case 'cancelled': filter.status = STORED_STATUS.CANCELLED; break;
    case 'active': Object.assign(filter, { status: STORED_STATUS.SCHEDULED, endTime: { $gt: now } }); break;
    default: break; // 'all'
  }
  if (from || to) {
    // A date filter narrows startTime; combine with any existing startTime condition.
    const range = { ...(filter.startTime || {}) };
    if (from) range.$gte = new Date(from);
    if (to) range.$lt = new Date(to);
    filter.startTime = range;
  }
  if (q) filter.title = { $regex: escapeRegex(q), $options: 'i' };
  return filter;
}

function serializeContest(c, now = new Date(), sync = null) {
  const platform = getPlatform(c.platform);
  return {
    id: String(c._id),
    externalId: c.externalId,
    platform: c.platform,
    platformName: platform?.name || c.platform,
    title: c.title,
    url: c.url,
    startTime: c.startTime.toISOString(),
    endTime: c.endTime.toISOString(),
    duration: c.duration,
    status: deriveStatus(c, now),
    stale: Boolean(c.stale),
    lastUpdated: c.lastUpdated?.toISOString() ?? null,
    syncState: sync ? { status: sync.status, syncedAt: sync.syncedAt?.toISOString() ?? null } : null,
  };
}

async function getSourceHealth(now = new Date()) {
  if (!isDatabaseConnected()) return memoryStore.getSourceHealth(now);
  const s = await JobState.findById(JOB_NAME).lean();
  const lastSuccessAt = s?.lastSuccessAt ?? null;
  const ageMin = lastSuccessAt ? (now - lastSuccessAt) / 60000 : Infinity;
  return {
    lastSuccessAt: lastSuccessAt?.toISOString() ?? null,
    lastAttemptAt: s?.lastAttemptAt?.toISOString() ?? null,
    lastError: s?.lastError ?? null,
    stale: ageMin > env.STALE_AFTER_MINUTES,
  };
}

async function syncStatesFor(userId, contestIds) {
  if (!userId || !contestIds.length) return new Map();
  if (!isDatabaseConnected()) return memoryStore.getCalendarMappingsForContests(userId, contestIds);
  const rows = await CalendarEvent.find({ userId, contestId: { $in: contestIds } }).select('contestId status syncedAt').lean();
  return new Map(rows.map((r) => [String(r.contestId), r]));
}

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const MONTH_MS = 30 * 24 * 60 * 60 * 1000;

const DIFFICULTY_TIERS = ['Beginner', 'Intermediate', 'Advanced', 'Open'];

function inferContestDifficulty(title = '') {
  const t = String(title).toLowerCase();
  if (/(div\.?\s*1\b|grand|agc\b|heuristic|ahc\b|global round|finals?\b|world\b|cup\b)/i.test(t)) return 'Advanced';
  if (/(div\.?\s*[34]\b|beginner|\babc\d|starters|newbie|warmup)/i.test(t)) return 'Beginner';
  if (/(div\.?\s*2\b|educational|weekly contest|biweekly|regular|\barc\d|lunchtime|cook-?off|rated)/i.test(t)) return 'Intermediate';
  return 'Open';
}

function shortDate(ms) {
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(ms));
}

function emptyForecast(now = new Date()) {
  const startMs = now.getTime();
  const weekly = Array.from({ length: 4 }, (_, i) => {
    const wStart = startMs + i * WEEK_MS;
    const wEnd = i === 3 ? startMs + MONTH_MS : wStart + WEEK_MS - 1;
    return {
      label: `Wk ${i + 1}`,
      range: `${shortDate(wStart)} – ${shortDate(wEnd)}`,
      codeforces: 0,
      leetcode: 0,
      codechef: 0,
      atcoder: 0,
      total: 0,
    };
  });
  return {
    totalInMonth: 0,
    weekly,
    difficulty: DIFFICULTY_TIERS.map((tier) => ({ tier, count: 0 })),
  };
}

function emptySummary(now = new Date()) {
  return { upcoming: 0, live: 0, active: 0, syncedUpcoming: 0, thisWeek: 0, nextContest: null, forecast: emptyForecast(now) };
}

function summarizeActiveRows(rows, syncMap, now) {
  const nowMs = now.getTime();
  const weekEndMs = nowMs + WEEK_MS;
  const monthEndMs = nowMs + MONTH_MS;
  let upcoming = 0;
  let live = 0;
  let syncedUpcoming = 0;
  let thisWeek = 0;
  let nextContest = null;

  const forecast = emptyForecast(now);
  const diffCounts = { Beginner: 0, Intermediate: 0, Advanced: 0, Open: 0 };

  for (const r of rows) {
    const startMs = r.startTime.getTime();
    const endMs = r.endTime.getTime();
    if (endMs <= nowMs) continue;
    const isLive = startMs <= nowMs;
    if (isLive) live += 1;
    else {
      upcoming += 1;
      if (!nextContest || startMs < new Date(nextContest.startTime).getTime()) {
        const platform = getPlatform(r.platform);
        nextContest = {
          id: String(r._id),
          title: r.title,
          platform: r.platform,
          platformName: platform?.name || r.platform,
          startTime: r.startTime.toISOString(),
          endTime: r.endTime.toISOString(),
        };
      }
    }
    if (startMs <= weekEndMs) thisWeek += 1;
    if (startMs <= monthEndMs) {
      const idx = Math.max(0, Math.min(3, Math.floor((startMs - nowMs) / WEEK_MS)));
      const bucket = forecast.weekly[idx];
      if (bucket && Object.prototype.hasOwnProperty.call(bucket, r.platform)) {
        bucket[r.platform] += 1;
        bucket.total += 1;
      } else if (bucket) {
        bucket.total += 1;
      }
      const tier = inferContestDifficulty(r.title);
      diffCounts[tier] = (diffCounts[tier] || 0) + 1;
      forecast.totalInMonth += 1;
    }
    const sync = syncMap.get(String(r._id));
    if (sync?.status === 'synced') syncedUpcoming += 1;
  }

  forecast.difficulty = DIFFICULTY_TIERS.map((tier) => ({ tier, count: diffCounts[tier] || 0 }));
  return { upcoming, live, active: upcoming + live, syncedUpcoming, thisWeek, nextContest, forecast };
}

async function getContestSummary(user = null, now = new Date()) {
  const platforms = resolvePlatforms('followed', user);
  if (platforms && platforms.length === 0) return emptySummary(now);

  let activeRows;
  if (!isDatabaseConnected()) {
    const { rows } = await memoryStore.listContests(
      { platforms, status: 'active', sort: 'startTime', page: 1, limit: 1000 },
      now
    );
    activeRows = rows;
  } else {
    const filter = buildFilter({ platforms, status: 'active' }, now);
    activeRows = await Contest.find(filter)
      .select('title platform startTime endTime status')
      .sort({ startTime: 1, _id: 1 })
      .lean();
  }

  const syncMap = await syncStatesFor(user?._id, activeRows.map((r) => r._id));
  return summarizeActiveRows(activeRows, syncMap, now);
}

let inflightRefresh = null;
async function ensureContestsFresh(now = new Date()) {
  if (env.isTest || !isDatabaseConnected()) return;
  const { refreshContests } = require('./contestRefreshService');
  const { withLock } = require('../../jobs/lock');
  const state = await JobState.findById(JOB_NAME).select('lastSuccessAt lastAttemptAt').lean().catch(() => null);
  const lastSuccessMs = state?.lastSuccessAt ? new Date(state.lastSuccessAt).getTime() : 0;
  const lastAttemptMs = state?.lastAttemptAt ? new Date(state.lastAttemptAt).getTime() : 0;
  const staleAfterMs = Math.max(5, env.STALE_AFTER_MINUTES) * 60 * 1000;
  const retryCooldownMs = 60 * 1000;

  // Fresh enough, or just attempted recently (avoid hammering upstream APIs on outage).
  if (lastSuccessMs && now.getTime() - lastSuccessMs < staleAfterMs) return;
  if (lastAttemptMs && now.getTime() - lastAttemptMs < retryCooldownMs) return;

  if (!inflightRefresh) {
    inflightRefresh = withLock(JOB_NAME, 2 * 60 * 1000, () => refreshContests({ now }))
      .catch(() => {})
      .finally(() => { inflightRefresh = null; });
  }
  await inflightRefresh;
}

async function listContests(params, user = null, now = new Date()) {
  const { page, limit, sort } = params;
  const platforms = resolvePlatforms(params.platform, user);
  if (platforms && platforms.length === 0) {
    return { items: [], total: 0, page, limit, sourceHealth: await getSourceHealth(now), summary: emptySummary(now) };
  }

  if (!isDatabaseConnected()) {
    const [{ rows, total, sourceHealth }, summary] = await Promise.all([
      memoryStore.listContests(
        { platforms, status: params.status, from: params.from, to: params.to, q: params.q, sort, page, limit },
        now
      ),
      getContestSummary(user, now),
    ]);
    const states = await syncStatesFor(user?._id, rows.map((r) => r._id));
    return { items: rows.map((r) => serializeContest(r, now, states.get(String(r._id)))), total, page, limit, sourceHealth, summary };
  }

  await ensureContestsFresh(now);

  const filter = buildFilter({ platforms, status: params.status, from: params.from, to: params.to, q: params.q }, now);
  const dir = sort === '-startTime' ? -1 : 1;
  const [rows, total, sourceHealth, summary] = await Promise.all([
    Contest.find(filter).sort({ startTime: dir, _id: dir }).skip((page - 1) * limit).limit(limit).lean(),
    Contest.countDocuments(filter),
    getSourceHealth(now),
    getContestSummary(user, now),
  ]);
  const states = await syncStatesFor(user?._id, rows.map((r) => r._id));
  return { items: rows.map((r) => serializeContest(r, now, states.get(String(r._id)))), total, page, limit, sourceHealth, summary };
}

async function findContestRawById(id) {
  if (!isDatabaseConnected()) return memoryStore.getContestById(id);
  return Contest.findById(id).lean();
}

async function findRawContestsForPlatforms(platforms, now = new Date(), limit = 20) {
  if (!platforms || !platforms.length) return [];
  if (!isDatabaseConnected()) {
    const { rows } = await memoryStore.listContests({ platforms, status: 'active', sort: 'startTime', page: 1, limit }, now);
    return rows;
  }
  return Contest.find({ platform: { $in: platforms }, status: STORED_STATUS.SCHEDULED, endTime: { $gt: now } })
    .sort({ startTime: 1, _id: 1 })
    .limit(limit)
    .lean();
}

async function getContest(id, user = null, now = new Date()) {
  const c = await findContestRawById(id);
  if (!c) throw notFound('Contest not found');
  const states = await syncStatesFor(user?._id, [c._id]);
  return { contest: serializeContest(c, now, states.get(String(c._id))), sourceHealth: await getSourceHealth(now) };
}

module.exports = {
  listContests,
  getContest,
  findContestRawById,
  findRawContestsForPlatforms,
  serializeContest,
  summarizeActiveRows,
  inferContestDifficulty,
  buildFilter,
  resolvePlatforms,
  getSourceHealth,
};
