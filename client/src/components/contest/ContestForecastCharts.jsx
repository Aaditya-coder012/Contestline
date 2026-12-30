import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

const PLATFORM_SERIES = [
  { key: 'codeforces', label: 'Codeforces', color: 'rgb(var(--color-cf))' },
  { key: 'leetcode', label: 'LeetCode', color: 'rgb(var(--color-lc))' },
  { key: 'codechef', label: 'CodeChef', color: 'rgb(var(--color-cc))' },
  { key: 'atcoder', label: 'AtCoder', color: 'rgb(var(--color-ac))' },
];

const MONTHLY_SERIES = [
  ...PLATFORM_SERIES,
  { key: 'manual', label: 'Manual', color: 'rgb(var(--color-pine))' },
];

const TIER_COLORS = {
  Beginner: 'rgb(var(--color-pine))',
  Intermediate: 'rgb(var(--color-cf))',
  Advanced: 'rgb(var(--color-live))',
  Open: 'rgb(var(--color-amber))',
};

function FrequencyTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const row = payload[0]?.payload;
  const hasSolved = typeof row?.solvedProblems === 'number' && row.solvedProblems > 0;
  const hasRatingDelta = typeof row?.ratingDelta === 'number';
  return (
    <div className="rounded-md border border-line bg-surface px-3 py-2 text-xs shadow-card">
      <p className="font-bold text-ink">{row?.label} <span className="font-normal text-muted">({row?.range})</span></p>
      <ul className="mt-1.5 space-y-1">
        {payload
          .filter((item) => item.dataKey !== 'total' && Number(item.value) > 0)
          .map((item) => (
            <li key={item.dataKey} className="flex items-center justify-between gap-4">
              <span className="inline-flex items-center gap-1.5 text-muted">
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: item.color }} aria-hidden="true" />
                {item.name}
              </span>
              <span className="font-semibold tabular-nums text-ink">{item.value}</span>
            </li>
          ))}
      </ul>
      <div className="mt-1.5 space-y-0.5 border-t border-line pt-1 tabular-nums">
        <p className="font-semibold text-ink">Total: {row?.total ?? 0}</p>
        {hasSolved && (
          <p className="text-muted">Problems solved: <strong className="font-semibold text-ink">{row.solvedProblems}</strong></p>
        )}
        {hasRatingDelta && (
          <p className={row.ratingDelta >= 0 ? 'text-pine-dark' : 'text-live'}>
            Rating change: {row.ratingDelta > 0 ? `+${row.ratingDelta}` : row.ratingDelta}
          </p>
        )}
      </div>
    </div>
  );
}

function DifficultyTooltip({ active, payload, total }) {
  if (!active || !payload?.length) return null;
  const item = payload[0]?.payload;
  const pct = total > 0 ? Math.round((item.count / total) * 100) : 0;
  return (
    <div className="rounded-md border border-line bg-surface px-3 py-2 text-xs shadow-card">
      <p className="font-bold text-ink">{item?.tier}</p>
      <p className="mt-0.5 tabular-nums text-muted">
        {item?.count} contest{item?.count === 1 ? '' : 's'} ({pct}%)
      </p>
    </div>
  );
}

const PLAT_ABBR = {
  codeforces: 'CF',
  leetcode: 'LC',
  codechef: 'CC',
  atcoder: 'AC',
  manual: 'Manual',
};

function formatSigned(val) {
  if (typeof val !== 'number') return '—';
  return val > 0 ? `+${val}` : String(val);
}

