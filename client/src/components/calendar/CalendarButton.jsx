import { useState } from 'react';
import { useCalendar } from '../../hooks/useCalendar.js';
import { buildGoogleCalendarUrl } from '../../utils/calendarExport.js';
import { canSync, isOnCalendar, normalizeSyncStatus } from '../../utils/contestHelpers.js';
import Button from '../common/Button.jsx';

export default function CalendarButton({ contest, syncState, onChange, size = 'sm' }) {
  const { connected, busy, sync } = useCalendar();
  const [message, setMessage] = useState('');
  if (!canSync(contest)) return null;

  const googleUrl = buildGoogleCalendarUrl(contest);
  const status = normalizeSyncStatus(syncState);
  const onCalendar = isOnCalendar(syncState);

  const onApiSync = async () => {
    setMessage('');
    try {
      const res = await sync(contest.id);
      onChange?.({ status: res.sync.status, syncedAt: res.sync.syncedAt });
      setMessage(res.action === 'unchanged' ? 'Already up to date' : 'Calendar updated');
    } catch (err) {
      if (err.code === 'CALENDAR_REAUTH_REQUIRED') onChange?.({ status: 'reauth_required' });
      else if (connected) onChange?.({ status: 'error' });
      setMessage(err.message || 'Could not update your calendar.');
    }
  };

  if (connected) {
    const label = busy ? 'Syncing…' : status === 'error' ? 'Retry sync' : onCalendar ? 'Update calendar' : 'Add to Calendar';
    return (
      <span className="inline-flex flex-col items-start gap-1">
        <Button size={size} variant={onCalendar ? 'secondary' : 'primary'} onClick={onApiSync} disabled={busy} className="whitespace-nowrap shrink-0">
          {label}
        </Button>
        {message && <span role="status" className="text-xs text-muted">{message}</span>}
      </span>
    );
  }

  return (
    <Button
      as="a"
      size={size}
      variant={onCalendar ? 'secondary' : 'primary'}
      href={googleUrl}
      target="_blank"
      rel="noopener noreferrer"
      className="whitespace-nowrap shrink-0"
    >
      Add to Calendar
    </Button>
  );
}
