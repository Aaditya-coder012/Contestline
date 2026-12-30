const env = require('../../config/env');
const logger = require('../../config/logger');
const { PLATFORM_IDS } = require('../../constants/platforms');
const { STORED_STATUS, deriveStatus } = require('../../constants/contestStatus');
const { SYNC_STATUS } = require('../../constants/syncStatus');
const { normalizeRecord } = require('../contest/contestNormalizationService');
const { validateContest } = require('../../validators/contestValidator');
const { getAdapter } = require('../../adapters');
const ClistAdapter = require('../../adapters/clist/ClistAdapter');
const { sha256 } = require('../../utils/crypto');
const { AppError } = require('../../utils/errors');

const usersById = new Map();
const usersByGoogleId = new Map();
const usersByEmail = new Map();
const calendarEvents = new Map();
const performanceSnapshots = new Map();
const analystReports = new Map();
const mentorChats = new Map();
const assistantChats = new Map();

let contestCache = {
  items: [],
  byId: new Map(),
  lastAttemptAt: null,
  lastSuccessAt: null,
  lastError: null,
  inflight: null,
};

const CONTEST_TTL_MS = 15 * 60 * 1000;
const deterministicObjectId = (seed) => sha256(seed).slice(0, 24);

// --- Users ---
function findOrCreateUser(profile) {
  const email = String(profile.email).toLowerCase().trim();
  const existingBySub = usersByGoogleId.get(profile.sub);
  if (existingBySub) {
    existingBySub.name = profile.name || existingBySub.name;
    existingBySub.avatar = profile.picture || existingBySub.avatar;
    existingBySub.email = email;
    usersByEmail.set(email, existingBySub);
    return existingBySub;
  }
  const clash = usersByEmail.get(email);
  if (clash && clash.googleId !== profile.sub) {
    throw new AppError(409, 'ACCOUNT_CONFLICT', 'This email is already linked to a different Google account.');
  }
  const id = deterministicObjectId(`user:${profile.sub}`);
  const user = {
    _id: id,
    googleId: profile.sub,
    email,
    name: profile.name || email.split('@')[0],
    avatar: profile.picture || '',
    followedPlatforms: [...PLATFORM_IDS],
    autoSync: false,
    handles: { codeforces: '', leetcode: '', codechef: '' },
    calendar: {
      connected: false,
      reauthRequired: false,
      scopes: [],
      calendarId: 'primary',
      connectedAt: null,
    },
  };
  usersById.set(id, user);
  usersByGoogleId.set(profile.sub, user);
  usersByEmail.set(email, user);
  return user;
}

const getUserById = (id) => usersById.get(String(id)) || null;

function updateUserPreferences(userId, { platforms, autoSync }) {
  const user = getUserById(userId);
  if (!user) return null;
  if (platforms !== undefined) user.followedPlatforms = [...platforms];
  if (autoSync !== undefined) user.autoSync = Boolean(autoSync);
  return user;
}

function saveCalendarConnection(userId, { refreshToken, accessToken, accessTokenExpiresAt, scopes = [] } = {}) {
  const user = getUserById(userId);
  if (!user) return null;
  const { encrypt } = require('../../utils/crypto');
  user.calendar.connected = true;
  user.calendar.reauthRequired = false;
  user.calendar.connectedAt = new Date();
  user.calendar.scopes = scopes;
  if (refreshToken) {
    user.calendar.encryptedRefreshToken = encrypt(refreshToken);
    user.calendar.hasRefreshToken = true;
  }
  if (accessToken) {
    user.calendar.encryptedAccessToken = encrypt(accessToken);
    user.calendar.accessTokenExpiresAt = accessTokenExpiresAt || new Date(Date.now() + 55 * 60 * 1000);
  }
  return user;
}

function markCalendarReauthRequired(userId, { clearRefreshToken = false } = {}) {
  const user = getUserById(userId);
  if (user) {
    user.calendar.reauthRequired = true;
    user.calendar.encryptedAccessToken = null;
    user.calendar.accessTokenExpiresAt = null;
    if (clearRefreshToken) {
      user.calendar.encryptedRefreshToken = null;
      user.calendar.hasRefreshToken = false;
    }
  }
}

