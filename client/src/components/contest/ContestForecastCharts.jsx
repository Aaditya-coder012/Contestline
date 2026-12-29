import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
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

const TIER_COLORS = {
  Beginner: 'rgb(var(--color-pine))',
  Intermediate: 'rgb(var(--color-cf))',
  Advanced: 'rgb(var(--color-live))',
  Open: 'rgb(var(--color-amber))',
};

function FrequencyTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const row = payload[0]?.payload;
  return (
    <div className="rounded-md border border-line bg-surface px-3 py-2 text-xs shadow-card">
      <p className="font-bold text-ink">{row?.label} <span className="font-normal text-muted">({row?.range})</span></p>
      <ul className="mt-1.5 space-y-1">
        {payload
          .filter((item) => Number(item.value) > 0)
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
      <p className="mt-1.5 border-t border-line pt-1 font-semibold tabular-nums text-ink">
        Total: {row?.total ?? 0}
      </p>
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

export default function ContestForecastCharts({ forecast, loading }) {
  if (loading && !forecast) {
    return (
      <section aria-label="Upcoming 30-day contest analytics" className="grid gap-4 lg:grid-cols-5">
        <div className="h-64 animate-pulse rounded-lg border border-line bg-surface p-4 lg:col-span-3" />
        <div className="h-64 animate-pulse rounded-lg border border-line bg-surface p-4 lg:col-span-2" />
      </section>
    );
  }

  if (!forecast) return null;

  const weekly = Array.isArray(forecast.weekly) ? forecast.weekly : [];
  const totalInMonth = forecast.totalInMonth ?? 0;
  const difficulty = (Array.isArray(forecast.difficulty) ? forecast.difficulty : []).filter((d) => d.count > 0);
  const diffTotal = difficulty.reduce((sum, d) => sum + d.count, 0);

  return (
    <section aria-label="Upcoming 30-day contest analytics" className="grid gap-4 lg:grid-cols-5">
      {/* Stacked bar chart: weekly contest frequency by platform */}
      <article className="flex flex-col rounded-lg border border-line bg-surface p-4 shadow-card lg:col-span-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="text-base font-bold tracking-tight text-ink">Contest frequency</h2>
            <p className="text-xs text-muted">Next 30 days by week and platform</p>
          </div>
          <span className="text-xs font-semibold tabular-nums text-muted">
            {totalInMonth} scheduled
          </span>
        </div>

        <div className="mt-3 flex flex-wrap gap-3 text-xs text-muted" aria-hidden="true">
          {PLATFORM_SERIES.map((s) => (
            <span key={s.key} className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: s.color }} />
              {s.label}
            </span>
          ))}
        </div>

        {totalInMonth === 0 ? (
          <div className="flex h-48 items-center justify-center text-sm text-muted">
            No contests scheduled in the next 30 days.
          </div>
        ) : (
          <div className="mt-2 h-48 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart data={weekly} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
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
        )}
      </article>

      {/* Donut chart: difficulty tier distribution */}
      <article className="flex flex-col rounded-lg border border-line bg-surface p-4 shadow-card lg:col-span-2">
        <div>
          <h2 className="text-base font-bold tracking-tight text-ink">Difficulty distribution</h2>
          <p className="text-xs text-muted">Estimated tiers from contest format &amp; title</p>
        </div>

        {diffTotal === 0 ? (
          <div className="flex h-48 items-center justify-center text-sm text-muted">
            No difficulty data available yet.
          </div>
        ) : (
          <div className="mt-3 flex flex-1 flex-col items-center gap-4 sm:flex-row lg:flex-col xl:flex-row">
            <div className="relative h-44 w-44 shrink-0">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <PieChart>
                  <Pie
                    data={difficulty}
                    dataKey="count"
                    nameKey="tier"
                    innerRadius={48}
                    outerRadius={72}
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
