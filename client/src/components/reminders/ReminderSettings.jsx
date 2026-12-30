import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useReminders } from '../../hooks/useReminders.js';
import { useTimezone } from '../../hooks/useTimezone.js';
import { formatDateTime, formatTimeZoneName } from '../../utils/dateFormatter.js';
import { LEAD_TIME_OPTIONS } from '../../utils/reminderUtils.js';
import Button from '../common/Button.jsx';

const PERMISSION_LABEL = {
  granted: { text: 'Allowed in browser', tone: 'text-pine-dark' },
  denied: { text: 'Blocked in browser settings', tone: 'text-amber' },
  default: { text: 'Not enabled yet', tone: 'text-muted' },
  unsupported: { text: 'Not supported in this browser', tone: 'text-muted' },
};

export default function ReminderSettings() {
  const {
    prefs,
    trackedList,
    permission,
    enableBrowserNotifications,
    updatePrefs,
    setContestLeadTime,
    untrackContest,
    sendTestAlert,
  } = useReminders();
  const [tz] = useTimezone();
  const [statusMsg, setStatusMsg] = useState(null);
  const [busy, setBusy] = useState(false);

  const permInfo = PERMISSION_LABEL[permission] || PERMISSION_LABEL.default;

  const onEnable = async () => {
    setBusy(true);
    setStatusMsg(null);
    try {
      const result = await enableBrowserNotifications();
      if (result === 'granted') {
        setStatusMsg({ ok: true, text: 'Browser notifications enabled. You can send a test alert below.' });
      } else if (result === 'denied') {
        setStatusMsg({ ok: false, text: 'Notifications are blocked by your browser. In-app reminder alerts will still appear while Contestline is open.' });
      } else if (result === 'unsupported') {
        setStatusMsg({ ok: false, text: 'This browser does not support desktop notifications. In-app alerts are still active.' });
      } else {
        setStatusMsg({ ok: false, text: 'Permission prompt was dismissed. Click again anytime to enable.' });
      }
    } finally {
      setBusy(false);
    }
  };

  const onTest = async () => {
    setBusy(true);
    setStatusMsg(null);
    try {
      const res = await sendTestAlert();
      if (res.browserShown && res.inAppShown) {
        setStatusMsg({ ok: true, text: 'Test sent to both browser notifications and the in-app alert banner.' });
      } else if (res.inAppShown) {
        setStatusMsg({ ok: true, text: 'In-app test alert shown. Enable browser notifications to also receive desktop popups.' });
      } else if (res.browserShown) {
        setStatusMsg({ ok: true, text: 'Browser test notification sent.' });
      } else {
        setStatusMsg({ ok: false, text: 'Enable browser notifications or in-app alerts to preview a reminder.' });
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Browser notification permission card */}
      <div className="flex flex-col gap-3 rounded-md border border-line bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="font-bold">Browser push notifications</p>
          <p className="mt-0.5 text-sm text-muted">
            Status: <span className={`font-semibold ${permInfo.tone}`}>{permInfo.text}</span>
          </p>
          <p className="mt-1 max-w-prose text-xs text-muted">
            Alerts fire automatically while Contestline is open (and via service worker notifications in background tabs). In-app alerts also work if browser popups are blocked.
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          {permission !== 'granted' && permission !== 'unsupported' && (
            <Button onClick={onEnable} disabled={busy} className="whitespace-nowrap shrink-0">
              {busy ? 'Checking…' : 'Enable browser notifications'}
            </Button>
          )}
          <Button variant="secondary" onClick={onTest} disabled={busy} className="whitespace-nowrap shrink-0">
            Send test alert
          </Button>
        </div>
      </div>

      {statusMsg && (
        <p role="status" className={`text-sm ${statusMsg.ok ? 'text-pine-dark' : 'text-amber'}`}>
          {statusMsg.text}
        </p>
      )}

      {/* Default lead time & alert options */}
      <div className="grid gap-4 rounded-md border border-line bg-surface p-4 sm:grid-cols-2">
        <div>
          <label htmlFor="reminder-lead-time" className="block text-sm font-semibold">
            Default reminder lead time
          </label>
          <p className="mt-0.5 text-xs text-muted">How early Contestline alerts you before a tracked contest starts.</p>
          <select
            id="reminder-lead-time"
            value={prefs.defaultLeadMinutes}
            onChange={(e) => updatePrefs({ defaultLeadMinutes: Number(e.target.value) })}
            className="mt-2 w-full max-w-xs rounded-md border border-line bg-paper/50 px-3 py-2 text-sm tabular"
          >
            {LEAD_TIME_OPTIONS.map((m) => (
              <option key={m} value={m}>{m} minutes before start{m === 15 ? ' (default)' : ''}</option>
            ))}
          </select>
        </div>

        <div className="space-y-2.5 text-sm">
          <label className="flex cursor-pointer items-start gap-2.5">
            <input
              type="checkbox"
              className="mt-0.5 h-4 w-4 accent-pine"
              checked={prefs.inAppAlerts}
              onChange={(e) => updatePrefs({ inAppAlerts: e.target.checked })}
            />
            <span>
              <span className="block font-semibold">Show custom in-app alert banner</span>
              <span className="text-xs text-muted">Includes Snooze (5m), Open contest, and Dismiss buttons.</span>
            </span>
          </label>
          <label className="flex cursor-pointer items-start gap-2.5">
            <input
              type="checkbox"
              className="mt-0.5 h-4 w-4 accent-pine"
              checked={prefs.soundEnabled}
              onChange={(e) => updatePrefs({ soundEnabled: e.target.checked })}
            />
            <span>
              <span className="block font-semibold">Play gentle sound chime</span>
              <span className="text-xs text-muted">Subtle two-tone alert sound when a reminder triggers.</span>
            </span>
          </label>
          <label className="flex cursor-pointer items-start gap-2.5">
            <input
              type="checkbox"
              className="mt-0.5 h-4 w-4 accent-pine"
              checked={prefs.autoTrackFollowed}
              onChange={(e) => updatePrefs({ autoTrackFollowed: e.target.checked })}
            />
            <span>
              <span className="block font-semibold">Auto-remind contests on followed platforms</span>
              <span className="text-xs text-muted">Automatically sends alerts using your default lead time above.</span>
            </span>
          </label>
        </div>
      </div>

      {/* Tracked reminders list */}
      <div className="rounded-md border border-line bg-surface p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="font-bold">Tracked contest reminders ({trackedList.length})</h3>
          <Link to="/dashboard" className="text-xs font-semibold text-pine-dark hover:underline">
            Browse upcoming contests
          </Link>
        </div>
        {trackedList.length === 0 ? (
          <p className="mt-2 text-sm text-muted">
            No individual contests tracked yet. Click &ldquo;Remind me&rdquo; on any upcoming contest to schedule a custom alert.
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-line">
            {trackedList.map((entry) => (
              <li key={entry.id} className="flex flex-col gap-2 py-2.5 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <Link to={`/contests/${entry.id}`} className="break-words font-semibold text-ink hover:underline">
                    {entry.title}
                  </Link>
                  <p className="text-xs text-muted tabular">
                    {entry.platformName} · {formatDateTime(entry.startTime, tz)} {formatTimeZoneName(tz, new Date(entry.startTime))}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <label htmlFor={`lead-${entry.id}`} className="sr-only">Lead time for {entry.title}</label>
                  <select
                    id={`lead-${entry.id}`}
                    value={entry.leadMinutes}
                    onChange={(e) => setContestLeadTime(entry.id, Number(e.target.value))}
                    className="rounded-md border border-line bg-paper/50 px-2.5 py-1 text-xs tabular"
                  >
                    {LEAD_TIME_OPTIONS.map((m) => (
                      <option key={m} value={m}>{m}m before</option>
                    ))}
                  </select>
                  <Button variant="ghost" size="sm" onClick={() => untrackContest(entry.id)}>
                    Remove
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
