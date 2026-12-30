export default function StrengthsWeaknesses({
  strengths = [],
  weaknesses = [],
  notPracticedTopics = [],
  problemSolvingAnalysis,
}) {
  const observed = problemSolvingAnalysis?.observedBehavior || [];
  const inferred = problemSolvingAnalysis?.possibleExplanations || [];

  return (
    <section id="strengths-weaknesses" className="space-y-5" aria-labelledby="sw-heading">
      <div>
        <h2 id="sw-heading" className="text-xl font-extrabold tracking-tight">Strengths, Weaknesses & Coverage</h2>
        <p className="text-sm text-muted">
          Strengths and weaknesses require 3+ attempted problems; topics with zero attempts are tracked separately below.
        </p>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        {/* Strengths */}
        <div className="rounded-lg border border-line bg-surface p-5 shadow-card">
          <h3 className="font-bold text-pine-dark">Strongest Topics</h3>
          {strengths.length === 0 ? (
            <p className="mt-3 text-sm text-muted">No topics currently qualify as Strong/Excellent (requires &ge;68% accuracy over 3+ problems).</p>
          ) : (
            <ul className="mt-3 space-y-3">
              {strengths.map((s) => (
                <li key={s.topic} className="rounded-md border border-pine/25 bg-pine-soft/40 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
                    <span className="min-w-0 break-words font-bold text-ink">{s.topic}</span>
                    <span className="shrink-0 text-sm font-extrabold text-pine-dark tabular">
                      {s.successRate}% ({s.solvedCount}/{s.attemptedCount})
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-muted">
                    Range: {s.difficultyRange} · Confidence: {s.confidence}
                    {s.trend ? ` · Trend: ${s.trend}` : ''}
                  </p>
                  <p className="mt-1.5 text-sm text-ink">{s.reason}</p>
                  <p className="mt-1 text-xs text-pine-dark">Next challenge: {s.advancementSuggestion}</p>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Weaknesses */}
        <div className="rounded-lg border border-line bg-surface p-5 shadow-card">
          <h3 className="font-bold text-live">Weakest Topics (Immediate Focus)</h3>
          {weaknesses.length === 0 ? (
            <p className="mt-3 text-sm text-muted">No weak topics flagged yet based on current attempt-level evidence.</p>
          ) : (
            <ul className="mt-3 space-y-3">
              {weaknesses.map((w) => (
                <li key={w.topic} className="rounded-md border border-live/25 bg-amber-soft/50 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
                    <span className="min-w-0 break-words font-bold text-ink">{w.topic}</span>
                    <span className="shrink-0 text-sm font-extrabold text-live tabular">
                      {w.successRate}% · {w.unsuccessfulAttempts} unsolved
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-muted">
                    Range: {w.difficultyRange} · Confidence: {w.confidence} · {w.repeatedPatterns}
                    {w.trend ? ` · ${w.trend}` : ''}
                  </p>
                  <p className="mt-1.5 text-sm text-ink">{w.practiceStrategy}</p>
                  {w.subtopics?.length > 0 && (
                    <p className="mt-1 text-xs text-muted">Unsolved examples: {w.subtopics.join(', ')}</p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Not Practiced Yet (explicitly separated from Weaknesses) */}
      {notPracticedTopics.length > 0 && (
        <div className="rounded-lg border border-line bg-surface p-5 shadow-card">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="font-bold text-ink">Not Practiced Yet ({notPracticedTopics.length})</h3>
            <span className="text-xs text-muted">
              Zero recorded attempts — excluded from Weakest Topics until you start solving them.
            </span>
          </div>
          <div className="mt-3 grid gap-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {notPracticedTopics.map((item) => (
              <div
                key={item.topic}
                className="flex items-center justify-between rounded-md border border-dashed border-line bg-paper/40 px-3 py-2 text-xs"
              >
                <span className="font-semibold text-ink">{item.topic}</span>
                <span className="text-muted">{item.category}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Problem-Solving Bottlenecks */}
      <div className="rounded-lg border border-line bg-surface p-5 shadow-card">
        <h3 className="font-bold">Submission Verdict & Problem-Solving Patterns</h3>
        <div className="mt-3 grid gap-4 md:grid-cols-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">Observed Behavior (Exact Counts)</p>
            {observed.length === 0 ? (
              <p className="mt-2 text-sm text-muted">No failure verdict logs recorded yet. Sync Codeforces or import verdicts via CSV/JSON.</p>
            ) : (
              <ul className="mt-2 list-disc space-y-1.5 pl-4 text-sm text-ink">
                {observed.map((item, idx) => <li key={idx}>{item}</li>)}
              </ul>
            )}
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">Inferred Explanations</p>
            {inferred.length === 0 ? (
              <p className="mt-2 text-sm text-muted">Inferred bottlenecks will appear when verdict patterns are detected.</p>
            ) : (
              <ul className="mt-2 list-disc space-y-1.5 pl-4 text-sm text-muted">
                {inferred.map((item, idx) => <li key={idx}>{item}</li>)}
              </ul>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
