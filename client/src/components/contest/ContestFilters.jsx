import { PLATFORMS, SORT_OPTIONS, STATUS_OPTIONS } from '../../constants/platforms.js';
import { useTimezone } from '../../hooks/useTimezone.js';
import { formatTimeZoneName } from '../../utils/dateFormatter.js';
import ContestSearch from './ContestSearch.jsx';

function formatDayInZone(date, tz) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
}

function parseSelectedPlatforms(value) {
  if (!value || value === 'followed' || value === 'all') return [];
  return value.split(',').filter((id) => PLATFORMS.some((p) => p.id === id));
}

export default function ContestFilters({ filters, onChange }) {
  const [tz] = useTimezone();
  const set = (patch) => onChange({ ...filters, ...patch, page: 1 });
  const selectedIds = parseSelectedPlatforms(filters.platform);
  const selectedSet = new Set(selectedIds);
  const today = formatDayInZone(new Date(), tz);
  const tomorrow = formatDayInZone(new Date(Date.now() + 86400000), tz);

  const togglePlatform = (id) => {
    const next = new Set(selectedSet);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    if (next.size === 0 || next.size === PLATFORMS.length) set({ platform: 'all' });
    else set({ platform: PLATFORMS.map((p) => p.id).filter((pid) => next.has(pid)).join(',') });
  };

  const hasActiveFilters = Boolean(
    filters.platform !== 'followed'
    || filters.status !== 'active'
    || filters.date
    || filters.q
    || (filters.sort && filters.sort !== 'startTime')
  );

  const resetAll = () => {
    onChange({ platform: 'followed', status: 'active', date: '', q: '', sort: 'startTime', page: 1 });
  };

  const onStatusChange = (status) => {
    set({ status, sort: status === 'completed' ? '-startTime' : 'startTime' });
  };

  const activePlatformLabel = filters.platform === 'followed'
    ? 'Followed platforms'
    : filters.platform === 'all'
      ? 'All platforms'
      : selectedIds.map((id) => PLATFORMS.find((p) => p.id === id)?.name || id).join(', ');

  return (
    <section aria-label="Filters" className="space-y-3.5 rounded-lg border border-line bg-surface p-3.5 shadow-card sm:p-4">
      {/* Row 1: Search bar + Sort */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
        <ContestSearch value={filters.q} onChange={(q) => set({ q })} />
        <div className="flex shrink-0 items-center gap-2">
          <label htmlFor="sort-filter" className="sr-only">Sort contests</label>
          <select
            id="sort-filter"
            value={filters.sort || 'startTime'}
            onChange={(e) => set({ sort: e.target.value })}
            className="w-full rounded-md border border-line bg-paper/50 px-3 py-2 text-sm text-ink sm:w-auto"
          >
            {SORT_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </div>
      </div>

      {/* Row 2: Multi-platform selector bar */}
      <div role="group" aria-label="Platforms" className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          aria-pressed={filters.platform === 'followed'}
          onClick={() => set({ platform: 'followed' })}
          className={`whitespace-nowrap shrink-0 rounded-md border px-3 py-2 text-xs font-semibold transition-colors sm:py-1.5 sm:text-sm ${
            filters.platform === 'followed'
              ? 'border-pine bg-pine text-white'
              : 'border-line bg-paper/40 text-ink hover:border-ink/40'
          }`}
        >
          Followed
        </button>
        <button
          type="button"
          aria-pressed={filters.platform === 'all'}
          onClick={() => set({ platform: 'all' })}
          className={`whitespace-nowrap shrink-0 rounded-md border px-3 py-2 text-xs font-semibold transition-colors sm:py-1.5 sm:text-sm ${
            filters.platform === 'all'
              ? 'border-pine bg-pine text-white'
              : 'border-line bg-paper/40 text-ink hover:border-ink/40'
          }`}
        >
          All
        </button>
        <span className="mx-0.5 hidden h-5 w-px bg-line sm:inline-block" aria-hidden="true" />
        {PLATFORMS.map((p) => {
          const active = selectedSet.has(p.id);
          return (
            <button
              key={p.id}
              type="button"
              aria-pressed={active}
              onClick={() => togglePlatform(p.id)}
              className={`inline-flex whitespace-nowrap shrink-0 items-center gap-2 rounded-md border px-3 py-2 text-xs font-semibold transition-colors sm:py-1.5 sm:text-sm ${
                active
                  ? 'border-pine bg-pine-soft text-pine-dark'
                  : 'border-line bg-surface text-ink hover:border-ink/40'
              }`}
            >
              <span className={`h-2.5 w-2.5 rounded-full ${p.stripe}`} aria-hidden="true" />
              <span>{p.name}</span>
              {active && (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" className="h-3.5 w-3.5" aria-hidden="true">
                  <path d="M20 6 9 17l-5-5" />
                </svg>
              )}
            </button>
          );
        })}
      </div>

      {/* Row 3: Status, Day picker, Quick day toggles */}
      <div className="flex flex-col gap-3 border-t border-line pt-3 lg:flex-row lg:items-end lg:justify-between">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(10rem,12rem)_1fr] sm:items-end">
          <div className="min-w-0">
            <label htmlFor="status-filter" className="mb-1 block text-xs font-semibold text-muted">Status</label>
            <select
              id="status-filter"
              value={filters.status}
              onChange={(e) => onStatusChange(e.target.value)}
              className="w-full rounded-md border border-line bg-paper/50 px-3 py-2 text-sm text-ink"
            >
              {STATUS_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </div>
          <div className="min-w-0">
            <label htmlFor="date-filter" className="mb-1 block text-xs font-semibold text-muted">
              Day ({formatTimeZoneName(tz)})
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <input
                id="date-filter"
                type="date"
                value={filters.date}
                onChange={(e) => set({ date: e.target.value })}
                className="min-w-[10rem] flex-1 rounded-md border border-line bg-paper/50 px-3 py-2 text-sm text-ink sm:flex-none"
              />
              <div className="inline-flex shrink-0 rounded-md border border-line bg-paper/40 p-0.5" role="group" aria-label="Quick date">
                <button
                  type="button"
                  aria-pressed={filters.date === today}
                  onClick={() => set({ date: filters.date === today ? '' : today })}
                  className={`whitespace-nowrap rounded px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                    filters.date === today ? 'bg-pine text-white' : 'text-muted hover:text-ink'
                  }`}
                >
                  Today
                </button>
                <button
                  type="button"
                  aria-pressed={filters.date === tomorrow}
                  onClick={() => set({ date: filters.date === tomorrow ? '' : tomorrow })}
                  className={`whitespace-nowrap rounded px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                    filters.date === tomorrow ? 'bg-pine text-white' : 'text-muted hover:text-ink'
                  }`}
                >
                  Tomorrow
                </button>
              </div>
              {filters.date && (
                <button
                  type="button"
                  onClick={() => set({ date: '' })}
                  className="whitespace-nowrap rounded-md px-2 py-1 text-xs font-semibold text-pine-dark hover:underline"
                >
                  Clear date
                </button>
              )}
            </div>
          </div>
        </div>

        {hasActiveFilters && (
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted lg:justify-end">
            <span className="max-w-xs truncate" title={activePlatformLabel}>
              {activePlatformLabel}
              {filters.q ? ` · “${filters.q}”` : ''}
            </span>
            <button
              type="button"
              onClick={resetAll}
              className="whitespace-nowrap shrink-0 rounded-md border border-line px-2.5 py-1.5 text-xs font-semibold text-pine-dark hover:bg-pine-soft"
            >
              Reset filters
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
