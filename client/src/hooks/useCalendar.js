import { useCallback, useState } from 'react';
import { autoSyncCalendar, removeEvent, syncContest } from '../services/calendarService.js';
import { getCalendarAccessToken } from '../services/firebaseAuth.js';
import { useAuth } from './useAuth.js';

export function useCalendar() {
  const { user, refresh, connectCalendar } = useAuth();
  const connected = Boolean(user?.calendar?.connected && !user.calendar.reauthRequired);
  const needsReconnect = Boolean(user?.calendar?.connected && user.calendar.reauthRequired);
  const [busy, setBusy] = useState(false);

  const connect = useCallback(async () => {
    setBusy(true);
    try {
      return await connectCalendar();
    } finally {
      setBusy(false);
    }
  }, [connectCalendar]);

  const run = useCallback(async (fn) => {
    setBusy(true);
    try {
      if (!getCalendarAccessToken() && connectCalendar) {
        await connectCalendar();
      }
      return await fn();
    } catch (err) {
      if (err.code === 'CALENDAR_REAUTH_REQUIRED' || err.code === 'CALENDAR_NOT_CONNECTED') {
        await refresh();
      }
      throw err;
    } finally {
      setBusy(false);
    }
  }, [refresh, connectCalendar]);

  return {
    connected,
    needsReconnect,
    busy,
    connect,
    autoSync: () => run(() => autoSyncCalendar()),
    sync: (contestId) => run(() => syncContest(contestId)),
    remove: (contestId) => run(() => removeEvent(contestId)),
  };
}
