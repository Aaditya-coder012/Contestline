import { useState } from 'react';
import { useCalendar } from '../../hooks/useCalendar.js';
import Button from '../common/Button.jsx';

export default function CalendarConnection() {
  const { connected, needsReconnect, busy, connect, autoSync } = useCalendar();
  const [statusMsg, setStatusMsg] = useState(null);
  const title = needsReconnect
    ? 'Google Calendar needs to be reconnected'
    : connected
      ? 'Google Calendar is connected'
      : 'Connect Google Calendar';
  const body = needsReconnect
    ? 'Access expired or was revoked. Reconnect to resume automatic updates and reminders.'
    : connected
      ? 'Contestline can add and update contest events on your calendar, each with a reminder one hour before the start.'
      : 'Allow Contestline to add contest events with a one-hour reminder automatically. You can also add any contest directly from the Contests page.';

  const onConnect = async () => {
    setStatusMsg(null);
    try {
      const updatedUser = await connect();
      if (updatedUser?.autoSync) {
        const res = await autoSync();
        const synced = (res.created || 0) + (res.restored || 0) + (res.updated || 0);
        setStatusMsg({
          ok: true,
          text: synced > 0
            ? `Google Calendar connected. Synced ${synced} upcoming contest${synced === 1 ? '' : 's'} automatically.`
            : 'Google Calendar connected.',
        });
      } else {
        setStatusMsg({ ok: true, text: 'Google Calendar connected.' });
      }
    } catch (err) {
      setStatusMsg({ ok: false, text: err?.message || 'Could not connect Google Calendar.' });
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-col gap-3 rounded-md border border-line bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="font-bold">{title}</h3>
          <p className="mt-0.5 max-w-prose text-sm text-muted">{body}</p>
        </div>
        <Button variant={connected && !needsReconnect ? 'secondary' : 'primary'} onClick={onConnect} disabled={busy} className="whitespace-nowrap shrink-0 self-start sm:self-center">
          {busy ? 'Connecting…' : needsReconnect ? 'Reconnect Google Calendar' : connected ? 'Reconnect' : 'Connect Google Calendar'}
        </Button>
      </div>
      {statusMsg && (
        <p role="status" className={`text-sm ${statusMsg.ok ? 'text-pine-dark' : 'text-live'}`}>
          {statusMsg.text}
        </p>
      )}
    </div>
  );
}
