const env = require('../../config/env');
const { isDatabaseConnected } = require('../../config/database');
const memoryStore = require('../fallback/memoryStore');
const Contest = require('../../models/Contest');
const CalendarEvent = require('../../models/CalendarEvent');
const JobState = require('../../models/JobState');
const PerformanceSnapshot = require('../../models/PerformanceSnapshot');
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

const MONTHLY_GOAL = 4;

const ACHIEVEMENT_TIERS = [
  { min: 6, label: 'Contest Warrior' },
  { min: 4, label: 'Dedicated' },
  { min: 2, label: 'Consistent' },
  { min: 1, label: 'First Step' },
];

const SHORT_PLAT_NAMES = {
  codeforces: 'Codeforces',
  leetcode: 'LeetCode',
  codechef: 'CodeChef',
  atcoder: 'AtCoder',
  manual: 'Manual',
};

function achievementTierFor(count) {
  for (const tier of ACHIEVEMENT_TIERS) {
    if (count >= tier.min) return tier.label;
  }
  return 'Warming up';
}

function nextAchievementTarget(count) {
  const ascending = [...ACHIEVEMENT_TIERS].reverse();
  for (const tier of ascending) {
    if (count < tier.min) {
      return { nextTierLabel: tier.label, nextTierGoal: tier.min, contestsToNextTier: tier.min - count };
    }
  }
  return { nextTierLabel: null, nextTierGoal: MONTHLY_GOAL, contestsToNextTier: 0 };
}

