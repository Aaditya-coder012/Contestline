import { createContext, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../hooks/useAuth.js';
import { fetchContests } from '../services/contestService.js';
import { now as getServerNow, setServerTime } from '../utils/clock.js';
import {
  STORAGE_KEY,
  findDueReminders,
  formatMinutesLeft,
  getNotificationPermission,
  isSafeHttpUrl,
  loadReminderState,
  normalizeLeadMinutes,
  playReminderChime,
  saveReminderState,
  toTrackedContest,
} from '../utils/reminderUtils.js';

export const ReminderContext = createContext(null);

const CHECK_INTERVAL_MS = 15 * 1000;
const REFRESH_CONTESTS_MS = 5 * 60 * 1000;
const MAX_VISIBLE_ALERTS = 3;

export function ReminderProvider({ children }) {
  const { user, status } = useAuth();
  const isAuthed = status === 'authenticated' && Boolean(user);
  const followedPlatforms = useMemo(() => user?.followedPlatforms ?? [], [user?.followedPlatforms]);

  const [store, setStore] = useState(() => loadReminderState());
  const [permission, setPermission] = useState(() => getNotificationPermission());
  const [activeAlerts, setActiveAlerts] = useState([]);
  const [contests, setContests] = useState([]);
  const [swReg, setSwReg] = useState(null);
  const storeRef = useRef(store);
  storeRef.current = store;

  // Persist state whenever preferences, tracked contests, or notified keys change
  useEffect(() => {
    saveReminderState(store);
  }, [store]);

  // Sync changes across open tabs
  useEffect(() => {
    const onStorage = (e) => {
      if (e.key === STORAGE_KEY) setStore(loadReminderState());
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  // Register lightweight service worker for reliable background notifications
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return undefined;
    let active = true;
    navigator.serviceWorker
      .register('/sw.js', { scope: '/' })
      .then((reg) => {
        if (active) setSwReg(reg);
      })
      .catch(() => {
        // Silent fallback to standard window.Notification API
      });
    return () => { active = false; };
  }, []);

  // Keep upcoming contest list fresh so reminders work from any route & catch reschedules
  useEffect(() => {
    const hasTracked = Object.keys(store.tracked).length > 0;
    if (!isAuthed && !hasTracked) return undefined;

    let cancelled = false;
    const loadUpcoming = () => {
      fetchContests({ platform: 'all', status: 'active', sort: 'startTime', limit: 50 })
        .then(({ data, meta }) => {
          if (cancelled) return;
          if (meta?.serverTime) setServerTime(meta.serverTime);
          const list = Array.isArray(data?.contests) ? data.contests : [];
          setContests(list);

          // Update cached metadata for tracked contests (e.g. rescheduled startTime)
          setStore((prev) => {
            let changed = false;
            const nextTracked = { ...prev.tracked };
            for (const c of list) {
              const id = String(c.id);
              if (!nextTracked[id]) continue;
              if (c.status === 'cancelled') {
                delete nextTracked[id];
                changed = true;
                continue;
              }
              if (nextTracked[id].startTime !== c.startTime || nextTracked[id].title !== c.title) {
                nextTracked[id] = {
                  ...nextTracked[id],
                  title: c.title,
                  startTime: c.startTime,
                  endTime: c.endTime,
                  duration: c.duration,
                  url: isSafeHttpUrl(c.url) ? c.url : nextTracked[id].url,
                };
                changed = true;
              }
            }
            return changed ? { ...prev, tracked: nextTracked } : prev;
          });
        })
        .catch(() => {
          // Keep using cached tracked entries if network blips
        });
    };

    loadUpcoming();
    const timer = window.setInterval(loadUpcoming, REFRESH_CONTESTS_MS);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [isAuthed]); // eslint-disable-line react-hooks/exhaustive-deps

  const showBrowserNotification = useCallback(async (alert) => {
    if (getNotificationPermission() !== 'granted') return false;
    const timingLabel = alert.isTest ? 'Test reminder notification' : formatMinutesLeft(alert.startTime, getServerNow());
    const title = alert.isTest ? 'Contestline notifications are on' : `${alert.platformName}: ${alert.title}`;
    const body = alert.isTest
      ? `You will get alerts ${storeRef.current.prefs.defaultLeadMinutes} minutes before tracked contests start.`
      : `${timingLabel}. Click to open the contest.`;
    const detailUrl = alert.contestId ? `/contests/${alert.contestId}` : '/dashboard';
    const targetUrl = isSafeHttpUrl(alert.url) ? alert.url : detailUrl;
    const options = {
      body,
      icon: '/favicon.svg',
      badge: '/favicon.svg',
      tag: alert.key,
      requireInteraction: !alert.isTest,
      data: { url: targetUrl, detailUrl },
    };

    try {
      const reg = swReg || (await navigator.serviceWorker?.getRegistration?.('/'));
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(title, {
          ...options,
          actions: [
            { action: 'open', title: 'Open contest' },
            { action: 'dismiss', title: 'Dismiss' },
          ],
        });
        return true;
      }
      if (typeof window.Notification === 'function') {
        const notif = new window.Notification(title, options);
        notif.onclick = () => {
          window.focus();
          if (isSafeHttpUrl(targetUrl)) {
            const link = document.createElement('a');
            link.href = targetUrl;
            link.target = '_blank';
            link.rel = 'noopener noreferrer';
            link.click();
          }
          notif.close();
        };
        return true;
      }
    } catch {
      // Permission revoked or blocked by iframe sandbox
    }
    return false;
  }, [swReg]);

  const fireAlerts = useCallback((dueList) => {
    if (!dueList.length) return;
    const { prefs } = storeRef.current;

    if (prefs.soundEnabled) playReminderChime();
    for (const alert of dueList) {
      showBrowserNotification(alert);
    }

    if (prefs.inAppAlerts) {
      setActiveAlerts((prev) => {
        const seen = new Set(prev.map((a) => a.key));
        const next = [...dueList.filter((a) => !seen.has(a.key)), ...prev];
        return next.slice(0, MAX_VISIBLE_ALERTS);
      });
    }

    setStore((prev) => {
      const nextNotified = [...prev.notifiedKeys];
      const nextSnoozed = { ...prev.snoozedUntil };
      for (const alert of dueList) {
        if (alert.isTest) continue;
        if (!nextNotified.includes(alert.key)) nextNotified.push(alert.key);
        if (alert.wasSnoozed) delete nextSnoozed[alert.contestId];
      }
      return { ...prev, notifiedKeys: nextNotified, snoozedUntil: nextSnoozed };
    });
  }, [showBrowserNotification]);

  // Periodically check for reminders entering their lead-time window
  useEffect(() => {
    const check = () => {
      const current = storeRef.current;
      const due = findDueReminders({
        tracked: current.tracked,
        contests,
        autoTrackFollowed: isAuthed && current.prefs.autoTrackFollowed,
        followedPlatforms,
        defaultLeadMinutes: current.prefs.defaultLeadMinutes,
        notifiedKeys: current.notifiedKeys,
        snoozedUntil: current.snoozedUntil,
        nowMs: getServerNow(),
      });
      if (due.length > 0) fireAlerts(due);
    };
    check();
    const timer = window.setInterval(check, CHECK_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [contests, followedPlatforms, isAuthed, store.tracked, store.prefs.autoTrackFollowed, store.prefs.defaultLeadMinutes, fireAlerts]);

  const enableBrowserNotifications = useCallback(async () => {
    const currentPerm = getNotificationPermission();
    if (currentPerm === 'unsupported') {
      setPermission('unsupported');
      return 'unsupported';
    }
    if (currentPerm === 'granted') {
      setPermission('granted');
      return 'granted';
    }
    try {
      const result = await window.Notification.requestPermission();
      setPermission(result);
      return result;
    } catch {
      const fallback = getNotificationPermission();
      setPermission(fallback);
      return fallback;
    }
  }, []);

  const updatePrefs = useCallback((patch) => {
    setStore((prev) => ({
      ...prev,
      prefs: {
        ...prev.prefs,
        ...patch,
        defaultLeadMinutes: normalizeLeadMinutes(patch.defaultLeadMinutes ?? prev.prefs.defaultLeadMinutes),
      },
    }));
  }, []);

  const toggleTrackContest = useCallback((contest, leadMinutes) => {
    if (!contest?.id) return false;
    const id = String(contest.id);
    let added = false;
    setStore((prev) => {
      const nextTracked = { ...prev.tracked };
      const nextSnoozed = { ...prev.snoozedUntil };
      if (nextTracked[id]) {
        delete nextTracked[id];
        delete nextSnoozed[id];
        added = false;
      } else {
        const mins = normalizeLeadMinutes(leadMinutes ?? prev.prefs.defaultLeadMinutes);
        nextTracked[id] = toTrackedContest(contest, mins);
        delete nextSnoozed[id];
        added = true;
      }
      return { ...prev, tracked: nextTracked, snoozedUntil: nextSnoozed };
    });
    return added;
  }, []);

  const setContestLeadTime = useCallback((contestId, leadMinutes) => {
    const id = String(contestId);
    const mins = normalizeLeadMinutes(leadMinutes);
    setStore((prev) => {
      if (!prev.tracked[id]) return prev;
      return {
        ...prev,
        tracked: {
          ...prev.tracked,
          [id]: { ...prev.tracked[id], leadMinutes: mins },
        },
      };
    });
  }, []);

  const untrackContest = useCallback((contestId) => {
    const id = String(contestId);
    setStore((prev) => {
      if (!prev.tracked[id]) return prev;
      const nextTracked = { ...prev.tracked };
      const nextSnoozed = { ...prev.snoozedUntil };
      delete nextTracked[id];
      delete nextSnoozed[id];
      return { ...prev, tracked: nextTracked, snoozedUntil: nextSnoozed };
    });
    setActiveAlerts((prev) => prev.filter((a) => a.contestId !== id));
  }, []);

  const dismissAlert = useCallback((key) => {
    setActiveAlerts((prev) => prev.filter((a) => a.key !== key));
  }, []);

  const snoozeAlert = useCallback((alert, minutes = 5) => {
    setActiveAlerts((prev) => prev.filter((a) => a.key !== alert.key));
    if (alert.isTest) return;
    const until = getServerNow() + minutes * 60 * 1000;
    setStore((prev) => ({
      ...prev,
      snoozedUntil: { ...prev.snoozedUntil, [alert.contestId]: until },
    }));
  }, []);

  const sendTestAlert = useCallback(async () => {
    const lead = storeRef.current.prefs.defaultLeadMinutes;
    const fakeStart = new Date(getServerNow() + lead * 60 * 1000).toISOString();
    const testAlert = {
      key: `test:${Date.now()}`,
      contestId: null,
      title: `Sample Reminder (${lead}m before start)`,
      platform: 'codeforces',
      platformName: 'Contestline Test',
      url: '',
      startTime: fakeStart,
      endTime: new Date(getServerNow() + (lead + 120) * 60 * 1000).toISOString(),
      leadMinutes: lead,
      isTest: true,
    };
    if (storeRef.current.prefs.soundEnabled) playReminderChime();
    const browserShown = await showBrowserNotification(testAlert);
    if (storeRef.current.prefs.inAppAlerts) {
      setActiveAlerts((prev) => [testAlert, ...prev].slice(0, MAX_VISIBLE_ALERTS));
    }
    return { browserShown, inAppShown: storeRef.current.prefs.inAppAlerts };
  }, [showBrowserNotification]);

  const trackedList = useMemo(
    () => Object.values(store.tracked).sort((a, b) => Date.parse(a.startTime) - Date.parse(b.startTime)),
    [store.tracked]
  );

  const value = useMemo(() => ({
    prefs: store.prefs,
    tracked: store.tracked,
    trackedList,
    activeAlerts,
    permission,
    enableBrowserNotifications,
    updatePrefs,
    toggleTrackContest,
    setContestLeadTime,
    untrackContest,
    dismissAlert,
    snoozeAlert,
    sendTestAlert,
    isTracked: (id) => Boolean(store.tracked[String(id)]),
    getTrackedEntry: (id) => store.tracked[String(id)] || null,
  }), [
    store.prefs,
    store.tracked,
    trackedList,
    activeAlerts,
    permission,
    enableBrowserNotifications,
    updatePrefs,
    toggleTrackContest,
    setContestLeadTime,
    untrackContest,
    dismissAlert,
    snoozeAlert,
    sendTestAlert,
  ]);

  return <ReminderContext.Provider value={value}>{children}</ReminderContext.Provider>;
}
