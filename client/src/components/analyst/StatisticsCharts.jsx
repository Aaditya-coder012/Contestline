import { useMemo, useState } from 'react';
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import Button from '../common/Button.jsx';

export const PLATFORM_META = {
  codeforces: { stroke: 'rgb(var(--color-cf))', label: 'Codeforces', abbr: 'CF' },
  leetcode: { stroke: 'rgb(var(--color-lc))', label: 'LeetCode', abbr: 'LC' },
  codechef: { stroke: 'rgb(var(--color-cc))', label: 'CodeChef', abbr: 'CC' },
  atcoder: { stroke: 'rgb(var(--color-ac))', label: 'AtCoder', abbr: 'AC' },
  manual: { stroke: 'rgb(var(--color-pine))', label: 'Manual Import', abbr: 'Manual' },
};

const PLATFORM_KEYS = Object.keys(PLATFORM_META);

const RANGE_DAYS = {
  '7d': 7,
  '30d': 30,
  '90d': 90,
  '6m': 180,
  all: null,
};

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function usePrefersReducedMotion() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

export function formatMonthKey(key) {
  const m = String(key || '').match(/^(\d{4})-(\d{2})$/);
  if (!m) return String(key || '');
  const idx = Number(m[2]) - 1;
  const yr = m[1].slice(2);
  return `${MONTH_SHORT[idx] || m[2]} '${yr}`;
}

function formatMonthLong(key) {
  const m = String(key || '').match(/^(\d{4})-(\d{2})$/);
  if (!m) return String(key || '');
  const idx = Number(m[2]) - 1;
  return `${MONTH_SHORT[idx] || m[2]} ${m[1]}`;
}

function formatShortDate(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${MONTH_SHORT[d.getUTCMonth()]} ${d.getUTCDate()}`;
}

function toMonthKey(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

function signed(val) {
  if (typeof val !== 'number') return '—';
  return val > 0 ? `+${val}` : String(val);
}

function filterByRange(points, range = 'all') {
  const days = RANGE_DAYS[range] ?? null;
  if (!days || !points.length) return points;
  const latestMs = points.reduce((max, p) => {
    const ms = new Date(p.date).getTime();
    return Number.isFinite(ms) && ms > max ? ms : max;
  }, 0);
  const anchorMs = latestMs > 0 ? Math.max(latestMs, Date.now() - 30 * 86400 * 1000) : Date.now();
  const cutoff = anchorMs - days * 86400 * 1000;
  return points.filter((p) => {
    const ms = new Date(p.date).getTime();
    return Number.isFinite(ms) && ms >= cutoff;
  });
}

/**
 * Pure helper: builds month-bucketed closing ratings per platform so distinct
 * rating scales never merge into a single series.
 */
export function buildMonthlyRatingSeries(points = [], platformFilter = 'all') {
  const sorted = (points || [])
    .filter((p) => typeof p?.newRating === 'number' && p?.date)
    .filter((p) => platformFilter === 'all' || p.platform === platformFilter)
    .sort((a, b) => new Date(a.date) - new Date(b.date));

  if (!sorted.length) return { rows: [], platforms: [], contestPoints: [] };

  const presentSet = new Set(sorted.map((p) => p.platform));
  const platforms = PLATFORM_KEYS.filter((k) => presentSet.has(k));

  const byMonth = new Map();
  for (const p of sorted) {
    const mk = toMonthKey(p.date);
    if (!mk) continue;
    if (!byMonth.has(mk)) {
      byMonth.set(mk, {
        monthKey: mk,
        label: formatMonthKey(mk),
        longLabel: formatMonthLong(mk),
        contests: 0,
        deltas: {},
        solved: 0,
        hasSolved: false,
        bestRank: null,
        latestContestName: {},
      });
    }
    const bucket = byMonth.get(mk);
    bucket.contests += 1;
    bucket[p.platform] = p.newRating; // closing rating for that month
    bucket.latestContestName[p.platform] = p.contestName || '';
    if (typeof p.ratingChange === 'number') {
      bucket.deltas[p.platform] = (bucket.deltas[p.platform] ?? 0) + p.ratingChange;
    }
    if (typeof p.problemsSolved === 'number') {
      bucket.solved += p.problemsSolved;
      bucket.hasSolved = true;
    }
    if (typeof p.rank === 'number' && (bucket.bestRank === null || p.rank < bucket.bestRank)) {
      bucket.bestRank = p.rank;
    }
  }

  const rows = [...byMonth.values()].sort((a, b) => a.monthKey.localeCompare(b.monthKey));
  const contestPoints = sorted.map((p, idx) => ({
    idx,
    key: `${p.platform}-${p.externalId || idx}`,
    date: p.date,
    label: formatShortDate(p.date) || `#${idx + 1}`,
    longLabel: p.contestName || formatShortDate(p.date),
    contestName: p.contestName || 'Contest',
    platform: p.platform,
    rating: p.newRating,
    ratingChange: typeof p.ratingChange === 'number' ? p.ratingChange : null,
    rank: typeof p.rank === 'number' ? p.rank : null,
    problemsSolved: typeof p.problemsSolved === 'number' ? p.problemsSolved : null,
    [p.platform]: p.newRating,
  }));

  return { rows, platforms, contestPoints };
}

