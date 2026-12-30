import { useMemo, useState } from 'react';

const CLASS_STYLES = {
  Excellent: 'border-pine bg-pine-soft/90 text-pine-dark',
  Strong: 'border-pine/50 bg-pine-soft/50 text-pine-dark',
  Average: 'border-line bg-surface text-ink',
  'Needs Improvement': 'border-amber/40 bg-amber-soft/70 text-amber',
  Weak: 'border-live/40 bg-live/10 text-live',
  'Insufficient Data': 'border-dashed border-line bg-paper/60 text-muted',
  'Not Practiced': 'border-dashed border-line bg-paper/40 text-muted',
};

const FILTERS = [
  ['all', 'All topics'],
  ['strong', 'Strong topics'],
  ['weak', 'Weak topics'],
  ['not-practiced', 'Not practiced'],
  ['high-priority', 'High priority'],
];

const CATEGORIES = ['Fundamentals', 'Data Structures', 'Algorithms', 'Advanced Topics'];

export default function TopicHeatmap({ topics = [] }) {
  const [viewMode, setViewMode] = useState('table');
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState(null);

  const filteredTopics = useMemo(() => {
    const q = search.trim().toLowerCase();
    return topics.filter((t) => {
      if (q && !t.topic.toLowerCase().includes(q) && !(t.category || '').toLowerCase().includes(q)) {
        return false;
      }
      if (filter === 'strong') return ['Excellent', 'Strong'].includes(t.classification);
      if (filter === 'weak') return ['Weak', 'Needs Improvement'].includes(t.classification);
      if (filter === 'not-practiced') return t.classification === 'Not Practiced';
      if (filter === 'high-priority') return t.priority === 'High Priority';
      return true;
    });
  }, [topics, filter, search]);

  const active =
    (selected && filteredTopics.find((t) => t.topic === selected.topic)) ||
    filteredTopics.find((t) => t.problemsAttempted > 0) ||
    filteredTopics[0] ||
    selected ||
    null;

  return (
    <section id="topics" className="space-y-4" aria-labelledby="topics-heading">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <h2 id="topics-heading" className="text-xl font-extrabold tracking-tight">
            Topic-Wise Performance ({topics.length} Canonical DSA Topics)
          </h2>
          <p className="text-sm text-muted">
            Grouped into Fundamentals, Data Structures, Algorithms, and Advanced Topics. Multi-tag problems are deduplicated per topic.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-md border border-line bg-surface p-0.5 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              aria-pressed={viewMode === 'table'}
              className={`whitespace-nowrap rounded px-2.5 py-1 ${viewMode === 'table' ? 'bg-pine text-white' : 'text-muted hover:text-ink'}`}
            >
              Performance Table
            </button>
            <button
              type="button"
              onClick={() => setViewMode('heatmap')}
              aria-pressed={viewMode === 'heatmap'}
              className={`whitespace-nowrap rounded px-2.5 py-1 ${viewMode === 'heatmap' ? 'bg-pine text-white' : 'text-muted hover:text-ink'}`}
            >
              Category Heatmap
            </button>
          </div>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Topic filters">
          {FILTERS.map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              aria-pressed={filter === key}
              className={`whitespace-nowrap rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors ${
                filter === key
                  ? 'border-pine bg-pine text-white'
                  : 'border-line bg-surface text-muted hover:text-ink'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search topics (e.g. DP, Graphs, Trie)…"
          aria-label="Filter topics by name"
          className="w-full rounded-md border border-line bg-surface px-3 py-1.5 text-xs text-ink placeholder:text-muted sm:w-64"
        />
      </div>

      {filteredTopics.length === 0 ? (
        <div className="rounded-lg border border-dashed border-line bg-surface p-6 text-center text-sm text-muted">
          No topics match your current filter.
        </div>
      ) : viewMode === 'table' ? (
        <div className="overflow-x-auto rounded-lg border border-line bg-surface shadow-card">
          <table className="w-full min-w-[640px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-line bg-paper/60 text-[11px] uppercase tracking-wide text-muted">
                <th className="px-4 py-2.5 font-semibold">Topic</th>
                <th className="px-3 py-2.5 text-right font-semibold">Solved</th>
                <th className="px-3 py-2.5 text-right font-semibold">Attempted</th>
                <th className="px-3 py-2.5 text-right font-semibold">Unsolved</th>
                <th className="px-3 py-2.5 text-right font-semibold">Success Rate</th>
                <th className="px-3 py-2.5 font-semibold">Difficulty Range</th>
                <th className="px-3 py-2.5 font-semibold">Status</th>
                <th className="px-4 py-2.5 font-semibold">Priority</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filteredTopics.map((t) => {
                const isSelected = active?.topic === t.topic;
                return (
                  <tr
                    key={t.topic}
                    onClick={() => setSelected(t)}
                    className={`cursor-pointer transition-colors ${
                      isSelected ? 'bg-pine-soft/45' : 'hover:bg-paper/50'
                    }`}
                  >
                    <td className="px-4 py-2.5">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelected(t);
                        }}
                        className="text-left font-bold text-ink hover:underline"
                      >
                        {t.topic}
                      </button>
                      {t.category && <span className="ml-2 text-[11px] text-muted">· {t.category}</span>}
                    </td>
                    <td className="px-3 py-2.5 text-right font-semibold tabular">
                      {t.problemsAttempted > 0
                        ? t.problemsSolved
                        : t.aggregateSolvedCount > 0
                          ? `${t.aggregateSolvedCount}*`
                          : 0}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular">{t.problemsAttempted}</td>
                    <td className="px-3 py-2.5 text-right tabular">{t.unsuccessfulAttempts || 0}</td>
                    <td className="px-3 py-2.5 text-right font-bold tabular">
                      {t.successRate !== null ? `${t.successRate}%` : '—'}
                    </td>
                    <td className="px-3 py-2.5 text-muted">{t.difficultyRange || 'Mixed'}</td>
                    <td className="px-3 py-2.5">
                      <span
                        className={`font-semibold ${
                          ['Excellent', 'Strong'].includes(t.classification)
                            ? 'text-pine-dark'
                            : ['Weak', 'Needs Improvement'].includes(t.classification)
                              ? 'text-live'
                              : 'text-muted'
                        }`}
                      >
                        {t.classification}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-muted">{t.priority || '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {filteredTopics.some((t) => t.problemsAttempted === 0 && t.aggregateSolvedCount > 0) && (
            <p className="border-t border-line px-4 py-2 text-[11px] text-muted">
              * Profile tag-summary solved count (per-problem attempt rate unavailable)
            </p>
          )}
        </div>
      ) : (
        <div className="space-y-5">
          {CATEGORIES.map((category) => {
            const items = filteredTopics.filter((t) => (t.category || 'Algorithms') === category);
            if (items.length === 0) return null;
            return (
              <div key={category} className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wide text-muted">{category}</h3>
                <div className="grid grid-cols-1 gap-2.5 min-[420px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
                  {items.map((t) => {
                    const isSelected = active?.topic === t.topic;
                    const style = CLASS_STYLES[t.classification] || CLASS_STYLES['Insufficient Data'];
                    return (
                      <button
                        key={t.topic}
                        type="button"
                        onClick={() => setSelected(t)}
                        aria-pressed={isSelected}
                        className={`rounded-md border p-3 text-left transition-all ${style} ${isSelected ? 'ring-2 ring-pine ring-offset-1 ring-offset-paper' : 'hover:border-ink/40'}`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-sm font-bold leading-snug text-ink">{t.topic}</span>
                          <span className="text-xs font-extrabold tabular">
                            {t.successRate !== null ? `${t.successRate}%` : 'N/A'}
                          </span>
                        </div>
                        <div className="mt-1.5 flex items-center justify-between text-xs">
                          <span>{t.classification}</span>
                          <span className="tabular opacity-85">
                            {t.problemsAttempted > 0
                              ? `${t.problemsSolved}/${t.problemsAttempted}`
                              : t.aggregateSolvedCount > 0
                                ? `${t.aggregateSolvedCount} solved`
                                : 'Not Practiced'}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {active && (
        <div className="rounded-lg border border-line bg-surface p-4 shadow-card sm:p-5" aria-live="polite">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h3 className="text-lg font-bold">{active.topic}</h3>
              <p className="text-sm text-muted">
                {active.category || 'Topic'} · Classification: <strong className="text-ink">{active.classification}</strong> · Priority:{' '}
                <strong className="text-ink">{active.priority || '—'}</strong> · Confidence: <strong className="text-ink">{active.confidence}</strong>
              </p>
            </div>
            <div className="text-left text-sm tabular sm:text-right">
              <p className="font-bold">
                {active.successRate !== null ? `${active.successRate}% success rate` : 'No attempt-level rate available'}
              </p>
              <p className="text-xs text-muted">
                {active.problemsSolved} solved / {active.problemsAttempted} attempted
                {active.aggregateSolvedCount > 0 ? ` · ${active.aggregateSolvedCount} LeetCode tag solves` : ''}
              </p>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 border-t border-line pt-4 sm:grid-cols-3">
            <div>
              <p className="text-xs font-semibold text-muted">Difficulty Breakdown</p>
              <p className="mt-1 text-sm tabular">
                Easy {active.difficultyDistribution?.Easy || 0} · Medium {active.difficultyDistribution?.Medium || 0} · Hard {active.difficultyDistribution?.Hard || 0}
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold text-muted">Recent 30 Days & Trend</p>
              <p className="mt-1 text-sm tabular">
                {active.recentPerformance?.attempted > 0
                  ? `${active.recentPerformance.solved}/${active.recentPerformance.attempted}${
                      active.recentPerformance.successRate !== null && active.recentPerformance.successRate !== undefined
                        ? ` (${active.recentPerformance.successRate}%)`
                        : ''
                    }`
                  : 'No recent activity'}
                {active.trend ? ` · ${active.trend}` : ''}
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold text-muted">Failure Frequency & Verdicts</p>
              <p className="mt-1 text-sm">
                {active.topVerdicts?.length
                  ? active.topVerdicts.map((v) => `${v.verdict} (${v.count})`).join(', ')
                  : active.classification === 'Not Practiced'
                    ? 'Not Practiced Yet'
                    : `${active.failureFrequency || 0} failed retries`}
              </p>
            </div>
          </div>

          {active.sampleProblems?.length > 0 && (
            <div className="mt-4 border-t border-line pt-3">
              <p className="text-xs font-semibold text-muted">Sample Problems Recorded</p>
              <ul className="mt-1.5 grid gap-1.5 sm:grid-cols-2">
                {active.sampleProblems.map((p, idx) => (
                  <li key={`${p.name}-${idx}`} className="flex items-center justify-between rounded bg-paper/60 px-2.5 py-1.5 text-xs">
                    <span className="truncate pr-2 font-medium text-ink">{p.name}</span>
                    <span className={`shrink-0 font-semibold ${p.solved ? 'text-pine-dark' : 'text-live'}`}>
                      {p.solved ? 'Solved' : 'Unsolved'} · {p.attempts} tries
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
