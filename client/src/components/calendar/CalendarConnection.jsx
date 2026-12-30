import { useState } from 'react';
import { useCalendar } from '../../hooks/useCalendar.js';
import { calendarConnectUrl } from '../../services/calendarService.js';
import Button from '../common/Button.jsx';

export default function CalendarConnection() {
  const {
    connected,
    needsReconnect,
    persistent,
    oauthRedirectConfigured,
    busy,
    connect,
    disconnect,
    autoSync,
  } = useCalendar();
  const [statusMsg, setStatusMsg] = useState(null);
  const title = needsReconnect
    ? 'Google Calendar needs to be reconnected'
    : connected
      ? 'Google Calendar is connected'
      : 'Connect Google Calendar';
  const body = needsReconnect
    ? 'Access expired or was revoked. Reconnect once to resume automatic updates and reminders.'
    : connected
      ? persistent
        ? 'Your credentials are saved securely with automatic renewal — no need to reconnect again. Contestline adds and updates events with a 1-hour reminder.'
        : 'Your Calendar credentials are saved securely across reloads and future syncs. You only need to reconnect if Google expires your access.'
      : 'Connect once and Contestline saves your Calendar credentials securely for future syncs, adding contest events with a one-hour reminder.';

  const onConnect = async () => {
    setStatusMsg(null);
    if (oauthRedirectConfigured) {
      window.location.assign(calendarConnectUrl());
      return;
    }
    try {
      const updatedUser = await connect();
      if (updatedUser?.autoSync) {
        const res = await autoSync();
        const synced = (res.created || 0) + (res.restored || 0) + (res.updated || 0);
        const failed = res.failed || 0;
        if (failed > 0) {
          const detail = res.lastError ? ` (${res.lastError})` : '';
          setStatusMsg({
            ok: false,
            text: synced > 0
              ? `Google Calendar connected. Synced ${synced} contest${synced === 1 ? '' : 's'}, but ${failed} failed${detail}`
              : `Google Calendar connected, but ${failed} contest${failed === 1 ? '' : 's'} failed to sync${detail}`,
          });
        } else {
          setStatusMsg({
            ok: true,
            text: synced > 0
              ? `Google Calendar connected and saved. Synced ${synced} upcoming contest${synced === 1 ? '' : 's'} automatically.`
              : 'Google Calendar connected and saved for future syncs.',
          });
        }
      } else {
        setStatusMsg({ ok: true, text: 'Google Calendar connected and saved for future syncs.' });
      }
    } catch (err) {
      setStatusMsg({ ok: false, text: err?.message || 'Could not connect Google Calendar.' });
    }
  };

  const onDisconnect = async () => {
    setStatusMsg(null);
    try {
      await disconnect();
      setStatusMsg({ ok: true, text: 'Google Calendar disconnected and saved credentials removed.' });
    } catch (err) {
      setStatusMsg({ ok: false, text: err?.message || 'Could not disconnect Google Calendar.' });
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-col gap-3 rounded-md border border-line bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h3 className="font-bold">{title}</h3>
          <p className="mt-0.5 max-w-prose text-sm text-muted">{body}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 sm:shrink-0 sm:justify-end">
          <Button variant={connected && !needsReconnect ? 'secondary' : 'primary'} onClick={onConnect} disabled={busy} className="whitespace-nowrap shrink-0">
            {busy ? 'Connecting…' : needsReconnect ? 'Reconnect Google Calendar' : connected ? 'Reconnect' : 'Connect Google Calendar'}
          </Button>
          {(connected || needsReconnect) && (
            <Button variant="ghost" size="sm" onClick={onDisconnect} disabled={busy} className="whitespace-nowrap shrink-0 text-live hover:bg-amber-soft">
              Disconnect
            </Button>
          )}
        </div>
      </div>
      {statusMsg && (
        <p role="status" className={`text-sm ${statusMsg.ok ? 'text-pine-dark' : 'text-live'}`}>
          {statusMsg.text}
        </p>
      )}
    </div>
  );
}
