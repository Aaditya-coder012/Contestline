export const STORAGE_KEY = 'contestline.reminders.v1';
export const LEAD_TIME_OPTIONS = [5, 10, 15, 30, 60];
export const DEFAULT_LEAD_MINUTES = 15;
export const MAX_NOTIFIED_KEYS = 200;

export const DEFAULT_PREFS = {
  defaultLeadMinutes: DEFAULT_LEAD_MINUTES,
  inAppAlerts: true,
  soundEnabled: true,
  autoTrackFollowed: false,
};

export const isSafeHttpUrl = (value) => typeof value === 'string' && /^https?:\/\//i.test(value);

export function getNotificationPermission() {
  if (typeof window === 'undefined' || typeof window.Notification === 'undefined') return 'unsupported';
  return window.Notification.permission || 'default';
}

export function normalizeLeadMinutes(value) {
  const num = Number(value);
  return LEAD_TIME_OPTIONS.includes(num) ? num : DEFAULT_LEAD_MINUTES;
}

export function buildReminderKey(contestId, leadMinutes, startTime) {
  return `${String(contestId)}:${normalizeLeadMinutes(leadMinutes)}:${String(startTime)}`;
}

export function emptyReminderState() {
  return {
    prefs: { ...DEFAULT_PREFS },
    tracked: {},
    notifiedKeys: [],
    snoozedUntil: {},
  };
}

export function loadReminderState() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyReminderState();
    const parsed = JSON.parse(raw);
    const prefs = {
      defaultLeadMinutes: normalizeLeadMinutes(parsed?.prefs?.defaultLeadMinutes),
      inAppAlerts: parsed?.prefs?.inAppAlerts !== false,
      soundEnabled: parsed?.prefs?.soundEnabled !== false,
      autoTrackFollowed: Boolean(parsed?.prefs?.autoTrackFollowed),
    };
    const tracked = parsed?.tracked && typeof parsed.tracked === 'object' && !Array.isArray(parsed.tracked)
      ? parsed.tracked
      : {};
    const notifiedKeys = Array.isArray(parsed?.notifiedKeys)
      ? parsed.notifiedKeys.filter((k) => typeof k === 'string').slice(-MAX_NOTIFIED_KEYS)
      : [];
    const snoozedUntil = parsed?.snoozedUntil && typeof parsed.snoozedUntil === 'object' && !Array.isArray(parsed.snoozedUntil)
      ? parsed.snoozedUntil
      : {};
    return { prefs, tracked, notifiedKeys, snoozedUntil };
  } catch {
    return emptyReminderState();
  }
}

export function saveReminderState(state) {
  try {
    const trimmed = {
      prefs: state.prefs,
      tracked: state.tracked,
      notifiedKeys: (state.notifiedKeys || []).slice(-MAX_NOTIFIED_KEYS),
      snoozedUntil: state.snoozedUntil || {},
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // ignore storage quota/privacy failures
  }
}

export function toTrackedContest(contest, leadMinutes = DEFAULT_LEAD_MINUTES) {
  return {
    id: String(contest.id),
    title: String(contest.title || 'Coding Contest'),
    platform: String(contest.platform || ''),
    platformName: String(contest.platformName || contest.platform || 'Contest'),
    url: isSafeHttpUrl(contest.url) ? contest.url : '',
    startTime: contest.startTime,
    endTime: contest.endTime,
    duration: contest.duration || 0,
    leadMinutes: normalizeLeadMinutes(leadMinutes),
  };
}

export function formatMinutesLeft(startTime, nowMs) {
  const startMs = Date.parse(startTime);
  if (Number.isNaN(startMs)) return 'Starting soon';
  const diffMs = startMs - nowMs;
  if (diffMs <= 0) return 'Live now';
  const mins = Math.ceil(diffMs / 60000);
  if (mins <= 1) return 'Starts in 1 min';
  if (mins < 60) return `Starts in ${mins} min`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem === 0 ? `Starts in ${hrs}h` : `Starts in ${hrs}h ${rem}m`;
}

/**
 * Pure reminder scheduler: returns contests that have entered their reminder window
 * (0 < startTime - now <= leadMinutes) and have not yet been notified or snoozed.
 */
export function findDueReminders({
  tracked = {},
  contests = [],
  autoTrackFollowed = false,
  followedPlatforms = [],
  defaultLeadMinutes = DEFAULT_LEAD_MINUTES,
  notifiedKeys = [],
  snoozedUntil = {},
  nowMs = Date.now(),
}) {
  const candidates = new Map();
  const notifiedSet = new Set(notifiedKeys);
  const followedSet = new Set(followedPlatforms);
  const defaultLead = normalizeLeadMinutes(defaultLeadMinutes);

  for (const [id, entry] of Object.entries(tracked)) {
    if (!entry || !entry.startTime) continue;
    candidates.set(id, {
      ...entry,
      id,
      leadMinutes: normalizeLeadMinutes(entry.leadMinutes ?? defaultLead),
    });
  }

  for (const contest of contests) {
    if (!contest?.id || contest.status === 'cancelled') continue;
    const id = String(contest.id);
    if (candidates.has(id)) {
      const existing = candidates.get(id);
      candidates.set(id, {
        ...existing,
        title: contest.title || existing.title,
        platform: contest.platform || existing.platform,
        platformName: contest.platformName || existing.platformName,
        url: isSafeHttpUrl(contest.url) ? contest.url : existing.url,
        startTime: contest.startTime || existing.startTime,
        endTime: contest.endTime || existing.endTime,
        duration: contest.duration ?? existing.duration,
      });
    } else if (autoTrackFollowed && followedSet.has(contest.platform)) {
      candidates.set(id, toTrackedContest(contest, defaultLead));
    }
  }

  const due = [];
  for (const entry of candidates.values()) {
    const startMs = Date.parse(entry.startTime);
    const endMs = entry.endTime ? Date.parse(entry.endTime) : startMs + 3600000;
    if (Number.isNaN(startMs) || nowMs >= endMs) continue;

    const leadMs = entry.leadMinutes * 60 * 1000;
    const timeUntilStart = startMs - nowMs;
    if (timeUntilStart > leadMs) continue;
    // Do not retroactively fire if the contest started more than 2 minutes ago
    if (timeUntilStart < -2 * 60 * 1000) continue;

    const snoozeUntilMs = Number(snoozedUntil[entry.id] || 0);
    if (snoozeUntilMs > nowMs) continue;

    const key = buildReminderKey(entry.id, entry.leadMinutes, entry.startTime);
    // Allow re-fire when a snooze window just elapsed
    const wasSnoozedAndExpired = snoozeUntilMs > 0 && snoozeUntilMs <= nowMs;
    if (notifiedSet.has(key) && !wasSnoozedAndExpired) continue;

    due.push({
      key,
      contestId: entry.id,
      title: entry.title,
      platform: entry.platform,
      platformName: entry.platformName,
      url: entry.url,
      startTime: entry.startTime,
      endTime: entry.endTime,
      leadMinutes: entry.leadMinutes,
      wasSnoozed: wasSnoozedAndExpired,
      isTest: false,
    });
  }

  return due.sort((a, b) => Date.parse(a.startTime) - Date.parse(b.startTime));
}

export function playReminderChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const t = ctx.currentTime;
    const playTone = (freq, start, duration) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.12, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + duration + 0.02);
    };
    playTone(587.33, t, 0.18); // D5
    playTone(880, t + 0.16, 0.28); // A5
    window.setTimeout(() => ctx.close().catch(() => {}), 800);
  } catch {
    // autoplay or audio context restricted
  }
}