/**
 * Pure helper: computes stacked monthly contest counts by platform,
 * 3-month rolling average, and cumulative contest count.
 */
export function buildMonthlyContestFrequency(points = [], range = 'all') {
  const valid = (points || [])
    .filter((p) => p?.date)
    .sort((a, b) => new Date(a.date) - new Date(b.date));

  const scoped = filterByRange(valid, range);
  if (!scoped.length) {
    return {
      rows: [],
      platforms: [],
      totalContests: 0,
      avgPerMonth: 0,
      bestMonth: null,
      activeMonths: 0,
    };
  }

  const presentSet = new Set(scoped.map((p) => p.platform).filter(Boolean));
  const platforms = PLATFORM_KEYS.filter((k) => presentSet.has(k));

  const byMonth = new Map();
  for (const p of scoped) {
    const mk = toMonthKey(p.date);
    if (!mk) continue;
    if (!byMonth.has(mk)) {
      const row = {
        monthKey: mk,
        label: formatMonthKey(mk),
        longLabel: formatMonthLong(mk),
        total: 0,
        solved: 0,
        hasSolved: false,
        ratingDelta: 0,
        hasDelta: false,
      };
      for (const pk of PLATFORM_KEYS) row[pk] = 0;
      byMonth.set(mk, row);
    }
    const bucket = byMonth.get(mk);
    const pk = PLATFORM_META[p.platform] ? p.platform : 'manual';
    bucket[pk] += 1;
    bucket.total += 1;
    if (typeof p.problemsSolved === 'number') {
      bucket.solved += p.problemsSolved;
      bucket.hasSolved = true;
    }
    if (typeof p.ratingChange === 'number') {
      bucket.ratingDelta += p.ratingChange;
      bucket.hasDelta = true;
    }
  }

  const sortedKeys = [...byMonth.keys()].sort();
  // Fill any empty calendar months between first and last (capped at 18 months so axis stays readable).
  const startKey = sortedKeys[0];
  const endKey = sortedKeys[sortedKeys.length - 1];
  const [sy, sm] = startKey.split('-').map(Number);
  const [ey, em] = endKey.split('-').map(Number);
  const spanMonths = (ey - sy) * 12 + (em - sm) + 1;

  const filledKeys = [];
  if (spanMonths <= 18) {
    let y = sy;
    let m = sm;
    for (let i = 0; i < spanMonths; i += 1) {
      filledKeys.push(`${y}-${String(m).padStart(2, '0')}`);
      m += 1;
      if (m > 12) {
        m = 1;
        y += 1;
      }
    }
  } else {
    filledKeys.push(...sortedKeys);
  }

  let runningTotal = 0;
  let bestMonth = null;
  const rows = filledKeys.map((mk, idx) => {
    const base = byMonth.get(mk) || {
      monthKey: mk,
      label: formatMonthKey(mk),
      longLabel: formatMonthLong(mk),
      total: 0,
      solved: 0,
      hasSolved: false,
      ratingDelta: 0,
      hasDelta: false,
      codeforces: 0,
      leetcode: 0,
      codechef: 0,
      atcoder: 0,
      manual: 0,
    };
    runningTotal += base.total;
    if (!bestMonth || base.total > bestMonth.total) {
      bestMonth = { label: base.label, longLabel: base.longLabel, total: base.total };
    }
    return {
      ...base,
      cumulative: runningTotal,
      _idx: idx,
    };
  });

  // 3-month rolling average for smooth trendline.
  const enriched = rows.map((row, idx) => {
    const start = Math.max(0, idx - 2);
    const slice = rows.slice(start, idx + 1);
    const avg = slice.reduce((sum, r) => sum + r.total, 0) / slice.length;
    return { ...row, movingAvg: Number(avg.toFixed(1)) };
  });

  const activeMonths = enriched.filter((r) => r.total > 0).length;
  const totalContests = runningTotal;
  const avgPerMonth = enriched.length > 0 ? Number((totalContests / enriched.length).toFixed(1)) : 0;

  return {
    rows: enriched,
    platforms,
    totalContests,
    avgPerMonth,
    bestMonth,
    activeMonths,
  };
}

