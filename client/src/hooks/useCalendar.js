import { useCallback, useState } from 'react';
import {
  autoSyncCalendar,
  disconnectCalendar,
  removeEvent,
  syncContest,
} from '../services/calendarService.js';
import { clearCalendarAccessToken } from '../services/firebaseAuth.js';
import { useAuth } from './useAuth.js';

export function useCalendar() {
  const { user, setUser, refresh, connectCalendar } = useAuth();
  const connected = Boolean(user?.calendar?.connected && !user.calendar.reauthRequired);
  const needsReconnect = Boolean(user?.calendar?.connected && user.calendar.reauthRequired);
  const persistent = Boolean(user?.calendar?.persistent);
  const oauthRedirectConfigured = Boolean(user?.calendar?.oauthRedirectConfigured);
  const [busy, setBusy] = useState(false);

  const connect = useCallback(async () => {
    setBusy(true);
    try {
      return await connectCalendar();
    } finally {
      setBusy(false);
    }
  }, [connectCalendar]);

  const disconnect = useCallback(async () => {
    setBusy(true);
    try {
      clearCalendarAccessToken();
      const updated = await disconnectCalendar();
      if (setUser) setUser(updated);
      return updated;
    } finally {
      setBusy(false);
    }
  }, [setUser]);

  const run = useCallback(async (fn) => {
    setBusy(true);
    try {
      return await fn();
    } catch (err) {
      if (err.code === 'CALENDAR_REAUTH_REQUIRED' || err.code === 'CALENDAR_NOT_CONNECTED') {
        clearCalendarAccessToken();
        await refresh();
      }
      throw err;
    } finally {
      setBusy(false);
    }
  }, [refresh]);

  return {
    connected,
    needsReconnect,
    persistent,
    oauthRedirectConfigured,
    busy,
    connect,
    disconnect,
    autoSync: () => run(() => autoSyncCalendar()),
    sync: (contestId) => run(() => syncContest(contestId)),
    remove: (contestId) => run(() => removeEvent(contestId)),
  };
}
