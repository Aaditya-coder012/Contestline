import { useEffect, useState } from 'react';
import Button from '../common/Button.jsx';

const PRIORITY_STYLE = {
  High: 'text-live font-bold',
  Medium: 'text-amber font-bold',
  Low: 'text-pine-dark font-semibold',
};

const safeHref = (url) => (typeof url === 'string' && /^https?:\/\//i.test(url) ? url : '#');

export default function ActionRoadmap({
  latestReport,
  reportStale,
  hasAnyData,
  generating,
  offlineMode,
  onGenerate,
  onToggleTask,
  upcomingContests = [],
  recommendedProblems = [],
}) {
  const [dailyMinutes, setDailyMinutes] = useState(latestReport?.dailyMinutes || 90);
  const [activeTab, setActiveTab] = useState('7Days');
  const [localError, setLocalError] = useState(null);

  useEffect(() => {
    if (latestReport?.dailyMinutes) {
      setDailyMinutes(latestReport.dailyMinutes);
    }
  }, [latestReport?.dailyMinutes]);

  const ai = latestReport?.aiReport || null;
  const plan = ai?.studyPlan?.[activeTab] || [];
  const isFallbackEngine = Boolean(latestReport?.isFallback || offlineMode);

  const completedCount = plan.filter((s) => Boolean(s.completed)).length;

  const handleGenerate = async () => {
    setLocalError(null);
    try {
      await onGenerate({ dailyMinutes, force: Boolean(ai) });
    } catch (err) {
      setLocalError(err?.message || 'Could not generate AI report.');
    }
  };

  return (
    <section id="roadmap" className="space-y-5" aria-labelledby="roadmap-heading">
      {/* Verified Recommended Practice Problems */}
      {recommendedProblems.length > 0 && (
        <div className="rounded-lg border border-line bg-surface p-4 shadow-card sm:p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h3 className="text-lg font-extrabold tracking-tight">Verified Recommended Problems</h3>
              <p className="text-xs text-muted">
                Curated problems matching your high-priority gaps, difficulty progression, and unpracticed topics — excluding already solved items.
              </p>
            </div>
          </div>

          <div className="mt-3 grid gap-3 md:grid-cols-2">
            {recommendedProblems.map((p) => (
              <div
                key={`${p.platform}-${p.name}-${p.url}`}
                className="flex min-w-0 flex-col justify-between rounded-md border border-line bg-paper/40 p-3.5"
              >
                <div className="min-w-0">
                  <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between sm:gap-2">
                    <a
                      href={safeHref(p.url)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="break-words font-bold text-pine-dark hover:underline"
                    >
                      {p.name}
                    </a>
                    <span className="shrink-0 text-[11px] font-semibold text-muted">
                      {p.platform} · {p.difficulty}
                      {p.isRevision ? ' · Revision' : ''}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-muted">
                    Topics: {p.topics?.join(', ')}
                  </p>
                  <p className="mt-1.5 text-xs text-ink">{p.reason}</p>
                </div>
                <div className="mt-2.5 flex items-center justify-between border-t border-line pt-2 text-[11px]">
                  <span className="font-semibold text-muted">{p.priority}</span>
                  <a
                    href={safeHref(p.url)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-pine-dark hover:underline"
                  >
                    Open problem &rarr;
                  </a>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Study Roadmap Card */}
      <div className="rounded-lg border border-line bg-surface p-4 shadow-card sm:p-5">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 id="roadmap-heading" className="text-xl font-extrabold tracking-tight">AI Insights & Personalized Study Roadmap</h2>
              {isFallbackEngine && (
                <span className="rounded border border-line bg-paper px-2 py-0.5 text-[11px] font-semibold text-muted">
                  Offline Deterministic Engine
                </span>
              )}
            </div>
            <p className="text-sm text-muted">
              Personalized topic priorities, contest readiness, and a trackable 7 / 14 / 30-day study plan.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <label htmlFor="daily-minutes" className="text-xs font-semibold text-muted">
              Daily prep:
            </label>
            <select
              id="daily-minutes"
              value={dailyMinutes}
              onChange={(e) => setDailyMinutes(Number(e.target.value))}
              className="rounded-md border border-line bg-paper/50 px-2.5 py-1.5 text-sm tabular"
            >
              {[30, 60, 90, 120, 180].map((m) => (
                <option key={m} value={m}>{m} mins/day</option>
              ))}
            </select>
            <Button
              onClick={handleGenerate}
              disabled={generating || !hasAnyData}
            >
              {generating ? 'Analyzing…' : ai ? 'Regenerate AI Report' : 'Generate AI Report'}
            </Button>
          </div>
        </div>

        {localError && (
          <p role="alert" className="mt-3 rounded-md border border-live/30 bg-amber-soft px-3 py-2 text-sm text-live">
            {localError}
          </p>
        )}

        {reportStale && (
          <p className="mt-3 rounded-md bg-amber-soft px-3 py-2 text-xs font-medium text-amber">
            New platform or manual history was synced since your last AI report. Regenerate to include your latest submissions.
          </p>
        )}

        {!ai ? (
          <div className="mt-5 rounded-md border border-dashed border-line bg-paper/40 p-6 text-center">
            <p className="font-bold text-ink">
              {hasAnyData ? 'Ready to generate your AI Performance Report' : 'Sync handles, import history, or load simulated data first'}
            </p>
            <p className="mx-auto mt-1 max-w-lg text-sm text-muted">
              {hasAnyData
                ? 'Click "Generate AI Report" above to build prioritized strengths, weak topic strategies, and a trackable 7/14/30-day roadmap.'
                : 'Once at least one contest or problem record is loaded, Contestline builds a personalized strategy.'}
            </p>
          </div>
        ) : (
          <div className="mt-5 space-y-6">
            {/* Executive Summary & Next Contest Focus */}
            <div className="grid gap-4 lg:grid-cols-[1.3fr_1fr]">
              <div className="rounded-md border border-line bg-paper/40 p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted">Executive Summary</p>
                <p className="mt-1.5 text-sm leading-relaxed text-ink">{ai.summary}</p>
                {ai.recommendations?.length > 0 && (
                  <ul className="mt-3 list-disc space-y-1 pl-4 text-sm text-muted">
                    {ai.recommendations.map((rec, idx) => <li key={idx}>{rec}</li>)}
                  </ul>
                )}
              </div>

              <div className="rounded-md border border-pine/30 bg-pine-soft/40 p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-pine-dark">Before Your Next Contest</p>
                <p className="mt-1.5 text-sm text-ink">{ai.nextContestFocus?.readinessSummary}</p>
                {ai.nextContestFocus?.topicsToRevise?.length > 0 && (
                  <p className="mt-2 text-xs font-semibold text-pine-dark">
                    Revise: {ai.nextContestFocus.topicsToRevise.join(' · ')}
                  </p>
                )}
                {upcomingContests.length > 0 && (
                  <p className="mt-2 text-xs text-muted">
                    Next scheduled: <strong className="text-ink">{upcomingContests[0].title}</strong> ({upcomingContests[0].platform})
                  </p>
                )}
              </div>
            </div>

            {/* Priority Topics */}
            {ai.priorityTopics?.length > 0 && (
              <div>
                <h3 className="text-sm font-bold uppercase tracking-wide text-muted">Topic Prioritization</h3>
                <div className="mt-2 grid gap-3 sm:grid-cols-2">
                  {ai.priorityTopics.map((pt, i) => (
                    <div key={`${pt.topic}-${i}`} className="rounded-md border border-line bg-paper/30 p-3 text-sm">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-ink">{pt.topic}</span>
                        <span className={`text-xs ${PRIORITY_STYLE[pt.priority] || 'text-ink'}`}>{pt.priority} Priority</span>
                      </div>
                      <p className="mt-1 text-xs text-muted">{pt.reason}</p>
                      <p className="mt-1 text-xs font-medium text-pine-dark">Focus: {pt.focusBeforeNextContest}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 7 / 14 / 30-Day Interactive Study Plan */}
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2">
                <div>
                  <h3 className="font-bold">Personalized Study Plan ({latestReport?.dailyMinutes || dailyMinutes} min/day)</h3>
                  <p className="text-xs text-muted tabular">
                    {completedCount} of {plan.length} tasks completed in this phase
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    ['7Days', '7-Day Sprint'],
                    ['14Days', '14-Day Build'],
                    ['30Days', '30-Day Mastery'],
                  ].map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setActiveTab(key)}
                      className={`whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-xs font-semibold sm:py-1 ${
                        activeTab === key ? 'bg-pine text-white' : 'bg-paper text-muted hover:text-ink'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-3 grid gap-3 md:grid-cols-2">
                {plan.map((step, idx) => {
                  const taskId = step.taskId || `${activeTab}-${idx}`;
                  const checked = Boolean(step.completed);
                  return (
                    <div
                      key={`${taskId}-${idx}`}
                      className={`rounded-md border p-4 transition-colors ${
                        checked ? 'border-pine/40 bg-pine-soft/30' : 'border-line bg-paper/30'
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-x-2 gap-y-1">
                        <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-pine-dark">
                          <input
                            type="checkbox"
                            checked={checked}
                            disabled={!onToggleTask}
                            onChange={() => onToggleTask && onToggleTask(latestReport?._id, taskId, !checked)}
                            aria-label={`Mark ${step.focusTopic} complete`}
                            className="h-4 w-4 rounded border-line text-pine accent-pine"
                          />
                          <span>{step.dayRange}</span>
                        </label>
                        <span className="text-xs text-muted tabular">
                          {step.dailyMinutes}m/day · {step.targetProblemsCount} problems
                          {step.recommendedDifficulty ? ` · ${step.recommendedDifficulty}` : ''}
                        </span>
                      </div>
                      <p className={`mt-1.5 font-bold ${checked ? 'text-muted line-through' : 'text-ink'}`}>
                        {step.focusTopic}
                      </p>
                      {step.subtopic && (
                        <p className="text-xs text-muted">Subtopic: {step.subtopic} · {step.drillType}</p>
                      )}
                      <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-muted">
                        {step.objectives?.map((obj, j) => <li key={j}>{obj}</li>)}
                      </ul>
                      {step.expectedOutcome && (
                        <p className="mt-2 border-t border-line pt-2 text-xs font-medium text-pine-dark">
                          Expected outcome: {step.expectedOutcome}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
