import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth.js';
import { useCalendar } from '../hooks/useCalendar.js';
import { usePlatforms } from '../hooks/usePlatforms.js';
import { useTimezone } from '../hooks/useTimezone.js';
import { useTheme } from '../hooks/useTheme.js';
import { listTimeZones } from '../utils/timezone.js';
import PlatformSelector from '../components/platform/PlatformSelector.jsx';
import CalendarConnection from '../components/calendar/CalendarConnection.jsx';
import ReminderSettings from '../components/reminders/ReminderSettings.jsx';
import Button from '../components/common/Button.jsx';

const NOTICES = {
  connected: ['ok', 'Google Calendar connected.'],
  denied: ['bad', 'Calendar access was not granted. Connect again when you are ready.'],
  scope_missing: ['bad', 'Calendar permission was not included. Please allow access to calendar events.'],
  no_refresh_token: ['bad', 'Google did not return long-term access. Remove Contestline from your Google account permissions and connect again.'],
  invalid_state: ['bad', 'The connection request expired. Please try again.'],
  error: ['bad', 'We could not connect your calendar. Please try again.'],
};

const THEME_OPTIONS = [
  { id: 'system', label: 'System' },
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
];

export default function SettingsPage() {
  const { user, refresh } = useAuth();
  const { autoSync: triggerAutoSync, busy: calendarBusy } = useCalendar();
  const { platforms, saving, save } = usePlatforms();
  const [tz, setTz] = useTimezone();
  const { preference, theme, setPreference } = useTheme();
  const [params, setParams] = useSearchParams();
  const userPlatforms = useMemo(() => user?.followedPlatforms ?? [], [user?.followedPlatforms]);
  const userAutoSync = Boolean(user?.autoSync);
  const [selected, setSelected] = useState(userPlatforms);
  const [autoSync, setAutoSync] = useState(userAutoSync);
  const [feedback, setFeedback] = useState(null);
  const zones = useMemo(() => listTimeZones(), []);

  const [notice] = useState(() => NOTICES[params.get('calendar')] || null);
  useEffect(() => { if (params.get('calendar')) { refresh(); setParams({}, { replace: true }); } }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const dirty = autoSync !== userAutoSync || [...selected].sort().join() !== [...userPlatforms].sort().join();
  useEffect(() => {
    setSelected(userPlatforms);
    setAutoSync(userAutoSync);
  }, [userPlatforms, userAutoSync]);

  const onSave = async () => {
    setFeedback(null);
    try {
      const updatedUser = await save({ platforms: selected, autoSync });
      if (autoSync && updatedUser?.calendar?.connected) {
        const res = await triggerAutoSync();
        const synced = (res.created || 0) + (res.restored || 0) + (res.updated || 0);
        const failed = res.failed || 0;
        if (failed > 0) {
          const detail = res.lastError ? ` (${res.lastError})` : '';
          setFeedback({
            ok: false,
            text: synced > 0
              ? `Settings saved. Synced ${synced} contest${synced === 1 ? '' : 's'}, but ${failed} failed${detail}`
              : `Settings saved, but ${failed} contest${failed === 1 ? '' : 's'} failed to sync${detail}`,
          });
        } else {
          setFeedback({
            ok: true,
            text: synced > 0
              ? `Settings saved. Synced ${synced} upcoming contest${synced === 1 ? '' : 's'} to Google Calendar.`
              : 'Settings saved. All upcoming contests on your followed platforms are up to date.',
          });
        }
      } else if (autoSync && !updatedUser?.calendar?.connected) {
        setFeedback({
          ok: true,
          text: 'Settings saved. Connect your Google Calendar below to sync upcoming contests automatically.',
        });
      } else {
        setFeedback({ ok: true, text: 'Settings saved.' });
      }
    } catch (e) { setFeedback({ ok: false, text: e.message }); }
  };

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Settings</h1>
      {notice && <p role="status" className={`rounded-md px-4 py-3 text-sm ${notice[0] === 'ok' ? 'bg-pine-soft text-pine-dark' : 'bg-amber-soft text-amber'}`}>{notice[1]}</p>}

      <section className="space-y-3" aria-labelledby="s-platforms">
        <h2 id="s-platforms" className="text-xl font-bold">Platforms you follow</h2>
        <p className="text-muted">Your dashboard and automatic calendar sync only include these.</p>
        <PlatformSelector platforms={platforms} selected={selected} onChange={setSelected} disabled={saving} />
      </section>

      <section className="space-y-3" aria-labelledby="s-auto">
        <h2 id="s-auto" className="text-xl font-bold">Automatic synchronization</h2>
        <label className="flex cursor-pointer items-start gap-3 rounded-md border border-line bg-surface p-4">
          <input type="checkbox" className="mt-1 h-4 w-4 accent-pine" checked={autoSync} onChange={(e) => setAutoSync(e.target.checked)} />
          <span>
            <span className="block font-semibold">Add new contests to my calendar automatically</span>
            <span className="text-sm text-muted">Applies to the platforms above. Requires a connected calendar.{!user?.calendar?.connected && autoSync ? ' Connect your calendar below for this to take effect.' : ''}</span>
          </span>
        </label>
      </section>

      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={onSave} disabled={!dirty || saving || calendarBusy || selected.length === 0}>{saving || calendarBusy ? 'Saving…' : 'Save changes'}</Button>
        {selected.length === 0 && <span className="text-sm text-live">Follow at least one platform.</span>}
        {feedback && <span role="status" className={`text-sm ${feedback.ok ? 'text-pine-dark' : 'text-live'}`}>{feedback.text}</span>}
      </div>

      <section className="space-y-3 border-t border-line pt-8" aria-labelledby="s-cal">
        <h2 id="s-cal" className="text-xl font-bold">Google Calendar</h2>
        <CalendarConnection />
      </section>

      <section className="space-y-3 border-t border-line pt-8" aria-labelledby="s-reminders">
        <h2 id="s-reminders" className="text-xl font-bold">Browser notifications &amp; reminders</h2>
        <p className="text-muted">Get custom browser alerts and in-app notifications before tracked coding contests start (default: 15 minutes).</p>
        <ReminderSettings />
      </section>

      <section className="space-y-3 border-t border-line pt-8" aria-labelledby="s-appearance">
        <h2 id="s-appearance" className="text-xl font-bold">Appearance</h2>
        <p className="text-muted">Choose Light, Dark, or follow your device setting. Active theme: {theme === 'dark' ? 'Dark' : 'Light'}.</p>
        <div className="inline-flex rounded-md border border-line bg-surface p-1" role="group" aria-label="Color theme">
          {THEME_OPTIONS.map((opt) => {
            const active = preference === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setPreference(opt.id)}
                aria-pressed={active}
                className={`whitespace-nowrap rounded px-3.5 py-1.5 text-sm font-semibold transition-colors ${
                  active ? 'bg-pine text-white' : 'text-muted hover:text-ink'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </section>

      <section className="space-y-3 border-t border-line pt-8" aria-labelledby="s-tz">
        <h2 id="s-tz" className="text-xl font-bold">Timezone</h2>
        <p className="text-muted">Times are shown in this timezone. Your calendar events keep the exact start time whatever you choose.</p>
        <label htmlFor="tz" className="sr-only">Timezone</label>
        <select id="tz" value={tz} onChange={(e) => setTz(e.target.value)} className="w-full max-w-sm rounded-md border border-line bg-surface px-3 py-2">
          {(zones.includes(tz) ? zones : [tz, ...zones]).map((z) => <option key={z} value={z}>{z}</option>)}
        </select>
      </section>
    </div>
  );
}