function disconnectCalendar(userId) {
  const user = getUserById(userId);
  if (!user) return null;
  user.calendar = {
    connected: false,
    reauthRequired: false,
    hasRefreshToken: false,
    encryptedRefreshToken: null,
    encryptedAccessToken: null,
    accessTokenExpiresAt: null,
    connectedAt: null,
    scopes: [],
    calendarId: 'primary',
  };
  return user;
}

function updateUserHandles(userId, handles = {}) {
  const user = getUserById(userId);
  if (!user) return null;
  user.handles = user.handles || { codeforces: '', leetcode: '', codechef: '' };
  if (handles.codeforces !== undefined) user.handles.codeforces = String(handles.codeforces).trim();
  if (handles.leetcode !== undefined) user.handles.leetcode = String(handles.leetcode).trim();
  if (handles.codechef !== undefined) user.handles.codechef = String(handles.codechef).trim();
  return user;
}

// --- AI Analyst Snapshots, Reports & Mentor Chat ---
function getPerformanceSnapshot(userId) {
  return performanceSnapshots.get(String(userId)) || null;
}

function savePerformanceSnapshot(userId, snapshot) {
  const doc = { ...snapshot, userId: String(userId), updatedAt: new Date() };
  performanceSnapshots.set(String(userId), doc);
  return doc;
}

function listAnalystReports(userId, limit = 20) {
  const list = analystReports.get(String(userId)) || [];
  return list.slice(0, limit);
}

function getLatestAnalystReport(userId) {
  const list = analystReports.get(String(userId)) || [];
  return list[0] || null;
}

function saveAnalystReport(userId, report) {
  const uid = String(userId);
  const existing = analystReports.get(uid) || [];
  const doc = {
    _id: deterministicObjectId(`report:${uid}:${Date.now()}:${existing.length}`),
    userId: uid,
    createdAt: new Date(),
    ...report,
  };
  analystReports.set(uid, [doc, ...existing].slice(0, 30));
  return doc;
}

function getMentorMessages(userId) {
  return mentorChats.get(String(userId)) || [];
}

function appendMentorMessages(userId, newMessages) {
  const uid = String(userId);
  const prev = mentorChats.get(uid) || [];
  const updated = [...prev, ...newMessages].slice(-30);
  mentorChats.set(uid, updated);
  return updated;
}

function updateAnalystReportTask(userId, reportId, taskId, completed) {
  const uid = String(userId);
  const list = analystReports.get(uid) || [];
  const target = list.find((r) => String(r._id) === String(reportId));
  if (!target?.aiReport?.studyPlan) return null;
  let updated = false;
  for (const bucket of ['7Days', '14Days', '30Days']) {
    const steps = target.aiReport.studyPlan[bucket];
    if (!Array.isArray(steps)) continue;
    for (const step of steps) {
      if (step.taskId === taskId) {
        step.completed = Boolean(completed);
        step.completedAt = completed ? new Date().toISOString() : null;
        updated = true;
      }
    }
  }
  return updated ? target : null;
}

function getAssistantMessages(userId) {
  return assistantChats.get(String(userId)) || [];
}

function appendAssistantMessages(userId, newMessages) {
  const uid = String(userId);
  const prev = assistantChats.get(uid) || [];
  const updated = [...prev, ...newMessages].slice(-40);
  assistantChats.set(uid, updated);
  return updated;
}

function clearAssistantMessages(userId) {
  assistantChats.set(String(userId), []);
  return [];
}

// --- Calendar Events ---
const eventKey = (userId, contestId) => `${userId}:${contestId}`;

function getCalendarMapping(userId, contestId) {
  return calendarEvents.get(eventKey(userId, contestId)) || null;
}

