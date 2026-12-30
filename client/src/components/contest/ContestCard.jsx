import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getPlatform } from '../../constants/platforms.js';
import { useTimezone } from '../../hooks/useTimezone.js';
import { formatDateTime, formatDuration, formatTimeZoneName } from '../../utils/dateFormatter.js';
import { STATUS_LABEL, STATUS_STYLE } from '../../utils/contestHelpers.js';
import CalendarButton from '../calendar/CalendarButton.jsx';
import ReminderButton from '../reminders/ReminderButton.jsx';
import Button from '../common/Button.jsx';
import ContestCountdown from './ContestCountdown.jsx';
import SyncStatus from './SyncStatus.jsx';

export default function ContestCard({ contest, onSyncChange }) {
  const [tz] = useTimezone();
  const [syncState, setSyncState] = useState(contest.syncState);
  useEffect(() => { setSyncState(contest.syncState); }, [contest.syncState]);
  const handleSyncChange = (next) => {
    setSyncState(next);
    onSyncChange?.(contest.id, next);
  };
  const platform = getPlatform(contest.platform);
  return (
    <li className="relative flex overflow-hidden rounded-lg border border-line bg-surface shadow-card">
      <span className={`w-1.5 shrink-0 ${platform?.stripe || 'bg-line'}`} aria-hidden="true" />
      <article className="flex min-w-0 flex-1 flex-col gap-3 p-3.5 sm:p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className={`text-sm font-bold ${platform?.text || ''}`}>{contest.platformName}</span>
            <span className={`rounded px-2 py-0.5 text-xs font-bold ${STATUS_STYLE[contest.status]}`}>{STATUS_LABEL[contest.status]}</span>
            {contest.stale && <span className="rounded bg-amber-soft px-2 py-0.5 text-xs font-semibold text-amber">May be outdated</span>}
          </div>
          <h3 className="break-words text-base font-bold leading-snug sm:text-lg"><Link to={`/contests/${contest.id}`} className="hover:underline">{contest.title}</Link></h3>
          <p className="text-xs tabular-nums text-muted sm:text-sm">{formatDateTime(contest.startTime, tz)} {formatTimeZoneName(tz, new Date(contest.startTime))} · Duration {formatDuration(contest.duration)}</p>
          <ContestCountdown contest={contest} />
          <SyncStatus state={syncState} />
        </div>
        <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3 lg:shrink-0 lg:justify-end lg:border-t-0 lg:pt-0">
          <ReminderButton contest={contest} size="sm" />
          <Button as="a" variant="secondary" size="sm" className="whitespace-nowrap shrink-0" href={/^https?:\/\//i.test(contest.url) ? contest.url : '#'} target="_blank" rel="noopener noreferrer">View Contest</Button>
          <CalendarButton contest={contest} syncState={syncState} onChange={handleSyncChange} />
        </div>
      </article>
    </li>
  );
}
