import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth.js';
import { useCalendar } from '../hooks/useCalendar.js';
import { useContests } from '../hooks/useContests.js';
import { useTimezone } from '../hooks/useTimezone.js';
import { autoSyncCalendar } from '../services/calendarService.js';
import { getCalendarAccessToken } from '../services/firebaseAuth.js';
import ContestFilters from '../components/contest/ContestFilters.jsx';
import ContestList from '../components/contest/ContestList.jsx';
import Button from '../components/common/Button.jsx';
import { dayRangeInZone } from '../utils/timezone.js';
import { formatRelativeTime } from '../utils/dateFormatter.js';

const LIMIT = 20;

export default function DashboardPage() {
  const { user } = useAuth();
  const { autoSync: triggerAutoSync, busy: syncing } = useCalendar();
  const [tz] = useTimezone();
  const [filters, setFilters] = useState({ platform: 'followed', status: 'active', date: '', q: '', page: 1 });
  const [autoSyncError, setAutoSyncError] = useState(null);
  const autoSyncedKey = useRef('');

  const params = useMemo(() => {
    const p = { platform: filters.platform, status: filters.status, q: filters.q || undefined, page: filters.page, limit: LIMIT, sort: filters.status === 'completed' ? '-startTime' : 'startTime' };
    if (/^\d{4}-\d{2}-\d{2}$/.test(filters.date)) Object.assign(p, dayRangeInZone(filters.date, tz)); // the user's local day -> UTC range
    return p;
  }, [filters, tz]);

  const { contests, meta, loading, error, refetch } = useContests(params);
  const health = meta?.sourceHealth;
  const calendarOff = Boolean(user && !user.calendar?.connected);
  const hasCalToken = Boolean(getCalendarAccessToken());
  const followedSet = useMemo(() => new Set(user?.followedPlatforms ?? []), [user?.followedPlatforms]);
  const hasPendingAutoSync = Boolean(
    user?.autoSync
    && user?.calendar?.connected
    && !loading
    && contests.some((c) => c.status !== 'completed' && c.status !== 'cancelled' && followedSet.has(c.platform) && !c.syncState)
  );

  useEffect(() => {
    if (!hasPendingAutoSync || !hasCalToken) return;
    const key = contests.filter((c) => followedSet.has(c.platform) && !c.syncState).map((c) => c.id).join(',');
    if (!key || autoSyncedKey.current === key) return;
    autoSyncedKey.current = key;
    autoSyncCalendar()
      .then((res) => {
        if ((res.created || 0) + (res.updated || 0) + (res.restored || 0) > 0) refetch();
      })
      .catch(() => {});
  }, [hasPendingAutoSync, hasCalToken, contests, followedSet, refetch]);

  const runManualAutoSync = async () => {
    setAutoSyncError(null);
    try {
      await triggerAutoSync();
      refetch();
    } catch (err) {
      setAutoSyncError(err?.message || 'Could not sync contests.');
    }
  };

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-3xl font-extrabold tracking-tight">Contests</h1>
        <p className="mt-1 text-muted">What is running next across your platforms.</p>
      </header>

      {health?.stale && (
        <div role="status" className="rounded-md border border-amber/40 bg-amber-soft px-4 py-3 text-sm text-amber">
          Contest data may be out of date.{' '}
          {health.lastSuccessAt ? `Last updated ${formatRelativeTime(health.lastSuccessAt)}.` : 'It has not been loaded yet.'} We keep showing the last known schedule until the source recovers.
        </div>
      )}
      {calendarOff && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-pine/30 bg-pine-soft px-4 py-3 text-sm text-pine-dark">
          <span>Connect Google Calendar to add contests with one click.</span>
          <Link to="/settings" className="font-bold underline">Open settings</Link>
        </div>
      )}
      {hasPendingAutoSync && !hasCalToken && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-pine/30 bg-pine-soft px-4 py-3 text-sm text-pine-dark">
          <span>Automatic sync is enabled. Authorize your calendar session to sync upcoming contests now.</span>
          <Button size="sm" onClick={runManualAutoSync} disabled={syncing}>
            {syncing ? 'Syncing…' : 'Sync upcoming contests'}
          </Button>
        </div>
      )}
      {autoSyncError && <p role="alert" className="text-sm text-live">{autoSyncError}</p>}

      <ContestFilters filters={filters} onChange={setFilters} />

      <ContestList contests={contests} loading={loading} error={error} onRetry={refetch}
        emptyAction={filters.platform !== 'all' && <Button variant="secondary" onClick={() => setFilters({ ...filters, platform: 'all', page: 1 })}>Show all platforms</Button>} />

      {meta && meta.totalPages > 1 && (
        <nav aria-label="Pagination" className="flex items-center justify-between">
          <Button variant="secondary" size="sm" disabled={filters.page <= 1 || loading} onClick={() => setFilters({ ...filters, page: filters.page - 1 })}>Previous</Button>
          <span className="text-sm text-muted">Page {meta.page} of {meta.totalPages} · {meta.total} contests</span>
          <Button variant="secondary" size="sm" disabled={filters.page >= meta.totalPages || loading} onClick={() => setFilters({ ...filters, page: filters.page + 1 })}>Next</Button>
        </nav>
      )}
    </div>
  );
}