function getCalendarMappingsForContests(userId, contestIds) {
  const out = new Map();
  if (!userId || !contestIds.length) return out;
  for (const cid of contestIds) {
    const row = calendarEvents.get(eventKey(userId, cid));
    if (row) out.set(String(cid), row);
  }
  return out;
}

function upsertCalendarMapping({ userId, contestId, googleEventId, calendarId = 'primary', status = SYNC_STATUS.PENDING }) {
  const key = eventKey(userId, contestId);
  const existing = calendarEvents.get(key);
  const doc = existing || {
    userId: String(userId),
    contestId: String(contestId),
    googleEventId,
    calendarId,
    syncedAt: null,
    status,
    syncedHash: null,
    lastError: null,
    attempts: 0,
    updatedAt: new Date(),
  };
  doc.status = status;
  doc.updatedAt = new Date();
  calendarEvents.set(key, doc);
  return doc;
}

// --- Live Public Contests Fallback ---
async function fetchCodeforcesRecords() {
  const res = await fetch('https://codeforces.com/api/contest.list?gym=false', { signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`Codeforces HTTP ${res.status}`);
  const data = await res.json();
  if (data?.status !== 'OK' || !Array.isArray(data.result)) throw new Error('Unexpected Codeforces response');
  const upcoming = data.result.filter((c) => c.phase === 'BEFORE' || c.phase === 'CODING');
  const finished = data.result.filter((c) => c.phase === 'FINISHED').slice(0, 25);
  return [...upcoming, ...finished].map((c) => ({
    sourceId: String(c.id),
    resourceHost: 'codeforces.com',
    title: c.name,
    url: `https://codeforces.com/contest/${c.id}`,
    start: new Date(c.startTimeSeconds * 1000),
    end: new Date((c.startTimeSeconds + c.durationSeconds) * 1000),
    duration: c.durationSeconds,
  }));
}

async function fetchLeetCodeRecords() {
  const res = await fetch('https://leetcode.com/graphql', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      query: '{ allContests { title titleSlug startTime duration } }',
    }),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`LeetCode HTTP ${res.status}`);
  const json = await res.json();
  const list = json?.data?.allContests;
  if (!Array.isArray(list)) throw new Error('Unexpected LeetCode response');
  const nowSec = Math.floor(Date.now() / 1000);
  const upcomingOrRecent = list.filter((c) => c.startTime + c.duration > nowSec - 30 * 86400).slice(0, 40);
  return upcomingOrRecent.map((c) => ({
    sourceId: String(c.titleSlug),
    resourceHost: 'leetcode.com',
    title: c.title,
    url: `https://leetcode.com/contest/${c.titleSlug}`,
    start: new Date(c.startTime * 1000),
    end: new Date((c.startTime + c.duration) * 1000),
    duration: c.duration,
  }));
}