function summarizeMonthlyAchievement(contestEntries = [], now = new Date(), { isSimulated = false, hasSnapshot = false } = {}) {
  const shortMonthFmt = new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: 'UTC' });
  const fullMonthFmt = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const curYear = now.getUTCFullYear();
  const curMonth = now.getUTCMonth();

  const buckets = Array.from({ length: 4 }, (_, idx) => {
    const offset = idx - 3; // -3, -2, -1, 0 (current month last)
    const d = new Date(Date.UTC(curYear, curMonth + offset, 1));
    const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
    return {
      key,
      label: shortMonthFmt.format(d),
      range: fullMonthFmt.format(d),
      codeforces: 0,
      leetcode: 0,
      codechef: 0,
      atcoder: 0,
      manual: 0,
      total: 0,
      solvedProblems: 0,
      ratingDelta: null,
    };
  });
  const byKey = new Map(buckets.map((b) => [b.key, b]));
  const currentMonthKey = buckets[3].key;
  const allMonthCounts = new Map();
  const platformCounts = new Map();
  const seen = new Set();

  let totalContests = 0;
  let solvedSum = 0;
  let solvedEntries = 0;
  let bestRank = null;
  let totalRatedContests = 0;
  let positiveRounds = 0;
  let monthRatingDelta = null;
  let latestRated = null;

  for (const entry of Array.isArray(contestEntries) ? contestEntries : []) {
    if (!entry?.date) continue;
    const d = entry.date instanceof Date ? entry.date : new Date(entry.date);
    if (Number.isNaN(d.getTime())) continue;
    const dedupeKey = `${entry.platform || 'manual'}:${entry.externalId || entry.name || d.toISOString()}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);
    totalContests += 1;

    const platRaw = String(entry.platform || 'manual').toLowerCase();
    const plat = Object.prototype.hasOwnProperty.call(SHORT_PLAT_NAMES, platRaw) ? platRaw : 'manual';
    platformCounts.set(plat, (platformCounts.get(plat) || 0) + 1);

    const mKey = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
    const existingMonth = allMonthCounts.get(mKey) || { count: 0, date: new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1)) };
    existingMonth.count += 1;
    allMonthCounts.set(mKey, existingMonth);

    const solvedNum = typeof entry.problemsSolved === 'number' && Number.isFinite(entry.problemsSolved) && entry.problemsSolved >= 0
      ? entry.problemsSolved
      : null;
    if (solvedNum !== null) {
      solvedSum += solvedNum;
      solvedEntries += 1;
    }

    const rankNum = typeof entry.rank === 'number' && Number.isFinite(entry.rank) && entry.rank > 0 ? Math.round(entry.rank) : null;
    if (rankNum !== null && (bestRank === null || rankNum < bestRank)) {
      bestRank = rankNum;
    }

    const hasRatingChange = typeof entry.ratingChange === 'number' && Number.isFinite(entry.ratingChange);
    const hasNewRating = typeof entry.newRating === 'number' && Number.isFinite(entry.newRating);
    if (hasRatingChange || hasNewRating) {
      totalRatedContests += 1;
      if (hasRatingChange && entry.ratingChange > 0) positiveRounds += 1;
      if (hasNewRating) {
        if (!latestRated || d.getTime() > latestRated.ts) {
          latestRated = {
            ts: d.getTime(),
            platform: plat,
            label: SHORT_PLAT_NAMES[plat] || plat,
            rating: Math.round(entry.newRating),
            change: hasRatingChange ? Math.round(entry.ratingChange) : null,
            date: d.toISOString(),
          };
        }
      }
      if (hasRatingChange && mKey === currentMonthKey) {
        monthRatingDelta = (monthRatingDelta ?? 0) + Math.round(entry.ratingChange);
      }
    }

    const bucket = byKey.get(mKey);
    if (!bucket) continue;
    bucket[plat] += 1;
    bucket.total += 1;
    if (solvedNum !== null) bucket.solvedProblems += solvedNum;
    if (hasRatingChange) bucket.ratingDelta = (bucket.ratingDelta ?? 0) + Math.round(entry.ratingChange);
  }

  // Consecutive active months ending at current month (or last month if current month has 0 yet).
  let activeStreakMonths = 0;
  let offset = (allMonthCounts.get(currentMonthKey)?.count || 0) > 0 ? 0 : -1;
  for (let i = 0; i < 60; i += 1) {
    const checkDate = new Date(Date.UTC(curYear, curMonth + offset, 1));
    const checkKey = `${checkDate.getUTCFullYear()}-${String(checkDate.getUTCMonth() + 1).padStart(2, '0')}`;
    if ((allMonthCounts.get(checkKey)?.count || 0) > 0) {
      activeStreakMonths += 1;
      offset -= 1;
    } else {
      break;
    }
  }

  let bestMonth = null;
  for (const [mKey, info] of allMonthCounts.entries()) {
    if (!bestMonth || info.count > bestMonth.total || (info.count === bestMonth.total && mKey > bestMonth.mKey)) {
      bestMonth = {
        mKey,
        label: shortMonthFmt.format(info.date),
        range: fullMonthFmt.format(info.date),
        total: info.count,
      };
    }
  }

  const platformTotals = [...platformCounts.entries()]
    .map(([platform, count]) => ({
      platform,
      label: SHORT_PLAT_NAMES[platform] || platform,
      count,
    }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));

  const thisMonthContests = buckets[3].total;
  const lastMonthContests = buckets[2].total;
  const nextTarget = nextAchievementTarget(thisMonthContests);

  return {
    hasData: Boolean(hasSnapshot && totalContests > 0),
    isSimulated: Boolean(isSimulated),
    thisMonthContests,
    lastMonthContests,
    totalContests,
    monthlyGoal: MONTHLY_GOAL,
    tier: achievementTierFor(thisMonthContests),
    ...nextTarget,
    activeStreakMonths,
    bestMonth: bestMonth ? { label: bestMonth.label, range: bestMonth.range, total: bestMonth.total } : null,
    platformTotals,
    currentMonthLabel: buckets[3].range,
    performance: {
      avgProblemsSolved: solvedEntries > 0 ? Math.round((solvedSum / solvedEntries) * 10) / 10 : null,
      totalProblemsSolved: solvedEntries > 0 ? solvedSum : null,
      bestRank,
      totalRatedContests,
      positiveRounds,
      monthRatingDelta,
      latestRating: latestRated
        ? {
            platform: latestRated.platform,
            label: latestRated.label,
            rating: latestRated.rating,
            change: latestRated.change,
            date: latestRated.date,
          }
        : null,
    },
    monthly: buckets.map(({ key: _k, ...rest }) => rest),
  };
}

function emptySummary(now = new Date()) {
  return {
    upcoming: 0,
    live: 0,
    active: 0,
    syncedUpcoming: 0,
    thisWeek: 0,
    nextContest: null,
    forecast: emptyForecast(now),
    monthlyAchievement: summarizeMonthlyAchievement([], now, { hasSnapshot: false, isSimulated: false }),
  };
}

async function getMonthlyAchievementForUser(userId, now = new Date()) {
  if (!userId) return summarizeMonthlyAchievement([], now, { hasSnapshot: false, isSimulated: false });
  if (!isDatabaseConnected()) {
    const snap = memoryStore.getPerformanceSnapshot(userId);
    return summarizeMonthlyAchievement(snap?.contests || [], now, {
      hasSnapshot: Boolean(snap),
      isSimulated: Boolean(snap?.isSimulated),
    });
  }
  const snap = await PerformanceSnapshot.findOne({ userId })
    .select('contests.platform contests.externalId contests.name contests.date contests.rank contests.newRating contests.ratingChange contests.problemsSolved isSimulated')
    .lean()
    .catch(() => null);
  return summarizeMonthlyAchievement(snap?.contests || [], now, {
    hasSnapshot: Boolean(snap),
    isSimulated: Boolean(snap?.isSimulated),
  });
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
  const monthlyPromise = getMonthlyAchievementForUser(user?._id, now);
  if (platforms && platforms.length === 0) {
    const monthlyAchievement = await monthlyPromise;
    return { ...emptySummary(now), monthlyAchievement };
  }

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

  const [syncMap, monthlyAchievement] = await Promise.all([
    syncStatesFor(user?._id, activeRows.map((r) => r._id)),
    monthlyPromise,
  ]);
  return { ...summarizeActiveRows(activeRows, syncMap, now), monthlyAchievement };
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
  summarizeMonthlyAchievement,
  inferContestDifficulty,
  buildFilter,
  resolvePlatforms,
  getSourceHealth,
};
