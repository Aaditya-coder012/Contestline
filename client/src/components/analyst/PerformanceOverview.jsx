import { useState } from 'react';
import {
  ActivityTrendChart,
  ContestFrequencyTrendChart,
  RatingTrajectoryChart,
} from './StatisticsCharts.jsx';

const RANGE_OPTIONS = [
  ['7d', '7D'],
  ['30d', '30D'],
  ['90d', '90D'],
  ['6m', '6M'],
  ['all', 'All time'],
];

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
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-5">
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
        <div className="rounded-lg border border-line bg-surface p-4 shadow-card sm:p-5">
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="font-bold">Platform-Wise Statistics</h3>
            <span className="text-xs text-muted">
              Each platform&apos;s metrics &amp; ratings are reported separately on its own native scale.
            </span>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {platformBreakdown.map((p) => (
              <div key={p.platform} className="min-w-0 rounded-md border border-line bg-paper/40 p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h4 className="font-bold text-ink">{p.label}</h4>
                    <p className="break-all text-xs text-muted">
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

      {/* Interactive Rating Trajectory + Contest Frequency Trends */}
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="min-w-0 rounded-lg border border-line bg-surface p-4 shadow-card sm:p-5">
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="font-bold">Rating Progression</h3>
            <span className="text-xs text-muted">Hover points for details</span>
          </div>
          <RatingTrajectoryChart points={analytics?.ratingProgression} onLoadDemo={onLoadDemo} demoBusy={demoBusy} />
        </div>

        <div className="min-w-0 rounded-lg border border-line bg-surface p-4 shadow-card sm:p-5">
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="font-bold">Monthly Contest Frequency</h3>
            <span className="text-xs text-muted">Contests attended &amp; momentum</span>
          </div>
          <ContestFrequencyTrendChart points={analytics?.ratingProgression} range={activeRange} />
        </div>
      </div>

      {/* Activity & Acceptance Trend with Time-Range Filter */}
      <div className="min-w-0 rounded-lg border border-line bg-surface p-4 shadow-card sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-bold">Activity &amp; Acceptance Trend</h3>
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
                className={`whitespace-nowrap rounded border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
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

        <ActivityTrendChart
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

      {/* Difficulty Breakdown & Transition Bottleneck */}
      <div className="rounded-lg border border-line bg-surface p-4 shadow-card sm:p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="font-bold">Difficulty Distribution & Accuracy</h3>
          {analytics?.difficultyTransition && (
            <p className="text-xs font-semibold text-amber">
              Bottleneck detected: {analytics.difficultyTransition}
            </p>
          )}
        </div>
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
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