async function fetchCodeChefRecords() {
  const res = await fetch('https://www.codechef.com/api/list/contests/all', {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`CodeChef HTTP ${res.status}`);
  const json = await res.json();
  const all = [
    ...(Array.isArray(json?.future_contests) ? json.future_contests : []),
    ...(Array.isArray(json?.present_contests) ? json.present_contests : []),
    ...(Array.isArray(json?.past_contests) ? json.past_contests.slice(0, 20) : []),
  ];
  return all.map((c) => ({
    sourceId: String(c.contest_code),
    resourceHost: 'codechef.com',
    title: c.contest_name,
    url: `https://www.codechef.com/${c.contest_code}`,
    start: c.contest_start_date_iso,
    end: c.contest_end_date_iso,
    duration: Number(c.contest_duration) ? Number(c.contest_duration) * 60 : null,
  }));
}

function decodeHtmlEntities(str) {
  return String(str || '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function parseAtCoderSection(html, sectionId) {
  const startIdx = html.indexOf(`id="${sectionId}"`);
  if (startIdx === -1) return [];
  const after = html.slice(startIdx);
  const tbodyStart = after.indexOf('<tbody>');
  const tbodyEnd = after.indexOf('</tbody>');
  if (tbodyStart === -1 || tbodyEnd === -1 || tbodyEnd <= tbodyStart) return [];
  const tbody = after.slice(tbodyStart, tbodyEnd);
  const rows = tbody.match(/<tr[\s\S]*?<\/tr>/g) || [];
  const records = [];

  for (const row of rows) {
    const timeMatch = row.match(/fixtime-full['"]>(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}:\d{2})([+-]\d{2})(\d{2})<\/time>/);
    const linkMatch = row.match(/href="\/contests\/([a-zA-Z0-9_-]+)"[^>]*>([\s\S]*?)<\/a>/);
    const durMatch = row.match(/<td class="text-center">(\d+):(\d{2})<\/td>/);
    if (!timeMatch || !linkMatch || !durMatch) continue;

    const isoStart = `${timeMatch[1]}T${timeMatch[2]}${timeMatch[3]}:${timeMatch[4]}`;
    const startDate = new Date(isoStart);
    if (Number.isNaN(startDate.getTime())) continue;
    const durationSec = Number(durMatch[1]) * 3600 + Number(durMatch[2]) * 60;
    if (!Number.isFinite(durationSec) || durationSec <= 0) continue;

    const slug = linkMatch[1];
    const title = decodeHtmlEntities(linkMatch[2].replace(/<[^>]+>/g, '').trim());
    records.push({
      sourceId: slug,
      resourceHost: 'atcoder.jp',
      title,
      url: `https://atcoder.jp/contests/${slug}`,
      start: startDate,
      end: new Date(startDate.getTime() + durationSec * 1000),
      duration: durationSec,
    });
  }
  return records;
}

async function fetchAtCoderRecords() {
  const res = await fetch('https://atcoder.jp/contests/?lang=en', {
    headers: { Accept: 'text/html' },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`AtCoder HTTP ${res.status}`);
  const html = await res.text();
  return [
    ...parseAtCoderSection(html, 'contest-table-action'),
    ...parseAtCoderSection(html, 'contest-table-upcoming'),
    ...parseAtCoderSection(html, 'contest-table-recent').slice(0, 15),
  ];
}

async function fetchPublicFeedRecords() {
  const rawRecords = [];
  const errors = [];
  const results = await Promise.allSettled([
    fetchCodeforcesRecords(),
    fetchLeetCodeRecords(),
    fetchCodeChefRecords(),
    fetchAtCoderRecords(),
  ]);
  for (const r of results) {
    if (r.status === 'fulfilled') rawRecords.push(...r.value);
    else errors.push(r.reason?.message || 'Source error');
  }
  return { records: rawRecords, errors };
}

let clistDisabledUntil = 0;

async function refreshLiveContests() {
  const now = new Date();
  contestCache.lastAttemptAt = now;

  let rawRecords = [];
  const errors = [];

  if (env.CLIST_USERNAME && env.CLIST_API_KEY && Date.now() >= clistDisabledUntil) {
    try {
      const res = await getAdapter().fetchContests({ endAfter: now });
      rawRecords = res.records;
    } catch (err) {
      if ((err.status === 401 || err.status === 403) && env.CLIST_AUTH_MODE === 'header') {
        try {
          const queryRes = await new ClistAdapter({ authMode: 'query' }).fetchContests({ endAfter: now });
          rawRecords = queryRes.records;
        } catch (queryErr) {
          if (queryErr.status === 401 || queryErr.status === 403) {
            clistDisabledUntil = Date.now() + 6 * 3600 * 1000;
          }
          logger.info('Clist unavailable; using public contest feeds', { message: queryErr.message });
        }
      } else {
        if (err.status === 401 || err.status === 403) {
          clistDisabledUntil = Date.now() + 6 * 3600 * 1000;
        }
        logger.info('Clist unavailable; using public contest feeds', { message: err.message });
      }
    }
  }

  if (!rawRecords.length) {
    const publicFeed = await fetchPublicFeedRecords();
    rawRecords = publicFeed.records;
    errors.push(...publicFeed.errors);
  }

  const byKey = new Map();
  for (const raw of rawRecords) {
    const n = normalizeRecord(raw);
    if (n.skipped || n.error) continue;
    const v = validateContest(n.contest);
    if (!v.valid) continue;
    const key = `${v.value.platform}:${v.value.externalId}`;
    if (byKey.has(key)) continue;
    byKey.set(key, {
      ...v.value,
      _id: deterministicObjectId(key),
      status: STORED_STATUS.SCHEDULED,
      stale: false,
      lastUpdated: now,
      lastSeenAt: now,
    });
  }

  if (byKey.size > 0) {
    const items = [...byKey.values()];
    contestCache.items = items;
    contestCache.byId = new Map(items.map((c) => [c._id, c]));
    contestCache.lastSuccessAt = now;
    contestCache.lastError = null;
  } else {
    contestCache.lastError = errors.join('; ') || 'No contests fetched';
  }
}

async function ensureContestsFresh() {
  if (env.isTest) return;
  const age = contestCache.lastSuccessAt ? Date.now() - contestCache.lastSuccessAt.getTime() : Infinity;
  if (contestCache.items.length > 0 && age < CONTEST_TTL_MS) return;
  if (!contestCache.inflight) {
    contestCache.inflight = refreshLiveContests().finally(() => {
      contestCache.inflight = null;
    });
  }
  await contestCache.inflight;
}

function getSourceHealth(now = new Date()) {
  const ageMin = contestCache.lastSuccessAt ? (now - contestCache.lastSuccessAt) / 60000 : Infinity;
  return {
    lastSuccessAt: contestCache.lastSuccessAt?.toISOString() ?? null,
    lastAttemptAt: contestCache.lastAttemptAt?.toISOString() ?? null,
    lastError: contestCache.lastError,
    stale: ageMin > env.STALE_AFTER_MINUTES,
  };
}

function matchesFilter(contest, { platforms, status, from, to, q }, now) {
  if (platforms && !platforms.includes(contest.platform)) return false;
  const derived = deriveStatus(contest, now);
  if (status === 'upcoming' && derived !== 'upcoming') return false;
  if (status === 'live' && derived !== 'live') return false;
  if (status === 'completed' && derived !== 'completed') return false;
  if (status === 'cancelled' && derived !== 'cancelled') return false;
  if (status === 'active' && derived !== 'upcoming' && derived !== 'live') return false;
  if (from && contest.startTime < new Date(from)) return false;
  if (to && contest.startTime >= new Date(to)) return false;
  if (q && !contest.title.toLowerCase().includes(q.toLowerCase())) return false;
  return true;
}

async function listContests({ platforms, status, from, to, q, sort, page, limit }, now = new Date()) {
  await ensureContestsFresh();
  const filtered = contestCache.items.filter((c) => matchesFilter(c, { platforms, status, from, to, q }, now));
  const dir = sort === '-startTime' ? -1 : 1;
  filtered.sort((a, b) => (a.startTime.getTime() - b.startTime.getTime()) * dir || a._id.localeCompare(b._id) * dir);
  const start = (page - 1) * limit;
  return {
    rows: filtered.slice(start, start + limit),
    total: filtered.length,
    sourceHealth: getSourceHealth(now),
  };
}

async function getContestById(id) {
  await ensureContestsFresh();
  return contestCache.byId.get(String(id)) || null;
}

module.exports = {
  findOrCreateUser,
  getUserById,
  updateUserPreferences,
  updateUserHandles,
  saveCalendarConnection,
  disconnectCalendar,
  markCalendarReauthRequired,
  getCalendarMapping,
  getCalendarMappingsForContests,
  upsertCalendarMapping,
  getPerformanceSnapshot,
  savePerformanceSnapshot,
  listAnalystReports,
  getLatestAnalystReport,
  saveAnalystReport,
  updateAnalystReportTask,
  getMentorMessages,
  appendMentorMessages,
  getAssistantMessages,
  appendAssistantMessages,
  clearAssistantMessages,
  listContests,
  getContestById,
  getSourceHealth,
  fetchPublicFeedRecords,
};