function RatingTooltip({ active, payload, mode }) {
  if (!active || !payload?.length) return null;
  const row = payload[0]?.payload;
  if (!row) return null;

  if (mode === 'contest') {
    const meta = PLATFORM_META[row.platform] || { label: row.platform, stroke: 'rgb(var(--color-pine))' };
    return (
      <div className="max-w-[260px] rounded-md border border-line bg-surface px-3 py-2.5 text-xs shadow-card">
        <p className="font-bold text-ink">{row.contestName}</p>
        <p className="mt-0.5 text-muted">
          {meta.label} · {row.label}
        </p>
        <div className="mt-1.5 space-y-0.5 border-t border-line pt-1.5 tabular">
          <p className="flex items-center justify-between gap-4">
            <span className="text-muted">Rating</span>
            <strong className="font-bold text-ink">{row.rating}</strong>
          </p>
          {typeof row.ratingChange === 'number' && (
            <p className="flex items-center justify-between gap-4">
              <span className="text-muted">Change</span>
              <strong className={row.ratingChange >= 0 ? 'font-semibold text-pine-dark' : 'font-semibold text-live'}>
                {signed(row.ratingChange)}
              </strong>
            </p>
          )}
          {typeof row.rank === 'number' && (
            <p className="flex items-center justify-between gap-4">
              <span className="text-muted">Rank</span>
              <span className="font-semibold text-ink">#{row.rank.toLocaleString()}</span>
            </p>
          )}
          {typeof row.problemsSolved === 'number' && (
            <p className="flex items-center justify-between gap-4">
              <span className="text-muted">Solved</span>
              <span className="font-semibold text-ink">{row.problemsSolved}</span>
            </p>
          )}
        </div>
      </div>
    );
  }

  const seriesEntries = payload.filter((item) => typeof item.value === 'number');
  return (
    <div className="rounded-md border border-line bg-surface px-3 py-2.5 text-xs shadow-card">
      <p className="font-bold text-ink">{row.longLabel}</p>
      <ul className="mt-1.5 space-y-1 tabular">
        {seriesEntries.map((item) => {
          const delta = row.deltas?.[item.dataKey];
          return (
            <li key={item.dataKey} className="flex items-center justify-between gap-4">
              <span className="inline-flex items-center gap-1.5 text-muted">
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: item.color }} aria-hidden="true" />
                {item.name}
              </span>
              <span className="font-semibold text-ink">
                {item.value}
                {typeof delta === 'number' && (
                  <span className={delta >= 0 ? 'ml-1 text-pine-dark' : 'ml-1 text-live'}>
                    ({signed(delta)})
                  </span>
                )}
              </span>
            </li>
          );
        })}
      </ul>
      <div className="mt-1.5 space-y-0.5 border-t border-line pt-1 tabular text-muted">
        <p>
          {row.contests} rated contest{row.contests === 1 ? '' : 's'}
          {row.hasSolved ? ` · ${row.solved} solved` : ''}
        </p>
        {typeof row.bestRank === 'number' && <p>Best rank: #{row.bestRank.toLocaleString()}</p>}
      </div>
    </div>
  );
}

