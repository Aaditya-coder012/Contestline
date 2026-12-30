function formatDelta(val, suffix = '') {
  if (val === null || val === undefined) return 'N/A';
  if (val > 0) return `+${val}${suffix}`;
  return `${val}${suffix}`;
}

export default function ReportComparison({ reports = [], comparison }) {
  if (!reports.length) return null;

  return (
    <section id="history" className="rounded-lg border border-line bg-surface p-4 shadow-card sm:p-5" aria-labelledby="history-heading">
      <h2 id="history-heading" className="text-xl font-extrabold tracking-tight">Historical Report Comparison</h2>
      <p className="text-sm text-muted">Each AI report is stored as an immutable snapshot so you can track improvement over time.</p>

      {comparison && (
        <div className="mt-4 grid grid-cols-1 gap-3 rounded-md border border-line bg-paper/40 p-4 sm:grid-cols-3">
          <div>
            <p className="text-xs font-semibold text-muted">Contests Delta</p>
            <p className="mt-1 text-lg font-extrabold tabular">{formatDelta(comparison.contestsDelta)}</p>
          </div>
          <div>
            <p className="text-xs font-semibold text-muted">Solved Problems Delta</p>
            <p className="mt-1 text-lg font-extrabold tabular">{formatDelta(comparison.solvedDelta)}</p>
          </div>
          <div>
            <p className="text-xs font-semibold text-muted">Success Rate Delta</p>
            <p className="mt-1 text-lg font-extrabold tabular">{formatDelta(comparison.successRateDelta, '%')}</p>
          </div>
          {(comparison.resolvedWeaknesses?.length > 0 || comparison.persistentWeaknesses?.length > 0) && (
            <div className="flex flex-wrap gap-x-4 gap-y-1 border-t border-line pt-2 text-xs sm:col-span-3">
              {comparison.resolvedWeaknesses?.length > 0 && (
                <span className="text-pine-dark">
                  Improved out of Weak: <strong>{comparison.resolvedWeaknesses.join(', ')}</strong>
                </span>
              )}
              {comparison.persistentWeaknesses?.length > 0 && (
                <span className="text-amber">
                  Still Weak: <strong>{comparison.persistentWeaknesses.join(', ')}</strong>
                </span>
              )}
            </div>
          )}
        </div>
      )}

      <ul className="mt-4 divide-y divide-line">
        {reports.slice(0, 6).map((r) => (
          <li key={r._id || r.createdAt} className="flex flex-col gap-1.5 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="break-words text-sm font-semibold text-ink">{r.aiReport?.summary || 'Performance Snapshot'}</p>
              <p className="text-xs text-muted tabular">
                {new Date(r.createdAt).toLocaleString()} · {r.dailyMinutes || 90}m/day plan
              </p>
            </div>
            <div className="shrink-0 text-xs text-muted tabular">
              {r.analyticsSummary?.totalProblemsSolved ?? 0}/{r.analyticsSummary?.totalProblemsAttempted ?? 0} solved ·{' '}
              {r.analyticsSummary?.overallSuccessRate !== null && r.analyticsSummary?.overallSuccessRate !== undefined
                ? `${r.analyticsSummary.overallSuccessRate}%`
                : 'Rate N/A'}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