export default function ContestForecastCharts({ forecast, monthlyAchievement, loading }) {
  const [freqTab, setFreqTab] = useState('upcoming');

  if (loading && !forecast) {
    return (
      <section aria-label="Upcoming 30-day contest analytics" className="grid gap-4 lg:grid-cols-5">
        <div className="h-72 animate-pulse rounded-lg border border-line bg-surface p-4 lg:col-span-3" />
        <div className="h-72 animate-pulse rounded-lg border border-line bg-surface p-4 lg:col-span-2" />
      </section>
    );
  }

  if (!forecast) return null;

  const weekly = Array.isArray(forecast.weekly) ? forecast.weekly : [];
  const totalInMonth = forecast.totalInMonth ?? 0;
  const difficulty = (Array.isArray(forecast.difficulty) ? forecast.difficulty : []).filter((d) => d.count > 0);
  const diffTotal = difficulty.reduce((sum, d) => sum + d.count, 0);

  const monthly = Array.isArray(monthlyAchievement?.monthly) ? monthlyAchievement.monthly : [];
  const hasMonthlyData = Boolean(monthlyAchievement?.hasData);
  const thisMonthGiven = monthlyAchievement?.thisMonthContests ?? 0;
  const lastMonthGiven = monthlyAchievement?.lastMonthContests ?? 0;
  const totalGiven = monthlyAchievement?.totalContests ?? 0;
  const monthlyGoal = monthlyAchievement?.monthlyGoal || 4;
  const goalPct = Math.min(100, Math.round((thisMonthGiven / monthlyGoal) * 100));
  const delta = thisMonthGiven - lastMonthGiven;
  const achievementTier = monthlyAchievement?.tier || 'Warming up';
  const nextTierLabel = monthlyAchievement?.nextTierLabel || null;
  const contestsToNextTier = monthlyAchievement?.contestsToNextTier ?? 0;
  const activeStreak = monthlyAchievement?.activeStreakMonths ?? 0;
  const bestMonth = monthlyAchievement?.bestMonth || null;
  const platformTotals = Array.isArray(monthlyAchievement?.platformTotals) ? monthlyAchievement.platformTotals : [];
  const platformSummaryText = platformTotals
    .map((p) => `${PLAT_ABBR[p.platform] || p.label} ${p.count}`)
    .join(' · ');
  const perf = monthlyAchievement?.performance || {};
  const hasMonthRating = typeof perf.monthRatingDelta === 'number';
  const hasAvgSolved = typeof perf.avgProblemsSolved === 'number';
  const hasBestRank = typeof perf.bestRank === 'number';
  const latestRating = perf.latestRating || null;
  const hasAnyPerformanceLine = Boolean(
    latestRating || hasBestRank || (perf.totalRatedContests ?? 0) > 0
  );

  const showManualLegend = monthly.some((m) => (m.manual || 0) > 0);
  const activeSeries = freqTab === 'monthly' && showManualLegend ? MONTHLY_SERIES : PLATFORM_SERIES;
  const monthlyChartHasBars = monthly.some((m) => (m.total || 0) > 0);

  return (
    <section aria-label="Upcoming 30-day contest analytics" className="grid grid-cols-1 gap-4 lg:grid-cols-5">
      {/* Stacked bar chart: weekly contest frequency & monthly achievement */}
      <article className="flex min-w-0 flex-col rounded-lg border border-line bg-surface p-4 shadow-card lg:col-span-3">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <h2 className="text-base font-bold tracking-tight text-ink">Contest frequency</h2>
            <p className="text-xs text-muted">
              {freqTab === 'upcoming'
                ? 'Next 30 days by week and platform'
                : `Contests attended · ${monthlyAchievement?.currentMonthLabel || 'Last 4 months'}`}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
            <div className="inline-flex rounded-md border border-line bg-paper/50 p-0.5 text-xs font-semibold" role="group" aria-label="Contest frequency view">
              <button
                type="button"
                aria-pressed={freqTab === 'upcoming'}
                onClick={() => setFreqTab('upcoming')}
                className={`whitespace-nowrap shrink-0 rounded px-2.5 py-1.5 transition-colors sm:py-1 ${
                  freqTab === 'upcoming' ? 'bg-pine text-white' : 'text-muted hover:text-ink'
                }`}
              >
                Upcoming (30d)
              </button>
              <button
                type="button"
                aria-pressed={freqTab === 'monthly'}
                onClick={() => setFreqTab('monthly')}
                className={`whitespace-nowrap shrink-0 rounded px-2.5 py-1.5 transition-colors sm:py-1 ${
                  freqTab === 'monthly' ? 'bg-pine text-white' : 'text-muted hover:text-ink'
                }`}
              >
                Monthly given
              </button>
            </div>
            <span className="whitespace-nowrap text-xs font-semibold tabular-nums text-muted">
              {freqTab === 'upcoming'
                ? `${totalInMonth} scheduled`
                : `${thisMonthGiven} this month`}
            </span>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1.5 text-xs text-muted" aria-hidden="true">
          {activeSeries.map((s) => (
            <span key={s.key} className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: s.color }} />
              {s.label}
            </span>
          ))}
          {freqTab === 'monthly' && monthlyChartHasBars && (
            <span className="inline-flex items-center gap-1.5">
              <span className="h-0.5 w-3.5 rounded-full bg-pine" />
              Trend
            </span>
          )}
        </div>

        {freqTab === 'upcoming' ? (
          totalInMonth === 0 ? (
            <div className="flex h-48 items-center justify-center text-center text-sm text-muted">
              No contests scheduled in the next 30 days.
            </div>
          ) : (
            <div className="mt-2 h-48 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <BarChart data={weekly} margin={{ top: 8, right: 6, left: -24, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgb(var(--color-line))" />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: 'rgb(var(--color-muted))', fontSize: 12 }}
                    axisLine={{ stroke: 'rgb(var(--color-line))' }}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fill: 'rgb(var(--color-muted))', fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip content={<FrequencyTooltip />} cursor={{ fill: 'rgb(var(--color-line) / 0.35)' }} />
                  {PLATFORM_SERIES.map((s, idx) => (
                    <Bar
                      key={s.key}
                      dataKey={s.key}
                      name={s.label}
                      stackId="platforms"
                      fill={s.color}
                      radius={idx === PLATFORM_SERIES.length - 1 ? [4, 4, 0, 0] : [0, 0, 0, 0]}
                      maxBarSize={48}
                    />
                  ))}
                </BarChart>
              </ResponsiveContainer>
            </div>
          )
        ) : !hasMonthlyData ? (
          <div className="flex h-48 flex-col items-center justify-center gap-2 px-4 text-center text-sm text-muted">
            <p>No contest history synced yet. Connect your handles or import CSV/JSON to track monthly contests given.</p>
            <Link to="/analyst" className="text-xs font-semibold text-pine-dark hover:underline">
              Open AI Performance Analyst
            </Link>
          </div>
        ) : !monthlyChartHasBars ? (
          <div className="flex h-48 flex-col items-center justify-center gap-1 px-4 text-center text-sm text-muted">
            <p>No contests recorded in the last 4 months.</p>
            <p className="text-xs tabular-nums">{totalGiven} contests recorded all-time.</p>
          </div>
        ) : (
          <div className="mt-2 h-48 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <ComposedChart data={monthly} margin={{ top: 8, right: 6, left: -24, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgb(var(--color-line))" />
                <XAxis
                  dataKey="label"
                  tick={{ fill: 'rgb(var(--color-muted))', fontSize: 12 }}
                  axisLine={{ stroke: 'rgb(var(--color-line))' }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: 'rgb(var(--color-muted))', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip content={<FrequencyTooltip />} cursor={{ fill: 'rgb(var(--color-line) / 0.35)' }} />
                {activeSeries.map((s, idx) => (
                  <Bar
                    key={s.key}
                    dataKey={s.key}
                    name={s.label}
                    stackId="monthly"
                    fill={s.color}
                    radius={idx === activeSeries.length - 1 ? [4, 4, 0, 0] : [0, 0, 0, 0]}
                    maxBarSize={48}
                  />
                ))}
                <Line
                  type="monotone"
                  dataKey="total"
                  name="Total"
                  stroke="rgb(var(--color-pine-ink))"
                  strokeWidth={2}
                  strokeDasharray="4 3"
                  dot={{ r: 3, fill: 'rgb(var(--color-pine))', stroke: 'rgb(var(--color-surface))', strokeWidth: 1.5 }}
                  activeDot={{ r: 5, fill: 'rgb(var(--color-pine))', stroke: 'rgb(var(--color-surface))', strokeWidth: 2 }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        )}

        {/* Monthly achievement & performance summary footer */}
        <div className="mt-3 border-t border-line pt-3">
          {hasMonthlyData ? (
            <div className="space-y-3">
              {/* Achievement progress row */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-ink">
                    <span className="font-bold text-pine-dark">{achievementTier}</span>
                    <span className="text-muted" aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      <strong className="font-bold">{thisMonthGiven}</strong>/{monthlyGoal} contests this month
                    </span>
                    {monthlyAchievement?.isSimulated && (
                      <span className="text-amber">(Simulated)</span>
                    )}
                  </div>
                  <span className="tabular-nums text-muted">
                    {delta > 0 ? `+${delta} vs last month` : delta < 0 ? `${delta} vs last month` : 'Same as last month'}
                    {nextTierLabel && contestsToNextTier > 0 ? (
                      <>
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        <span>{contestsToNextTier} more for {nextTierLabel}</span>
                      </>
                    ) : null}
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-line" aria-hidden="true">
                  <div
                    className="h-full rounded-full bg-pine transition-all duration-300"
                    style={{ width: `${goalPct}%` }}
                  />
                </div>
              </div>

              {/* Compact hairline performance summary strip */}
              <div className="grid grid-cols-2 gap-x-4 gap-y-2.5 border-t border-line pt-3 sm:grid-cols-4">
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-muted">Total attended</p>
                  <p className="mt-0.5 text-base font-extrabold tabular-nums text-ink">{totalGiven}</p>
                  <p className="truncate text-[11px] tabular-nums text-muted">
                    {platformSummaryText || 'All-time recorded'}
                  </p>
                </div>

                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-muted">Active streak</p>
                  <p className="mt-0.5 text-base font-extrabold tabular-nums text-ink">
                    {activeStreak > 0 ? `${activeStreak} mo` : '—'}
                  </p>
                  <p className="truncate text-[11px] tabular-nums text-muted">
                    {bestMonth ? `Best: ${bestMonth.total} (${bestMonth.label})` : 'No peak month yet'}
                  </p>
                </div>

                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-muted">
                    {hasAvgSolved ? 'Avg solved' : 'Best rank'}
                  </p>
                  <p className="mt-0.5 text-base font-extrabold tabular-nums text-ink">
                    {hasAvgSolved
                      ? `${perf.avgProblemsSolved}/round`
                      : hasBestRank
                        ? `#${perf.bestRank.toLocaleString()}`
                        : '—'}
                  </p>
                  <p className="truncate text-[11px] tabular-nums text-muted">
                    {hasAvgSolved && typeof perf.totalProblemsSolved === 'number'
                      ? `${perf.totalProblemsSolved} solved total`
                      : hasBestRank
                        ? 'Across recorded rounds'
                        : 'Needs round logs'}
                  </p>
                </div>

                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-muted">Month rating Δ</p>
                  <p
                    className={`mt-0.5 text-base font-extrabold tabular-nums ${
                      hasMonthRating
                        ? perf.monthRatingDelta >= 0
                          ? 'text-pine-dark'
                          : 'text-live'
                        : 'text-ink'
                    }`}
                  >
                    {hasMonthRating ? formatSigned(perf.monthRatingDelta) : '—'}
                  </p>
                  <p className="truncate text-[11px] tabular-nums text-muted">
                    {perf.totalRatedContests > 0
                      ? `${perf.positiveRounds ?? 0}/${perf.totalRatedContests} positive`
                      : 'No rated rounds'}
                  </p>
                </div>
              </div>

              {/* Latest rating & full report link */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2.5 text-xs text-muted">
                {hasAnyPerformanceLine ? (
                  <p className="min-w-0 tabular-nums">
                    {latestRating && (
                      <span>
                        Latest rating:{' '}
                        <strong className="font-semibold text-ink">
                          {latestRating.label} {latestRating.rating}
                        </strong>
                        {typeof latestRating.change === 'number' && (
                          <span className={latestRating.change >= 0 ? 'ml-1 text-pine-dark' : 'ml-1 text-live'}>
                            ({formatSigned(latestRating.change)})
                          </span>
                        )}
                      </span>
                    )}
                    {latestRating && hasBestRank && <span className="mx-1.5" aria-hidden="true">·</span>}
                    {hasBestRank && (
                      <span>
                        Best rank <strong className="font-semibold text-ink">#{perf.bestRank.toLocaleString()}</strong>
                      </span>
                    )}
                  </p>
                ) : (
                  <span>Attendance tracked from synced contest history.</span>
                )}
                <Link to="/analyst" className="shrink-0 whitespace-nowrap font-semibold text-pine-dark hover:underline">
                  Full report
                </Link>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
              <span>Track monthly contests given, achievements, and performance summaries by syncing your handles.</span>
              <Link to="/analyst" className="shrink-0 whitespace-nowrap font-semibold text-pine-dark hover:underline">
                Sync history
              </Link>
            </div>
          )}
        </div>
      </article>

      {/* Donut chart: difficulty tier distribution */}
      <article className="flex min-w-0 flex-col rounded-lg border border-line bg-surface p-4 shadow-card lg:col-span-2">
        <div>
          <h2 className="text-base font-bold tracking-tight text-ink">Difficulty distribution</h2>
          <p className="text-xs text-muted">Estimated tiers from contest format &amp; title</p>
        </div>

        {diffTotal === 0 ? (
          <div className="flex h-48 items-center justify-center text-center text-sm text-muted">
            No difficulty data available yet.
          </div>
        ) : (
          <div className="mt-3 flex flex-1 flex-col items-center gap-4 sm:flex-row lg:flex-col xl:flex-row">
            <div className="relative h-40 w-40 shrink-0 sm:h-44 sm:w-44">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <PieChart>
                  <Pie
                    data={difficulty}
                    dataKey="count"
                    nameKey="tier"
                    innerRadius={44}
                    outerRadius={68}
                    paddingAngle={2}
                    stroke="rgb(var(--color-surface))"
                    strokeWidth={2}
                  >
                    {difficulty.map((entry) => (
                      <Cell key={entry.tier} fill={TIER_COLORS[entry.tier] || 'rgb(var(--color-muted))'} />
                    ))}
                  </Pie>
                  <Tooltip content={<DifficultyTooltip total={diffTotal} />} />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-xl font-extrabold tabular-nums text-ink">{diffTotal}</span>
                <span className="text-[11px] font-medium text-muted">contests</span>
              </div>
            </div>

            <ul className="w-full space-y-2 text-sm">
              {difficulty.map((d) => {
                const pct = Math.round((d.count / diffTotal) * 100);
                return (
                  <li key={d.tier} className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-ink">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: TIER_COLORS[d.tier] || 'rgb(var(--color-muted))' }}
                        aria-hidden="true"
                      />
                      <span className="font-medium">{d.tier}</span>
                    </span>
                    <span className="tabular-nums text-xs text-muted">
                      <strong className="font-semibold text-ink">{d.count}</strong> · {pct}%
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </article>
    </section>
  );
}