export function RatingTrajectoryChart({ points, onLoadDemo, demoBusy }) {
  const [viewMode, setViewMode] = useState('monthly'); // monthly | contest
  const [platformFilter, setPlatformFilter] = useState('all');
  const reducedMotion = usePrefersReducedMotion();

  const allSeries = useMemo(() => buildMonthlyRatingSeries(points, 'all'), [points]);
  const activeSeries = useMemo(() => buildMonthlyRatingSeries(points, platformFilter), [points, platformFilter]);

  if (allSeries.contestPoints.length === 0) {
    return (
      <div className="flex h-56 flex-col items-center justify-center gap-3 rounded-md border border-dashed border-line bg-paper/40 p-4 text-center text-sm text-muted">
        <p>Rating progression unavailable. Sync a handle with rated contests, import contest history, or preview offline simulated stats.</p>
        {onLoadDemo && (
          <Button variant="secondary" size="sm" onClick={onLoadDemo} disabled={demoBusy}>
            {demoBusy ? 'Loading…' : 'Preview Simulated Offline Charts'}
          </Button>
        )}
      </div>
    );
  }

  const platforms = allSeries.platforms;
  const effectiveFilter = platformFilter !== 'all' && platforms.includes(platformFilter) ? platformFilter : 'all';
  const renderedPlatforms = effectiveFilter === 'all' ? platforms : [effectiveFilter];
  const chartData = viewMode === 'monthly' ? activeSeries.rows : activeSeries.contestPoints;

  // Compute domain cleanly across visible rating values.
  const allVals = [];
  for (const row of chartData) {
    for (const pk of renderedPlatforms) {
      if (typeof row[pk] === 'number') allVals.push(row[pk]);
    }
  }
  const minVal = allVals.length ? Math.min(...allVals) : 1000;
  const maxVal = allVals.length ? Math.max(...allVals) : 1800;
  const padding = Math.max(40, Math.round((maxVal - minVal) * 0.14));
  const yDomain = [Math.max(0, minVal - padding), maxVal + padding];

  const singlePlatform = renderedPlatforms.length === 1 ? renderedPlatforms[0] : null;
  const singleValues = singlePlatform
    ? activeSeries.contestPoints.map((c) => c.rating)
    : [];
  const peakRating = singleValues.length ? Math.max(...singleValues) : null;
  const startRating = singleValues.length ? singleValues[0] : null;
  const latestRating = singleValues.length ? singleValues[singleValues.length - 1] : null;
  const netDelta = startRating !== null && latestRating !== null ? latestRating - startRating : null;

  return (
    <div className="space-y-3">
      {/* Controls row: view toggle + platform filter */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          className="inline-flex rounded-md border border-line bg-paper/50 p-0.5 text-xs font-semibold"
          role="group"
          aria-label="Rating trajectory granularity"
        >
          <button
            type="button"
            aria-pressed={viewMode === 'monthly'}
            onClick={() => setViewMode('monthly')}
            className={`whitespace-nowrap shrink-0 rounded px-2.5 py-1 transition-colors ${
              viewMode === 'monthly' ? 'bg-pine text-white' : 'text-muted hover:text-ink'
            }`}
          >
            Monthly
          </button>
          <button
            type="button"
            aria-pressed={viewMode === 'contest'}
            onClick={() => setViewMode('contest')}
            className={`whitespace-nowrap shrink-0 rounded px-2.5 py-1 transition-colors ${
              viewMode === 'contest' ? 'bg-pine text-white' : 'text-muted hover:text-ink'
            }`}
          >
            By contest
          </button>
        </div>

        {platforms.length > 1 && (
          <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Filter rating platform">
            <button
              type="button"
              aria-pressed={effectiveFilter === 'all'}
              onClick={() => setPlatformFilter('all')}
              className={`whitespace-nowrap shrink-0 rounded border px-2 py-1 text-[11px] font-semibold transition-colors ${
                effectiveFilter === 'all'
                  ? 'border-pine bg-pine-soft text-pine-dark'
                  : 'border-line bg-paper/40 text-muted hover:text-ink'
              }`}
            >
              All
            </button>
            {platforms.map((pk) => {
              const meta = PLATFORM_META[pk];
              const active = effectiveFilter === pk;
              return (
                <button
                  key={pk}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setPlatformFilter(pk)}
                  className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded border px-2 py-1 text-[11px] font-semibold transition-colors ${
                    active
                      ? 'border-pine bg-pine-soft text-pine-dark'
                      : 'border-line bg-paper/40 text-muted hover:text-ink'
                  }`}
                >
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: meta.stroke }}
                    aria-hidden="true"
                  />
                  {meta.abbr}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Inline unboxed summary line (tabular numerals, zero pills) */}
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs text-muted tabular">
        <div className="flex flex-wrap items-center gap-x-2">
          {renderedPlatforms.map((pk) => (
            <span key={pk} className="inline-flex items-center gap-1.5">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: PLATFORM_META[pk].stroke }}
                aria-hidden="true"
              />
              <span className="font-medium text-ink">{PLATFORM_META[pk].label}</span>
            </span>
          ))}
        </div>
        {singlePlatform && latestRating !== null ? (
          <span>
            Latest <strong className="font-semibold text-ink">{latestRating}</strong>
            <span className="mx-1.5" aria-hidden="true">·</span>
            Peak <strong className="font-semibold text-ink">{peakRating}</strong>
            {netDelta !== null && (
              <>
                <span className="mx-1.5" aria-hidden="true">·</span>
                <strong className={netDelta >= 0 ? 'font-semibold text-pine-dark' : 'font-semibold text-live'}>
                  {signed(netDelta)} net
                </strong>
              </>
            )}
          </span>
        ) : (
          <span>{activeSeries.contestPoints.length} rated contest{activeSeries.contestPoints.length === 1 ? '' : 's'}</span>
        )}
      </div>

      {/* Interactive Recharts area/line trajectory */}
      <div className="h-56 w-full min-w-0" role="img" aria-label="Monthly rating trajectory chart">
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <ComposedChart data={chartData} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
            <defs>
              {renderedPlatforms.map((pk) => (
                <linearGradient key={pk} id={`rating-grad-${pk}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={PLATFORM_META[pk].stroke} stopOpacity={singlePlatform ? 0.24 : 0.08} />
                  <stop offset="95%" stopColor={PLATFORM_META[pk].stroke} stopOpacity={0.0} />
                </linearGradient>
              ))}
            </defs>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgb(var(--color-line))" />
            <XAxis
              dataKey="label"
              tick={{ fill: 'rgb(var(--color-muted))', fontSize: 11 }}
              axisLine={{ stroke: 'rgb(var(--color-line))' }}
              tickLine={false}
              minTickGap={16}
            />
            <YAxis
              domain={yDomain}
              tick={{ fill: 'rgb(var(--color-muted))', fontSize: 11 }}
              axisLine={false}
              tickLine={false}
              width={48}
            />
            <Tooltip
              content={<RatingTooltip mode={viewMode} />}
              cursor={{ stroke: 'rgb(var(--color-muted))', strokeDasharray: '3 3', strokeOpacity: 0.5 }}
            />
            {singlePlatform && peakRating !== null && chartData.length > 1 && (
              <ReferenceLine
                y={peakRating}
                stroke={PLATFORM_META[singlePlatform].stroke}
                strokeDasharray="4 4"
                strokeOpacity={0.55}
              />
            )}
            {renderedPlatforms.map((pk) => (
              <Area
                key={pk}
                type="monotone"
                dataKey={pk}
                name={PLATFORM_META[pk].label}
                stroke={PLATFORM_META[pk].stroke}
                strokeWidth={2.2}
                fill={`url(#rating-grad-${pk})`}
                connectNulls
                dot={{ r: 3.5, strokeWidth: 1.5, stroke: 'rgb(var(--color-surface))', fill: PLATFORM_META[pk].stroke }}
                activeDot={{ r: 5.5, strokeWidth: 2, stroke: 'rgb(var(--color-surface))', fill: PLATFORM_META[pk].stroke }}
                isAnimationActive={!reducedMotion}
                animationDuration={350}
              />
            ))}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

function FrequencyTrendTooltip({ active, payload, showCumulative }) {
  if (!active || !payload?.length) return null;
  const row = payload[0]?.payload;
  if (!row) return null;

  const platformEntries = payload.filter((item) => PLATFORM_META[item.dataKey] && Number(item.value) > 0);
  return (
    <div className="rounded-md border border-line bg-surface px-3 py-2.5 text-xs shadow-card">
      <p className="font-bold text-ink">{row.longLabel}</p>
      {platformEntries.length > 0 && (
        <ul className="mt-1.5 space-y-1 tabular">
          {platformEntries.map((item) => (
            <li key={item.dataKey} className="flex items-center justify-between gap-4">
              <span className="inline-flex items-center gap-1.5 text-muted">
                <span className="h-2 w-2 rounded-sm" style={{ backgroundColor: item.color }} aria-hidden="true" />
                {item.name}
              </span>
              <span className="font-semibold text-ink">{item.value}</span>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-1.5 space-y-0.5 border-t border-line pt-1 tabular">
        <p className="flex items-center justify-between gap-4 font-semibold text-ink">
          <span>Contests</span>
          <span>{row.total}</span>
        </p>
        <p className="flex items-center justify-between gap-4 text-muted">
          <span>{showCumulative ? 'Cumulative' : '3-mo avg'}</span>
          <span className="font-semibold text-pine-dark">
            {showCumulative ? row.cumulative : row.movingAvg}
          </span>
        </p>
        {row.hasSolved && (
          <p className="flex items-center justify-between gap-4 text-muted">
            <span>Problems solved</span>
            <span className="font-semibold text-ink">{row.solved}</span>
          </p>
        )}
        {row.hasDelta && (
          <p className="flex items-center justify-between gap-4 text-muted">
            <span>Net rating Δ</span>
            <span className={row.ratingDelta >= 0 ? 'font-semibold text-pine-dark' : 'font-semibold text-live'}>
              {signed(row.ratingDelta)}
            </span>
          </p>
        )}
      </div>
    </div>
  );
}

export function ContestFrequencyTrendChart({ points, range = 'all' }) {
  const [overlay, setOverlay] = useState('avg'); // avg | cumulative
  const reducedMotion = usePrefersReducedMotion();

  const summary = useMemo(() => buildMonthlyContestFrequency(points, range), [points, range]);

  if (summary.rows.length === 0) {
    return (
      <div className="flex h-52 flex-col items-center justify-center rounded-md border border-dashed border-line bg-paper/40 p-4 text-center text-sm text-muted">
        Monthly contest frequency trends appear once contest history is synced or imported for this period.
      </div>
    );
  }

  const showCumulative = overlay === 'cumulative';

  return (
    <div className="space-y-3">
      {/* Header row with inline metrics & overlay toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted tabular">
          <span>
            <strong className="font-semibold text-ink">{summary.totalContests}</strong> contest{summary.totalContests === 1 ? '' : 's'}
          </span>
          <span aria-hidden="true">·</span>
          <span>
            <strong className="font-semibold text-ink">{summary.avgPerMonth}</strong>/mo avg
          </span>
          {summary.bestMonth && summary.bestMonth.total > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span>
                Peak <strong className="font-semibold text-ink">{summary.bestMonth.total}</strong> ({summary.bestMonth.label})
              </span>
            </>
          )}
        </div>

        <div
          className="inline-flex rounded-md border border-line bg-paper/50 p-0.5 text-xs font-semibold"
          role="group"
          aria-label="Contest frequency trend overlay"
        >
          <button
            type="button"
            aria-pressed={overlay === 'avg'}
            onClick={() => setOverlay('avg')}
            className={`whitespace-nowrap shrink-0 rounded px-2.5 py-1 transition-colors ${
              overlay === 'avg' ? 'bg-pine text-white' : 'text-muted hover:text-ink'
            }`}
          >
            3-mo avg
          </button>
          <button
            type="button"
            aria-pressed={overlay === 'cumulative'}
            onClick={() => setOverlay('cumulative')}
            className={`whitespace-nowrap shrink-0 rounded px-2.5 py-1 transition-colors ${
              overlay === 'cumulative' ? 'bg-pine text-white' : 'text-muted hover:text-ink'
            }`}
          >
            Cumulative
          </button>
        </div>
      </div>

      {/* Inline legend */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted" aria-hidden="true">
        {summary.platforms.map((pk) => (
          <span key={pk} className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: PLATFORM_META[pk].stroke }} />
            {PLATFORM_META[pk].label}
          </span>
        ))}
        <span className="inline-flex items-center gap-1.5">
          <span className="h-0.5 w-4 rounded-full bg-pine" />
          {showCumulative ? 'Cumulative total' : '3-month average'}
        </span>
      </div>

      <div className="h-52 w-full min-w-0" role="img" aria-label="Monthly contest frequency trend chart">
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <ComposedChart data={summary.rows} margin={{ top: 10, right: 12, left: -18, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgb(var(--color-line))" />
            <XAxis
              dataKey="label"
              tick={{ fill: 'rgb(var(--color-muted))', fontSize: 11 }}
              axisLine={{ stroke: 'rgb(var(--color-line))' }}
              tickLine={false}
              minTickGap={12}
            />
            <YAxis
              yAxisId="left"
              allowDecimals={false}
              tick={{ fill: 'rgb(var(--color-muted))', fontSize: 11 }}
              axisLine={false}
              tickLine={false}
            />
            {showCumulative && (
              <YAxis
                yAxisId="right"
                orientation="right"
                allowDecimals={false}
                tick={{ fill: 'rgb(var(--color-pine-ink))', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                width={32}
              />
            )}
            <Tooltip
              content={<FrequencyTrendTooltip showCumulative={showCumulative} />}
              cursor={{ fill: 'rgb(var(--color-line) / 0.35)' }}
            />
            {summary.platforms.map((pk, idx) => (
              <Bar
                key={pk}
                yAxisId="left"
                dataKey={pk}
                name={PLATFORM_META[pk].label}
                stackId="freq"
                fill={PLATFORM_META[pk].stroke}
                radius={idx === summary.platforms.length - 1 ? [4, 4, 0, 0] : [0, 0, 0, 0]}
                maxBarSize={42}
                isAnimationActive={!reducedMotion}
                animationDuration={320}
              />
            ))}
            <Line
              yAxisId={showCumulative ? 'right' : 'left'}
              type="monotone"
              dataKey={showCumulative ? 'cumulative' : 'movingAvg'}
              name={showCumulative ? 'Cumulative' : '3-mo avg'}
              stroke="rgb(var(--color-pine-ink))"
              strokeWidth={2.2}
              strokeDasharray={showCumulative ? undefined : '4 3'}
              dot={{ r: 3, fill: 'rgb(var(--color-pine))', stroke: 'rgb(var(--color-surface))', strokeWidth: 1.5 }}
              activeDot={{ r: 5, fill: 'rgb(var(--color-pine))', stroke: 'rgb(var(--color-surface))', strokeWidth: 2 }}
              isAnimationActive={!reducedMotion}
              animationDuration={400}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

function formatPeriodTick(period) {
  const s = String(period || '');
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s.slice(5);
  if (/^\d{4}-\d{2}$/.test(s)) return formatMonthKey(s);
  return s;
}

function ActivityTooltip({ active, payload, mode }) {
  if (!active || !payload?.length) return null;
  const row = payload[0]?.payload;
  if (!row) return null;
  const isCountMode = mode === 'submissions' || mode === 'recent-ac' || mode === 'contests';
  const unit = mode === 'submissions' ? 'submissions' : mode === 'recent-ac' ? 'AC solves' : 'contests';

  return (
    <div className="rounded-md border border-line bg-surface px-3 py-2 text-xs shadow-card tabular">
      <p className="font-bold text-ink">{row.period}</p>
      {isCountMode ? (
        <p className="mt-1 text-muted">
          <strong className="font-semibold text-ink">{row.value}</strong> {unit}
        </p>
      ) : (
        <div className="mt-1 space-y-0.5 text-muted">
          <p>
            Accuracy:{' '}
            <strong className="font-semibold text-ink">
              {row.successRate !== null && row.successRate !== undefined ? `${row.successRate}%` : 'N/A'}
            </strong>
          </p>
          <p>
            {row.solved} solved / {row.attempted} attempted
          </p>
        </div>
      )}
    </div>
  );
}

export function ActivityTrendChart({ buckets, mode = 'verified', canExpandToAll = false, onShowAll }) {
  const reducedMotion = usePrefersReducedMotion();

  if (!buckets || buckets.length === 0) {
    return (
      <div className="flex h-52 flex-col items-center justify-center gap-2 rounded-md border border-dashed border-line bg-paper/40 p-4 text-center text-sm text-muted">
        <p>Timestamped activity trend unavailable for this period.</p>
        {canExpandToAll && onShowAll && (
          <button
            type="button"
            onClick={onShowAll}
            className="text-xs font-semibold text-pine hover:underline"
          >
            View All time activity
          </button>
        )}
      </div>
    );
  }

  const isCountMode = mode === 'submissions' || mode === 'recent-ac' || mode === 'contests';
  const data = buckets.map((b) => ({
    ...b,
    tick: formatPeriodTick(b.period),
    value: isCountMode ? Number(b.count) || 0 : b.successRate !== null && b.successRate !== undefined ? Number(b.successRate) : 0,
  }));

  return (
    <div className="h-52 w-full min-w-0" role="img" aria-label="Activity and acceptance trend chart">
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <BarChart data={data} margin={{ top: 10, right: 10, left: -18, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgb(var(--color-line))" />
          <XAxis
            dataKey="tick"
            tick={{ fill: 'rgb(var(--color-muted))', fontSize: 11 }}
            axisLine={{ stroke: 'rgb(var(--color-line))' }}
            tickLine={false}
            minTickGap={12}
          />
          <YAxis
            domain={isCountMode ? [0, 'auto'] : [0, 100]}
            allowDecimals={false}
            tickFormatter={(v) => (isCountMode ? String(v) : `${v}%`)}
            tick={{ fill: 'rgb(var(--color-muted))', fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            width={44}
          />
          <Tooltip
            content={<ActivityTooltip mode={mode} />}
            cursor={{ fill: 'rgb(var(--color-line) / 0.35)' }}
          />
          <Bar
            dataKey="value"
            name={isCountMode ? 'Count' : 'Solve Rate'}
            fill="rgb(var(--color-pine))"
            radius={[4, 4, 0, 0]}
            maxBarSize={42}
            isAnimationActive={!reducedMotion}
            animationDuration={320}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
