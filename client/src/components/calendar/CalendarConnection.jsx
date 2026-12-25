import { useState } from 'react';
import { useCalendar } from '../../hooks/useCalendar.js';
import Button from '../common/Button.jsx';

export default function CalendarConnection() {
  const { connected, needsReconnect, busy, connect, autoSync } = useCalendar();
  const [statusMsg, setStatusMsg] = useState(null);
  const title = needsReconnect ? 'Google Calendar needs to be reconnected' : connected ? 'Google Calendar is connected' : 'Google Calendar is not connected';
  const body = needsReconnect
    ? 'Access expired or was revoked in your Google account. Reconnect to keep your events up to date.'
    : connected
      ? 'Contestline can add and update contest events, each with a reminder one hour before the start.'
      : 'Connect your calendar to add contests with one click and keep them current.';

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
      setStatusMsg({ ok: false, text: err?.message || 'Could not connect Google Calendar. Please try again.' });
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="font-bold">{title}</h3>
          <p className="mt-0.5 max-w-prose text-sm text-muted">{body}</p>
        </div>
        <Button variant={connected && !needsReconnect ? 'secondary' : 'primary'} onClick={onConnect} disabled={busy}>
          {busy ? 'Connecting…' : needsReconnect ? 'Reconnect' : connected ? 'Reauthorize' : 'Connect Google Calendar'}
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
