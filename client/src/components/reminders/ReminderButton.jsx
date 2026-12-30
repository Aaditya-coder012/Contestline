import { useReminders } from '../../hooks/useReminders.js';
import Button from '../common/Button.jsx';

export default function ReminderButton({ contest, size = 'sm' }) {
  const { prefs, isTracked, getTrackedEntry, toggleTrackContest } = useReminders();
  if (!contest || contest.status !== 'upcoming') return null;

  const tracked = isTracked(contest.id);
  const entry = tracked ? getTrackedEntry(contest.id) : null;
  const lead = entry?.leadMinutes ?? prefs.defaultLeadMinutes;

  return (
    <Button
      variant="secondary"
      size={size}
      aria-pressed={tracked}
      onClick={() => toggleTrackContest(contest)}
      title={tracked ? `Alert set ${lead} min before start. Click to remove.` : `Get a reminder ${lead} min before start`}
      className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
        tracked ? 'border-pine/50 bg-pine-soft/70 text-pine-dark' : ''
      }`}
    >
      <svg
        viewBox="0 0 24 24"
        fill={tracked ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-3.5 w-3.5 shrink-0"
        aria-hidden="true"
      >
        <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
        <path d="M13.73 21a2 2 0 0 1-3.46 0" />
      </svg>
      <span>{tracked ? `Alert · ${lead}m` : 'Remind me'}</span>
    </Button>
  );
}
