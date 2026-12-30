import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { fetchContest } from '../services/contestService.js';
import { useCalendar } from '../hooks/useCalendar.js';
import { useReminders } from '../hooks/useReminders.js';
import { useTimezone } from '../hooks/useTimezone.js';
import { formatDuration, formatFullDateTime, formatTimeZoneName } from '../utils/dateFormatter.js';
import { STATUS_LABEL, STATUS_STYLE, isOnCalendar } from '../utils/contestHelpers.js';
import { LEAD_TIME_OPTIONS } from '../utils/reminderUtils.js';
import { setServerTime } from '../utils/clock.js';
import { getPlatform } from '../constants/platforms.js';
import Button from '../components/common/Button.jsx';
import Spinner from '../components/common/Spinner.jsx';
import ErrorState from '../components/common/ErrorState.jsx';
import Modal from '../components/common/Modal.jsx';
import ContestCountdown from '../components/contest/ContestCountdown.jsx';
import SyncStatus from '../components/contest/SyncStatus.jsx';
import CalendarButton from '../components/calendar/CalendarButton.jsx';
import ContestPrepModal from '../components/contest/ContestPrepModal.jsx';
import ReminderButton from '../components/reminders/ReminderButton.jsx';

export default function ContestDetailsPage() {
  const { id } = useParams();
  const [tz] = useTimezone();
  const { remove, busy } = useCalendar();
  const { prefs, getTrackedEntry, setContestLeadTime } = useReminders();
  const [state, setState] = useState({ contest: null, loading: true, error: null });
  const [syncState, setSyncState] = useState(null);
  const [note, setNote] = useState('');
  const [confirmRemoveOpen, setConfirmRemoveOpen] = useState(false);
  const [prepOpen, setPrepOpen] = useState(false);

  const load = useCallback(() => {
    setState({ contest: null, loading: true, error: null });
    fetchContest(id).then(({ data, meta }) => {
      if (meta?.serverTime) setServerTime(meta.serverTime);
      setSyncState(data.contest.syncState);
      setState({ contest: data.contest, loading: false, error: null });
    }).catch((error) => setState({ contest: null, loading: false, error }));
  }, [id]);
  useEffect(load, [load]);

  const { contest, loading, error } = state;
  if (loading) return <div className="py-16 text-center"><Spinner label="Loading contest" /></div>;
  if (error) return <ErrorState title={error.status === 404 ? 'Contest not found' : 'Could not load this contest'} message={error.message} onRetry={error.status === 404 ? undefined : load} />;

  const platform = getPlatform(contest.platform);
  const safeHref = /^https?:\/\//i.test(contest.url) ? contest.url : '#';
  const onRemove = async () => {
    setConfirmRemoveOpen(false);
    try { await remove(contest.id); setSyncState({ status: 'deleted' }); setNote('Removed from your calendar.'); }
    catch (e) { setNote(e.message); }
  };
  const trackedEntry = getTrackedEntry(contest.id);
  const rows = [
    ['Starts', `${formatFullDateTime(contest.startTime, tz)} (${formatTimeZoneName(tz, new Date(contest.startTime))})`],
    ['Ends', formatFullDateTime(contest.endTime, tz)],
    ['Duration', formatDuration(contest.duration)],
    [
      'Reminder',
      trackedEntry
        ? `${trackedEntry.leadMinutes} min before start (browser/in-app alert) · 1 hour before on Google Calendar`
        : `Google Calendar: 1 hour before · Default custom alert: ${prefs.defaultLeadMinutes} min before`,
    ],
  ];

  return (
    <article className="space-y-6">
      <Link to="/dashboard" className="text-sm font-semibold text-pine-dark hover:underline">Back to contests</Link>
      <header className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className={`text-sm font-bold ${platform?.text || ''}`}>{contest.platformName}</span>
          <span className={`rounded px-2 py-0.5 text-xs font-bold ${STATUS_STYLE[contest.status]}`}>{STATUS_LABEL[contest.status]}</span>
        </div>
        <h1 className="break-words text-2xl font-extrabold tracking-tight sm:text-3xl">{contest.title}</h1>
        <ContestCountdown contest={contest} large />
      </header>

      {contest.status === 'cancelled' && <p role="status" className="rounded-md bg-amber-soft px-4 py-3 text-amber">This contest was cancelled. Any calendar event is marked as cancelled.</p>}
      {contest.stale && <p role="status" className="rounded-md bg-amber-soft px-4 py-3 text-sm text-amber">This contest was not found in the latest source updates. Check the contest page for the current schedule.</p>}

      <dl className="divide-y divide-line rounded-lg border border-line bg-surface">
        {rows.map(([k, v]) => (
          <div key={k} className="grid gap-1 px-4 py-3 sm:grid-cols-[8rem_1fr]">
            <dt className="font-semibold text-muted">{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
        <div className="grid gap-1 px-4 py-3 sm:grid-cols-[8rem_1fr]">
          <dt className="font-semibold text-muted">Calendar</dt>
          <dd><SyncStatus state={syncState} /></dd>
        </div>
      </dl>

      <div className="flex flex-wrap items-center gap-3">
        <Button as="a" variant="secondary" href={safeHref} target="_blank" rel="noopener noreferrer">View Contest</Button>
        <CalendarButton contest={contest} syncState={syncState} onChange={setSyncState} size="md" />
        <ReminderButton contest={contest} size="md" />
        {trackedEntry && contest.status === 'upcoming' && (
          <div className="inline-flex items-center gap-1.5">
            <label htmlFor="contest-lead-select" className="text-xs font-semibold text-muted">Alert</label>
            <select
              id="contest-lead-select"
              value={trackedEntry.leadMinutes}
              onChange={(e) => setContestLeadTime(contest.id, Number(e.target.value))}
              className="rounded-md border border-line bg-surface px-2.5 py-2 text-sm tabular"
            >
              {LEAD_TIME_OPTIONS.map((m) => (
                <option key={m} value={m}>{m}m before</option>
              ))}
            </select>
          </div>
        )}
        {(contest.status === 'upcoming' || contest.status === 'live') && (
          <Button variant="secondary" onClick={() => setPrepOpen(true)} className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4 text-pine" aria-hidden="true">
              <path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3Z" />
            </svg>
            AI Prep Plan
          </Button>
        )}
        {isOnCalendar(syncState) && <Button variant="danger" disabled={busy} onClick={() => setConfirmRemoveOpen(true)}>Remove from calendar</Button>}
      </div>
      <p role="status" className="text-sm text-muted">{note}</p>

      <ContestPrepModal open={prepOpen} onClose={() => setPrepOpen(false)} initialContest={contest} />

      <Modal open={confirmRemoveOpen} title="Remove from Google Calendar?" onClose={() => setConfirmRemoveOpen(false)}>
        <p className="text-sm text-muted">
          This will delete the calendar event for <span className="font-semibold text-ink">{contest.title}</span> from your Google Calendar.
        </p>
        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end sm:gap-3">
          <Button variant="secondary" onClick={() => setConfirmRemoveOpen(false)}>Cancel</Button>
          <Button variant="danger" disabled={busy} onClick={onRemove}>Confirm remove</Button>
        </div>
      </Modal>
    </article>
  );
}
