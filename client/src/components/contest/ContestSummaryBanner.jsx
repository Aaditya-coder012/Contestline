import { Link } from 'react-router-dom';
import { useCountdown } from '../../hooks/useCountdown.js';
import { formatCountdown } from '../../utils/dateFormatter.js';

function SummaryIcon({ children, className = 'text-muted' }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`h-4 w-4 shrink-0 ${className}`}
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

export default function ContestSummaryBanner({ summary, loading, calendarConnected }) {
  const next = summary?.nextContest || null;
  const remaining = useCountdown(next?.startTime || null);

  if (loading && !summary) {
    return (
      <section aria-label="Upcoming contest summary" className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line bg-line lg:grid-cols-4">
        {[0, 1, 2, 3].map((idx) => (
          <div key={idx} className="bg-surface px-4 py-3.5">
            <div className="h-3 w-20 animate-pulse rounded bg-line/70" />
            <div className="mt-2.5 h-7 w-14 animate-pulse rounded bg-line/70" />
            <div className="mt-2 h-3 w-24 animate-pulse rounded bg-line/60" />
          </div>
        ))}
      </section>
    );
  }

  if (!summary) return null;

  const active = summary.active ?? 0;
  const upcoming = summary.upcoming ?? 0;
  const live = summary.live ?? 0;
  const synced = summary.syncedUpcoming ?? 0;
  const thisWeek = summary.thisWeek ?? 0;
  const syncPct = active > 0 ? Math.min(100, Math.round((synced / active) * 100)) : 0;

  return (
    <section
      aria-label="Upcoming contest summary"
      className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line bg-line shadow-card lg:grid-cols-4"
    >
      {/* Synced upcoming contests (primary highlight) */}
      <div className="flex flex-col justify-between bg-surface px-4 py-3.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-muted">Synced upcoming</span>
          <SummaryIcon className="text-pine">
            <rect x="3" y="4" width="18" height="17" rx="2" />
            <path d="M16 2v4M8 2v4M3 10h18M9 15l2 2 4-4" />
          </SummaryIcon>
        </div>
        <div className="mt-1.5 flex items-baseline gap-2">
          <span className="text-2xl font-extrabold tabular-nums tracking-tight text-pine-dark">{synced}</span>
          <span className="text-xs font-medium tabular-nums text-muted">of {active}</span>
        </div>
        <div className="mt-2 flex items-center gap-2">
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-line" aria-hidden="true">
            <div
              className="h-full rounded-full bg-pine transition-all duration-300"
              style={{ width: `${syncPct}%` }}
            />
          </div>
          <span className="text-xs font-medium tabular-nums text-muted">
            {calendarConnected ? `${syncPct}%` : (
              <Link to="/settings" className="text-pine-dark hover:underline">
                Sync
              </Link>
            )}
          </span>
        </div>
      </div>

      {/* Upcoming & live count */}
      <div className="flex flex-col justify-between bg-surface px-4 py-3.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-muted">Upcoming</span>
          <SummaryIcon className={live > 0 ? 'text-live' : 'text-muted'}>
            <path d="M12 3c2 3 5 5 5 9a5 5 0 0 1-10 0c0-2 1-3.5 2-5 .5 1.5 1.5 2 2 2 .5-2 1-4 1-6Z" />
          </SummaryIcon>
        </div>
        <span className="mt-1.5 text-2xl font-extrabold tabular-nums tracking-tight text-ink">{upcoming}</span>
        <span className={`mt-2 text-xs font-medium ${live > 0 ? 'text-live' : 'text-muted'}`}>
          {live > 0 ? `${live} live now` : 'No contests live now'}
        </span>
      </div>

      {/* Next 7 days */}
      <div className="flex flex-col justify-between bg-surface px-4 py-3.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-muted">This week</span>
          <SummaryIcon>
            <rect x="3" y="4" width="18" height="17" rx="2" />
            <path d="M16 2v4M8 2v4M3 10h18M7 14h4" />
          </SummaryIcon>
        </div>
        <span className="mt-1.5 text-2xl font-extrabold tabular-nums tracking-tight text-ink">{thisWeek}</span>
        <span className="mt-2 text-xs text-muted">Next 7 days</span>
      </div>

      {/* Next starting contest */}
      <div className="flex min-w-0 flex-col justify-between bg-surface px-4 py-3.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-muted">Starting next</span>
          <SummaryIcon>
            <circle cx="12" cy="12" r="9" />
            <path d="M12 7v5l3 2" />
          </SummaryIcon>
        </div>
        {next ? (
          <>
            <span className="mt-1.5 text-2xl font-extrabold tabular-nums tracking-tight text-ink">
              {remaining != null && remaining > 0 ? formatCountdown(remaining) : 'Starting'}
            </span>
            <Link
              to={`/contests/${next.id}`}
              className="mt-2 truncate text-xs font-medium text-pine-dark hover:underline"
              title={`${next.platformName} — ${next.title}`}
            >
              {next.platformName} · {next.title}
            </Link>
          </>
        ) : (
          <>
            <span className="mt-1.5 text-2xl font-extrabold tracking-tight text-muted">—</span>
            <span className="mt-2 text-xs text-muted">No upcoming contests</span>
          </>
        )}
      </div>
    </section>
  );
}
