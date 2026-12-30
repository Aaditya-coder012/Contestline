import { useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../hooks/useAuth.js';
import { useCalendar } from '../hooks/useCalendar.js';
import { useContests } from '../hooks/useContests.js';
import { useTimezone } from '../hooks/useTimezone.js';
import { autoSyncCalendar } from '../services/calendarService.js';
import { clearCalendarAccessToken } from '../services/firebaseAuth.js';
import ContestFilters from '../components/contest/ContestFilters.jsx';
import ContestList from '../components/contest/ContestList.jsx';
import ContestSummaryBanner from '../components/contest/ContestSummaryBanner.jsx';
import ContestForecastCharts from '../components/contest/ContestForecastCharts.jsx';
import ContestPrepModal from '../components/contest/ContestPrepModal.jsx';
import Button from '../components/common/Button.jsx';
import { dayRangeInZone } from '../utils/timezone.js';
import { formatRelativeTime } from '../utils/dateFormatter.js';

const LIMIT = 20;

export default function DashboardPage() {
  const { user, refresh } = useAuth();
  const { connected: calendarConnected, autoSync: triggerAutoSync, busy: syncing } = useCalendar();
  const [tz] = useTimezone();
  const [filters, setFilters] = useState({ platform: 'followed', status: 'active', date: '', q: '', sort: 'startTime', page: 1 });
  const [autoSyncError, setAutoSyncError] = useState(null);
  const [prepOpen, setPrepOpen] = useState(false);
  const autoSyncedKey = useRef('');

  const params = useMemo(() => {
    const p = { platform: filters.platform, status: filters.status, q: filters.q || undefined, page: filters.page, limit: LIMIT, sort: filters.sort || (filters.status === 'completed' ? '-startTime' : 'startTime') };
    if (/^\d{4}-\d{2}-\d{2}$/.test(filters.date)) Object.assign(p, dayRangeInZone(filters.date, tz)); // the user's local day -> UTC range
    return p;
  }, [filters, tz]);

  const { contests, meta, loading, error, refetch } = useContests(params);
  const health = meta?.sourceHealth;
  const followedSet = useMemo(() => new Set(user?.followedPlatforms ?? []), [user?.followedPlatforms]);
  const hasPendingAutoSync = Boolean(
    user?.autoSync
    && calendarConnected
    && !loading
    && contests.some((c) => c.status !== 'completed' && c.status !== 'cancelled' && followedSet.has(c.platform) && !c.syncState)
  );

  useEffect(() => {
    if (!calendarConnected) autoSyncedKey.current = '';
  }, [calendarConnected]);

  useEffect(() => {
    if (!hasPendingAutoSync) return;
    const key = contests.filter((c) => followedSet.has(c.platform) && !c.syncState).map((c) => c.id).join(',');
    if (!key || autoSyncedKey.current === key) return;
    autoSyncedKey.current = key;
    setAutoSyncError(null);
    autoSyncCalendar()
      .then((res) => {
        if ((res.created || 0) + (res.updated || 0) + (res.restored || 0) > 0) refetch();
        if (res.failed > 0) {
          setAutoSyncError(
            `${res.failed} contest${res.failed === 1 ? '' : 's'} failed to sync${res.lastError ? `: ${res.lastError}` : '.'}`
          );
        }
      })
      .catch(async (err) => {
        if (err?.code === 'CALENDAR_REAUTH_REQUIRED' || err?.code === 'CALENDAR_NOT_CONNECTED') {
          clearCalendarAccessToken();
          await refresh();
        }
        setAutoSyncError(err?.message || 'Could not automatically sync contests to Google Calendar.');
      });
  }, [hasPendingAutoSync, contests, followedSet, refetch, refresh]);

  const runManualAutoSync = async () => {
    setAutoSyncError(null);
    try {
      const res = await triggerAutoSync();
      refetch();
      if (res?.failed > 0) {
        setAutoSyncError(
          `${res.failed} contest${res.failed === 1 ? '' : 's'} failed to sync${res.lastError ? `: ${res.lastError}` : '.'}`
        );
      }
    } catch (err) {
      setAutoSyncError(err?.message || 'Could not sync contests.');
    }
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Contests</h1>
          <p className="mt-1 text-sm text-muted sm:text-base">What is running next across your platforms.</p>
        </div>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => setPrepOpen(true)}
          className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4 text-pine" aria-hidden="true">
            <path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3Z" />
          </svg>
          AI Prep Coach
        </Button>
      </header>

      <ContestSummaryBanner
        summary={meta?.summary}
        loading={loading}
        calendarConnected={calendarConnected}
      />

      <ContestForecastCharts
        forecast={meta?.summary?.forecast}
        monthlyAchievement={meta?.summary?.monthlyAchievement}
        loading={loading}
      />

      {health?.stale && (
        <div role="status" className="rounded-md border border-amber/40 bg-amber-soft px-4 py-3 text-sm text-amber">
          Contest data may be out of date.{' '}
          {health.lastSuccessAt ? `Last updated ${formatRelativeTime(health.lastSuccessAt)}.` : 'It has not been loaded yet.'} We keep showing the last known schedule until the source recovers.
        </div>
      )}
      {hasPendingAutoSync && (
        <div className="flex flex-col gap-2.5 rounded-md border border-pine/30 bg-pine-soft px-4 py-3 text-sm text-pine-dark sm:flex-row sm:items-center sm:justify-between">
          <span>Automatic sync is enabled. Sync upcoming contests to your connected Google Calendar now.</span>
          <Button size="sm" onClick={runManualAutoSync} disabled={syncing} className="whitespace-nowrap shrink-0 self-start sm:self-auto">
            {syncing ? 'Syncing…' : 'Sync upcoming contests'}
          </Button>
        </div>
      )}
      {autoSyncError && <p role="alert" className="text-sm text-live">{autoSyncError}</p>}

      <ContestFilters filters={filters} onChange={setFilters} />

      <ContestList contests={contests} loading={loading} error={error} onRetry={refetch} onSyncChange={refetch}
        emptyAction={filters.platform !== 'all' && <Button variant="secondary" onClick={() => setFilters({ ...filters, platform: 'all', page: 1 })}>Show all platforms</Button>} />

      {meta && meta.totalPages > 1 && (
        <nav aria-label="Pagination" className="flex flex-wrap items-center justify-between gap-2">
          <Button variant="secondary" size="sm" disabled={filters.page <= 1 || loading} onClick={() => setFilters({ ...filters, page: filters.page - 1 })}>Previous</Button>
          <span className="order-3 w-full text-center text-xs text-muted sm:order-none sm:w-auto sm:text-sm">Page {meta.page} of {meta.totalPages} · {meta.total} contests</span>
          <Button variant="secondary" size="sm" disabled={filters.page >= meta.totalPages || loading} onClick={() => setFilters({ ...filters, page: filters.page + 1 })}>Next</Button>
        </nav>
      )}

      <ContestPrepModal open={prepOpen} onClose={() => setPrepOpen(false)} contests={contests} />
    </div>
  );
}
