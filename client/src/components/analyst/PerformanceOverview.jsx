import { useState } from 'react';
import Button from '../common/Button.jsx';

const PLATFORM_META = {
  codeforces: { stroke: 'rgb(var(--color-cf))', label: 'Codeforces' },
  leetcode: { stroke: 'rgb(var(--color-lc))', label: 'LeetCode' },
  codechef: { stroke: 'rgb(var(--color-cc))', label: 'CodeChef' },
  atcoder: { stroke: 'rgb(var(--color-ac))', label: 'AtCoder' },
  manual: { stroke: 'rgb(var(--color-pine))', label: 'Manual Import' },
};

const RANGE_OPTIONS = [
  ['7d', '7D'],
  ['30d', '30D'],
  ['90d', '90D'],
  ['6m', '6M'],
  ['all', 'All time'],
];

function RatingProgressionChart({ points, onLoadDemo, demoBusy }) {
  const valid = (points || [])
    .filter((p) => typeof p.newRating === 'number')
    .sort((a, b) => new Date(a.date) - new Date(b.date));
  const [selectedIdx, setSelectedIdx] = useState(null);

  if (valid.length === 0) {
    return (
      <div className="flex h-48 flex-col items-center justify-center gap-3 rounded-md border border-dashed border-line bg-paper/40 p-4 text-center text-sm text-muted">
        <p>Rating progression unavailable. Sync a handle with rated contests, import contest history, or preview offline simulated stats.</p>
        {onLoadDemo && (
          <Button variant="secondary" size="sm" onClick={onLoadDemo} disabled={demoBusy}>
            {demoBusy ? 'Loading…' : 'Preview Simulated Offline Charts'}
          </Button>
        )}
      </div>
    );
  }

  const w = 520;
  const h = 190;
  const padX = 42;
  const padY = 20;
  const ratings = valid.map((p) => p.newRating);
  const minR = Math.min(...ratings) - 50;
  const maxR = Math.max(...ratings) + 50;
  const span = Math.max(100, maxR - minR);

  const coords = valid.map((p, idx) => {
    const x = valid.length === 1 ? w / 2 : padX + (idx / (valid.length - 1)) * (w - padX * 2);
    const y = h - padY - ((p.newRating - minR) / span) * (h - padY * 2);
    return { ...p, x, y, idx };
  });

  // Group polylines per platform so different rating scales do not bridge into one line.
  const seriesByPlatform = Object.keys(PLATFORM_META)
    .map((platform) => ({
      platform,
      ...(PLATFORM_META[platform] || { stroke: 'rgb(var(--color-pine))', label: platform }),
      points: coords.filter((c) => c.platform === platform),
    }))
    .filter((s) => s.points.length > 0);

  const active = selectedIdx !== null && coords[selectedIdx] ? coords[selectedIdx] : coords[coords.length - 1];

  return (
    <div>
      {seriesByPlatform.length > 0 && (
        <div className="mb-2 flex flex-wrap gap-3 text-[11px] font-semibold text-muted" aria-label="Platform rating series">
          {seriesByPlatform.map((s) => (
            <span key={s.platform} className="inline-flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ backgroundColor: s.stroke }} />
              {s.label}
            </span>
          ))}
        </div>
      )}

      <svg viewBox={`0 0 ${w} ${h}`} className="w-full overflow-visible" role="img" aria-label="Contest rating progression">
        {[0, 0.5, 1].map((t) => {
          const y = h - padY - t * (h - padY * 2);
          const val = Math.round(minR + t * span);
          return (
            <g key={t}>
              <line x1={padX} y1={y} x2={w - 10} y2={y} stroke="rgb(var(--color-line))" strokeDasharray="3 3" />
              <text x={4} y={y + 4} fontSize="10" fill="rgb(var(--color-muted))" className="tabular">{val}</text>
            </g>
          );
        })}
        {seriesByPlatform.map((s) =>
          s.points.length > 1 ? (
            <polyline
              key={s.platform}
              fill="none"
              stroke={s.stroke}
              strokeWidth="2.2"
              strokeLinejoin="round"
              points={s.points.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ')}
            />
          ) : null
        )}
        {coords.map((c) => (
          <circle
            key={`${c.platform}-${c.externalId}-${c.idx}`}
            cx={c.x}
            cy={c.y}
            r={selectedIdx === c.idx ? 5.5 : 3.8}
            fill={PLATFORM_META[c.platform]?.stroke || 'rgb(var(--color-pine))'}
            stroke="rgb(var(--color-surface))"
            strokeWidth="1.5"
            className="cursor-pointer"
            onMouseEnter={() => setSelectedIdx(c.idx)}
            onClick={() => setSelectedIdx(c.idx)}
          />
        ))}
      </svg>

      {active && (
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2 text-xs text-muted">
          <span className="font-semibold text-ink">{active.contestName} ({active.platform})</span>
          <span className="tabular">
            Rating: <strong className="text-ink">{active.newRating}</strong>
            {typeof active.ratingChange === 'number' && (
              <span className={active.ratingChange >= 0 ? 'ml-1.5 text-pine-dark' : 'ml-1.5 text-live'}>
                ({active.ratingChange >= 0 ? `+${active.ratingChange}` : active.ratingChange})
              </span>
            )}
            {active.rank ? ` · Rank #${active.rank}` : ''}
          </span>
        </div>
      )}
    </div>
  );
}

function formatPeriodLabel(period) {
  const s = String(period || '');
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s.slice(5);
  if (/^\d{4}-\d{2}$/.test(s)) return s.slice(2);
  return s;
}

function AcceptanceChart({ buckets, mode = 'verified', canExpandToAll = false, onShowAll }) {
  if (!buckets || buckets.length === 0) {
    return (
      <div className="flex h-48 flex-col items-center justify-center gap-2 rounded-md border border-dashed border-line bg-paper/40 p-4 text-center text-sm text-muted">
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
  const maxCount = isCountMode ? Math.max(1, ...buckets.map((b) => Number(b.count) || 0)) : 100;

  return (
    <div className="flex h-48 items-end gap-2 pt-4" role="img" aria-label="Activity and acceptance trend chart">
      {buckets.map((b) => {
        if (isCountMode) {
          const val = Number(b.count) || 0;
          const pct = Math.max(6, Math.round((val / maxCount) * 100));
          const unit =
            mode === 'submissions' ? 'submissions' : mode === 'recent-ac' ? 'AC solves' : val === 1 ? 'contest' : 'contests';
          return (
            <div key={b.period} className="flex flex-1 flex-col items-center gap-1.5">
              <span className="text-[11px] font-semibold text-ink tabular">{val}</span>
              <div className="flex h-32 w-full max-w-[34px] items-end rounded-t bg-paper">
                <div
                  className="w-full rounded-t bg-pine transition-all"
                  style={{ height: `${pct}%` }}
                  title={`${b.period}: ${val} ${unit}`}
                />
              </div>
              <span className="text-[10px] text-muted tabular">{formatPeriodLabel(b.period)}</span>
            </div>
          );
        }

        const hasRate = b.successRate !== null && b.successRate !== undefined;
        const pct = hasRate ? b.successRate : 0;
        return (
          <div key={b.period} className="flex flex-1 flex-col items-center gap-1.5">
            <span className="text-[11px] font-semibold text-ink tabular">{hasRate ? `${pct}%` : '—'}</span>
            <div className="flex h-32 w-full max-w-[34px] items-end rounded-t bg-paper">
              <div
                className="w-full rounded-t bg-pine transition-all"
                style={{ height: `${hasRate ? Math.max(4, pct) : 4}%`, opacity: hasRate ? 1 : 0.3 }}
                title={`${b.period}: ${b.solved}/${b.attempted} (${hasRate ? `${pct}%` : 'N/A'})`}
              />
            </div>
            <span className="text-[10px] text-muted tabular">{formatPeriodLabel(b.period)}</span>
          </div>
        );
      })}
    </div>
  );
}

export default function PerformanceOverview({
  analytics,
  timeRange: controlledRange,
  onTimeRangeChange,
  onLoadDemo,
  demoBusy,
}) {
  const [localRange, setLocalRange] = useState('all');
  const activeRange = controlledRange || localRange;
  const handleRangeChange = (r) => {
    setLocalRange(r);
    if (onTimeRangeChange) onTimeRangeChange(r);
  };

  const overall = analytics?.overall || {};
  const avail = analytics?.dataAvailability || {};
  const rvh = overall.recentVsHistorical || {};
  const diffRows = analytics?.difficultyAnalysis || [];
  const platformBreakdown = analytics?.platformBreakdown || [];
  const activeTrend = analytics?.trendsByRange?.[activeRange] || null;
  const allTrend = analytics?.trendsByRange?.all || null;
  const activityBuckets = activeTrend?.activityBuckets || activeTrend?.monthlyActivity || analytics?.acceptanceOverTime || [];
  const activityMode = activeTrend?.activityMode || (activityBuckets.length > 0 ? 'verified' : 'none');
  const canExpandToAll =
    activeRange !== 'all' &&
    activityBuckets.length === 0 &&
    ((allTrend?.activityBuckets || allTrend?.monthlyActivity || []).length > 0);
  const practiceConsistency = overall.practiceConsistency || {};

  const fmtPct = (v) => (v === null || v === undefined ? 'Unavailable' : `${v}%`);
  const fmtNum = (v) => (v === null || v === undefined ? 'Unavailable' : v);

  const uniqueSolvedValue = !avail.hasProblemData
    ? '—'
    : avail.hasAttemptVerdictData
      ? `${overall.totalProblemsSolved} / ${overall.totalProblemsAttempted}`
      : `${overall.totalProblemsSolved} solved`;

  const uniqueSolvedCaption = !avail.hasProblemData
    ? 'No problem-level logs synced yet'
    : avail.hasProfileTotals
      ? 'Includes profile totals across synced platforms'
      : avail.hasAttemptVerdictData
        ? 'Deduplicated solved / attempted'
        : 'Attempt rate unavailable (AC-only feed)';

  return (
    <section id="overview" className="space-y-5" aria-labelledby="overview-heading">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 id="overview-heading" className="text-xl font-extrabold tracking-tight">Performance Overview</h2>
          <p className="text-sm text-muted">
            Deterministic multi-platform statistics calculated directly from your synced and imported records.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-muted">
          {analytics?.comfortableDifficulty && (
            <span className="text-pine-dark">Comfortable Tier: {analytics.comfortableDifficulty}</span>
          )}
          {overall.highestDifficultySolved?.summary && (
            <span>· Peak Solved: <strong className="text-ink">{overall.highestDifficultySolved.summary}</strong></span>
          )}
          {overall.mostPracticedTopic?.topic && (
            <span>· Most Practiced: <strong className="text-ink">{overall.mostPracticedTopic.topic}</strong></span>
          )}
        </div>
      </div>

      {/* Primary KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-lg border border-line bg-surface p-4 shadow-card">
          <p className="text-xs font-semibold text-muted">Unique Problems Solved</p>
          <p className="mt-1 text-2xl font-extrabold tabular">{uniqueSolvedValue}</p>
          <p className="mt-1 text-xs text-muted">{uniqueSolvedCaption}</p>
        </div>

        <div className="rounded-lg border border-line bg-surface p-4 shadow-card">
          <p className="text-xs font-semibold text-muted">Submissions & Acceptance</p>
          <p className="mt-1 text-2xl font-extrabold tabular">
            {overall.overallAcceptanceRate !== null && overall.overallAcceptanceRate !== undefined
              ? `${overall.overallAcceptanceRate}%`
              : avail.hasAttemptVerdictData ? '0%' : 'Unavailable'}
          </p>
          <p className="mt-1 text-xs text-muted tabular">
            {overall.totalSubmissions > 0
              ? `${overall.acceptedSubmissions} AC / ${overall.totalSubmissions} total (${overall.unsuccessfulSubmissions} failed)`
              : 'Requires attempt/verdict logs'}
          </p>
        </div>

        <div className="rounded-lg border border-line bg-surface p-4 shadow-card">
          <p className="text-xs font-semibold text-muted">Problem Solve Rate</p>
          <p className="mt-1 text-2xl font-extrabold tabular">{fmtPct(overall.overallSuccessRate)}</p>
          <p className="mt-1 text-xs text-muted">
            {rvh.accuracyTrend && rvh.accuracyTrend !== 'Insufficient Data'
              ? `30d Trend: ${rvh.accuracyTrend}`
              : 'Recent vs prior: Insufficient Data'}
          </p>
        </div>

        <div className="rounded-lg border border-line bg-surface p-4 shadow-card">
          <p className="text-xs font-semibold text-muted">Contests Participated</p>
          <p className="mt-1 text-2xl font-extrabold tabular">{avail.hasContestData ? overall.totalContests : '—'}</p>
          <p className="mt-1 text-xs text-muted tabular">
            {overall.consistency?.label && overall.consistency.label !== 'Insufficient Data'
              ? `Consistency: ${overall.consistency.label}`
              : 'Need 3+ rated contests'}
            {overall.averageProblemsSolvedPerContest !== null && overall.averageProblemsSolvedPerContest !== undefined
              ? ` · Avg ${fmtNum(overall.averageProblemsSolvedPerContest)}/round`
              : ''}
          </p>
        </div>

        <div className="rounded-lg border border-line bg-surface p-4 shadow-card">
          <p className="text-xs font-semibold text-muted">Practice Consistency</p>
          <p className="mt-1 text-2xl font-extrabold tabular">
            {practiceConsistency.activeDaysLast30d ? `${practiceConsistency.activeDaysLast30d}d / 30d` : '—'}
          </p>
          <p className="mt-1 text-xs text-muted tabular">
            {practiceConsistency.totalActiveDays
              ? `${practiceConsistency.totalActiveDays} active days · ${practiceConsistency.totalActiveWeeks} weeks`
              : 'Timestamped solves needed'}
          </p>
        </div>
      </div>

      {/* Platform-Wise Statistics (Never merges distinct rating scales) */}
      {platformBreakdown.length > 0 && (
        <div className="rounded-lg border border-line bg-surface p-5 shadow-card">
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="font-bold">Platform-Wise Statistics</h3>
            <span className="text-xs text-muted">
              Each platform&apos;s metrics &amp; ratings are reported separately on its own native scale.
            </span>
          </div>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {platformBreakdown.map((p) => (
              <div key={p.platform} className="rounded-md border border-line bg-paper/40 p-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h4 className="font-bold text-ink">{p.label}</h4>
                    <p className="text-xs text-muted">
                      {p.handle ? `@${p.handle}` : 'Not connected'}
                      {p.rankTitle ? ` · ${p.rankTitle}` : ''}
                    </p>
                  </div>
                  <div className="text-right tabular">
                    <p className="text-lg font-extrabold text-ink">
                      {typeof p.currentRating === 'number' ? p.currentRating : 'Unrated'}
                    </p>
                    {typeof p.latestRatingChange === 'number' ? (
                      <p className={`text-xs font-semibold ${p.latestRatingChange >= 0 ? 'text-pine-dark' : 'text-live'}`}>
                        {p.latestRatingChange >= 0 ? `+${p.latestRatingChange}` : p.latestRatingChange} last round
                      </p>
                    ) : typeof p.topPercentage === 'number' ? (
                      <p className="text-xs text-muted">Top {p.topPercentage}%</p>
                    ) : null}
                    {typeof p.maxRating === 'number' && (
                      <p className="text-[11px] text-muted">Peak {p.maxRating}</p>
                    )}
                    {typeof p.globalRanking === 'number' && (
                      <p className="text-[11px] text-muted">Rank #{p.globalRanking.toLocaleString()}</p>
                    )}
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-3 gap-2 border-t border-line pt-3 text-xs tabular">
                  <div>
                    <span className="block text-muted">Solved</span>
                    <strong className="text-sm text-ink">{p.uniqueSolved}</strong>
                    {p.uniqueAttempted > 0 && <span className="text-muted">/{p.uniqueAttempted}</span>}
                  </div>
                  <div>
                    <span className="block text-muted">Contests</span>
                    <strong className="text-sm text-ink">{p.contestsCount}</strong>
                  </div>
                  <div>
                    <span className="block text-muted">Solve Rate</span>
                    <strong className="text-sm text-ink">{p.successRate !== null ? `${p.successRate}%` : '—'}</strong>
                  </div>
                </div>

                {p.ratingBands?.length > 0 ? (
                  <div className="mt-3 border-t border-line pt-2.5 text-[11px] text-muted tabular">
                    <p className="mb-1 font-semibold text-ink">Codeforces Rating Bands</p>
                    <div className="grid grid-cols-2 gap-x-3 gap-y-1">
                      {p.ratingBands.map((b) => (
                        <div key={b.band} className="flex justify-between">
                          <span>{b.band}</span>
                          <span className="font-semibold text-ink">{b.solved}/{b.attempted}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : p.difficultyTotals && (p.difficultyTotals.Easy || p.difficultyTotals.Medium || p.difficultyTotals.Hard) ? (
                  <div className="mt-3 border-t border-line pt-2.5 text-[11px] text-muted tabular">
                    <p className="mb-0.5 font-semibold text-ink">All-time Solved Totals</p>
                    {['Easy', 'Medium', 'Hard']
                      .map((tier) => {
                        const row = p.difficultyTotals[tier];
                        const count = row?.count ?? 0;
                        const attempted = row?.attempted;
                        return attempted ? `${tier} ${count}/${attempted}` : `${tier} ${count}`;
                      })
                      .join(' · ')}
                  </div>
                ) : (
                  <div className="mt-3 border-t border-line pt-2.5 text-[11px] text-muted tabular">
                    Easy {p.difficultyDistribution?.Easy?.solved || 0} · Medium {p.difficultyDistribution?.Medium?.solved || 0} · Hard {p.difficultyDistribution?.Hard?.solved || 0}
                    {p.highestDifficultySolved ? ` · Peak: ${p.highestDifficultySolved}` : ''}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Charts + Time-Range Trend Filter */}
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="rounded-lg border border-line bg-surface p-5 shadow-card">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-bold">Rating Progression</h3>
            <span className="text-xs text-muted">Click or hover points</span>
          </div>
          <RatingProgressionChart points={analytics?.ratingProgression} onLoadDemo={onLoadDemo} demoBusy={demoBusy} />
        </div>

        <div className="rounded-lg border border-line bg-surface p-5 shadow-card">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-bold">Activity & Acceptance Trend</h3>
              <p className="text-xs text-muted tabular">
                {!activeTrend
                  ? 'Unique solved / attempted'
                  : activityMode === 'verified'
                    ? `${activeTrend.problemsSolved}/${activeTrend.problemsAttempted} solved (${activeTrend.acceptanceRate !== null && activeTrend.acceptanceRate !== undefined ? `${activeTrend.acceptanceRate}%` : 'rate N/A'}) · ${activeTrend.contestsCount} contests`
                    : activityMode === 'submissions'
                      ? `${activeTrend.activitySummary?.totalSubmissions ?? 0} submissions across ${activeTrend.activitySummary?.activeDays ?? 0} active days · ${activeTrend.contestsCount} contests`
                      : activityMode === 'contest-problems'
                        ? `Contest problems: ${activeTrend.activitySummary?.solved ?? 0}/${activeTrend.activitySummary?.attempted ?? 0}${activeTrend.activitySummary?.successRate !== null && activeTrend.activitySummary?.successRate !== undefined ? ` (${activeTrend.activitySummary.successRate}%)` : ''} · ${activeTrend.contestsCount} contests`
                        : activityMode === 'recent-ac'
                          ? `${activeTrend.activitySummary?.solved ?? activeTrend.problemsSolved} recent AC solves (attempt rate unavailable) · ${activeTrend.contestsCount} contests`
                          : activityMode === 'contests'
                            ? `${activeTrend.contestsCount} contests participated (per-problem trend unavailable)`
                            : activeTrend.problemsAttempted > 0
                              ? `${activeTrend.problemsSolved}/${activeTrend.problemsAttempted} solved · ${activeTrend.contestsCount} contests`
                              : `${activeTrend.problemsSolved} solved (AC-only feed) · ${activeTrend.contestsCount} contests`}
              </p>
            </div>
            <div className="flex flex-wrap gap-1" role="group" aria-label="Trend time range">
              {RANGE_OPTIONS.map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => handleRangeChange(key)}
                  aria-pressed={activeRange === key}
                  className={`whitespace-nowrap rounded border px-2 py-1 text-[11px] font-semibold transition-colors ${
                    activeRange === key
                      ? 'border-pine bg-pine text-white'
                      : 'border-line bg-paper/50 text-muted hover:text-ink'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <AcceptanceChart
            buckets={activityBuckets}
            mode={activityMode}
            canExpandToAll={canExpandToAll}
            onShowAll={() => handleRangeChange('all')}
          />

          {activeTrend && (activeTrend.improvingTopics?.length > 0 || activeTrend.decliningTopics?.length > 0) && (
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 border-t border-line pt-2.5 text-xs text-muted">
              {activeTrend.improvingTopics?.length > 0 && (
                <span>
                  <strong className="text-pine-dark">Improving:</strong> {activeTrend.improvingTopics.join(', ')}
                </span>
              )}
              {activeTrend.decliningTopics?.length > 0 && (
                <span>
                  <strong className="text-live">Declining:</strong> {activeTrend.decliningTopics.join(', ')}
                </span>
              )}
              {activeTrend.stagnantTopics?.length > 0 && (
                <span>
                  <strong className="text-ink">Stagnant:</strong> {activeTrend.stagnantTopics.join(', ')}
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Difficulty Breakdown & Transition Bottleneck */}
      <div className="rounded-lg border border-line bg-surface p-5 shadow-card">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="font-bold">Difficulty Distribution & Accuracy</h3>
          {analytics?.difficultyTransition && (
            <p className="text-xs font-semibold text-amber">
              Bottleneck detected: {analytics.difficultyTransition}
            </p>
          )}
        </div>
        <div className="mt-3 grid gap-4 sm:grid-cols-4">
          {diffRows.map((d) => (
            <div key={d.tier} className="rounded-md border border-line bg-paper/40 p-3">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span>{d.tier}</span>
                <span className="tabular">{d.successRate !== null ? `${d.successRate}%` : 'No data'}</span>
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-line">
                <div
                  className="h-full bg-pine"
                  style={{ width: `${d.successRate ?? 0}%` }}
                />
              </div>
              <p className="mt-1.5 text-xs text-muted tabular">
                {d.solved} solved / {d.attempted} attempted
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
