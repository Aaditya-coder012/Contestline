import { useEffect, useMemo, useRef, useState } from 'react';
import { getPlatform } from '../../constants/platforms.js';
import { generateContestPrep } from '../../services/contestService.js';
import { formatDateTime, formatDuration } from '../../utils/dateFormatter.js';
import { useTimezone } from '../../hooks/useTimezone.js';
import Button from '../common/Button.jsx';
import Spinner from '../common/Spinner.jsx';

const SUGGESTED_TAGS = [
  'Dynamic Programming',
  'Graphs',
  'Greedy',
  'Binary Search',
  'Segment Trees',
  'Number Theory',
  'Strings',
  'Bitmasks',
  'Combinatorics',
  'Implementation',
];

const EXPERIENCE_OPTIONS = [
  { id: 'beginner', label: 'Beginner' },
  { id: 'intermediate', label: 'Intermediate' },
  { id: 'advanced', label: 'Advanced' },
];

const TIME_OPTIONS = [
  { id: '1h', label: '1 hour' },
  { id: '2h', label: '2 hours' },
  { id: '3h', label: '3 hours' },
  { id: 'full-day', label: 'Full day' },
];

const PRIORITY_STYLE = {
  High: 'bg-live/10 text-live border-live/30',
  Core: 'bg-pine-soft text-pine-dark border-pine/30',
  Medium: 'bg-amber-soft text-amber border-amber/30',
};

function inferDifficultyLabel(title = '') {
  const t = String(title).toLowerCase();
  if (/(div\.?\s*1\b|grand|agc\b|heuristic|ahc\b|global round|finals?\b|world\b|cup\b)/i.test(t)) return 'Advanced';
  if (/(div\.?\s*[34]\b|beginner|\babc\d|starters|newbie|warmup)/i.test(t)) return 'Beginner';
  if (/(div\.?\s*2\b|educational|weekly contest|biweekly|regular|\barc\d|lunchtime|cook-?off|rated)/i.test(t)) return 'Intermediate';
  return 'Open';
}

export default function ContestPrepModal({ open, onClose, contests = [], initialContest = null }) {
  const [tz] = useTimezone();
  const dialogRef = useRef(null);
  const availableContests = useMemo(() => {
    if (initialContest) return [initialContest];
    return contests.filter((c) => c.status === 'upcoming' || c.status === 'live');
  }, [contests, initialContest]);

  const [selectedId, setSelectedId] = useState(initialContest?.id || '');
  const [tags, setTags] = useState(['Greedy', 'Dynamic Programming']);
  const [customTag, setCustomTag] = useState('');
  const [experienceLevel, setExperienceLevel] = useState('intermediate');
  const [timeAvailable, setTimeAvailable] = useState('2h');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (!open) return undefined;
    const defaultId = initialContest?.id || availableContests[0]?.id || '';
    setSelectedId(defaultId);
    setError(null);
    setResult(null);
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    dialogRef.current?.focus();
    return () => document.removeEventListener('keydown', onKey);
  }, [open, initialContest?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!open) return null;

  const activeContest = availableContests.find((c) => c.id === selectedId) || availableContests[0] || null;
  const platform = activeContest ? getPlatform(activeContest.platform) : null;
  const difficulty = activeContest ? inferDifficultyLabel(activeContest.title) : null;

  const toggleTag = (tag) => {
    setTags((prev) => {
      if (prev.includes(tag)) return prev.filter((t) => t !== tag);
      if (prev.length >= 8) return prev;
      return [...prev, tag];
    });
  };

  const addCustomTag = () => {
    const cleaned = customTag.trim();
    if (!cleaned || tags.includes(cleaned) || tags.length >= 8) return;
    setTags((prev) => [...prev, cleaned]);
    setCustomTag('');
  };

  const onGenerate = async () => {
    if (!activeContest) return;
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const { data } = await generateContestPrep(activeContest.id, {
        focusTags: tags,
        experienceLevel,
        timeAvailable,
      });
      setResult(data);
    } catch (err) {
      setError(err?.message || 'Could not generate a study plan right now.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/55 p-2.5 backdrop-blur-[1px] sm:p-4"
      onMouseDown={onClose}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label="AI Contest Preparation Assistant"
        onMouseDown={(e) => e.stopPropagation()}
        className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-lg border border-line bg-surface shadow-card sm:max-h-[88vh]"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
          <div>
            <h2 className="text-lg font-extrabold tracking-tight text-ink">AI Contest Prep Coach</h2>
            <p className="mt-0.5 text-xs text-muted">
              Get a study plan tailored to the contest difficulty, platform style, and your focus tags.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close preparation assistant"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-muted hover:bg-line/60 hover:text-ink"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="h-4 w-4" aria-hidden="true">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
          {!activeContest ? (
            <p className="rounded-md border border-line bg-paper/50 p-4 text-sm text-muted">
              No upcoming contests are loaded right now. Try adjusting your filters or checking back later.
            </p>
          ) : (
            <>
              {/* Contest picker / summary */}
              <div className="space-y-2 rounded-md border border-line bg-paper/40 p-3.5">
                {availableContests.length > 1 && (
                  <div>
                    <label htmlFor="prep-contest-select" className="mb-1 block text-xs font-semibold uppercase tracking-wide text-muted">
                      Target contest
                    </label>
                    <select
                      id="prep-contest-select"
                      value={selectedId}
                      onChange={(e) => { setSelectedId(e.target.value); setResult(null); setError(null); }}
                      className="w-full rounded-md border border-line bg-surface px-3 py-2 text-sm text-ink"
                    >
                      {availableContests.map((c) => (
                        <option key={c.id} value={c.id}>
                          [{c.platformName}] {c.title}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-bold text-ink">
                    <span className={`h-2 w-2 rounded-full ${platform?.stripe || 'bg-pine'}`} aria-hidden="true" />
                    {activeContest.platformName}
                  </span>
                  <span className="font-semibold text-pine-dark">Estimated tier: {difficulty}</span>
                  <span className="text-muted">
                    {formatDateTime(activeContest.startTime, tz)} · {formatDuration(activeContest.duration)}
                  </span>
                </div>
                {availableContests.length === 1 && (
                  <p className="text-sm font-bold text-ink">{activeContest.title}</p>
                )}
              </div>

              {/* Controls */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted">
                    Experience level
                  </span>
                  <div className="inline-flex w-full rounded-md border border-line bg-paper/40 p-0.5" role="group" aria-label="Experience level">
                    {EXPERIENCE_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        aria-pressed={experienceLevel === opt.id}
                        onClick={() => setExperienceLevel(opt.id)}
                        className={`flex-1 whitespace-nowrap rounded px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                          experienceLevel === opt.id ? 'bg-pine text-white' : 'text-muted hover:text-ink'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted">
                    Available prep time
                  </span>
                  <div className="grid w-full grid-cols-2 gap-0.5 rounded-md border border-line bg-paper/40 p-0.5 sm:inline-flex" role="group" aria-label="Available prep time">
                    {TIME_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        aria-pressed={timeAvailable === opt.id}
                        onClick={() => setTimeAvailable(opt.id)}
                        className={`flex-1 whitespace-nowrap rounded px-2 py-1.5 text-xs font-semibold transition-colors ${
                          timeAvailable === opt.id ? 'bg-pine text-white' : 'text-muted hover:text-ink'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Focus tags */}
              <div className="space-y-2">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wide text-muted">
                    Focus topic tags
                  </span>
                  <span className="text-xs tabular-nums text-muted">{tags.length}/8 selected</span>
                </div>
                <div className="flex flex-wrap gap-1.5" role="group" aria-label="Topic tags">
                  {SUGGESTED_TAGS.map((tag) => {
                    const selected = tags.includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => toggleTag(tag)}
                        className={`whitespace-nowrap rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors ${
                          selected
                            ? 'border-pine bg-pine-soft text-pine-dark'
                            : 'border-line bg-surface text-muted hover:border-ink/40 hover:text-ink'
                        }`}
                      >
                        {tag}
                      </button>
                    );
                  })}
                </div>
                <div className="flex gap-2 pt-1">
                  <label htmlFor="custom-prep-tag" className="sr-only">Add custom topic tag</label>
                  <input
                    id="custom-prep-tag"
                    type="text"
                    value={customTag}
                    onChange={(e) => setCustomTag(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addCustomTag();
                      }
                    }}
                    placeholder="Add custom tag (e.g. Trie, Two Pointers)"
                    maxLength={40}
                    className="flex-1 rounded-md border border-line bg-paper/50 px-3 py-1.5 text-sm text-ink placeholder:text-muted/75 focus:border-pine focus:bg-surface"
                  />
                  <Button variant="secondary" size="sm" onClick={addCustomTag} disabled={!customTag.trim() || tags.length >= 8}>
                    Add
                  </Button>
                </div>
                {tags.some((t) => !SUGGESTED_TAGS.includes(t)) && (
                  <div className="flex flex-wrap gap-1.5">
                    {tags
                      .filter((t) => !SUGGESTED_TAGS.includes(t))
                      .map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => toggleTag(t)}
                          className="inline-flex items-center gap-1 rounded-md border border-pine bg-pine-soft px-2 py-0.5 text-xs font-semibold text-pine-dark"
                          title="Remove tag"
                        >
                          {t} <span aria-hidden="true">×</span>
                        </button>
                      ))}
                  </div>
                )}
              </div>

              {/* Error */}
              {error && (
                <div role="alert" className="rounded-md border border-live/30 bg-live/10 px-4 py-3 text-sm text-live">
                  <p className="font-semibold">{error}</p>
                  <button type="button" onClick={onGenerate} className="mt-1.5 text-xs font-semibold underline">
                    Try again
                  </button>
                </div>
              )}

              {/* Loading */}
              {loading && (
                <div className="flex items-center justify-center gap-3 rounded-md border border-line bg-paper/40 py-8">
                  <Spinner label="Generating personalized study plan" />
                </div>
              )}

              {/* Generated AI plan */}
              {result?.plan && !loading && (
                <div className="space-y-4 border-t border-line pt-4">
                  <div className="rounded-md border border-pine/25 bg-pine-soft/60 p-3.5">
                    <p className="text-sm font-semibold text-pine-dark">{result.plan.overview}</p>
                    <p className="mt-1 text-xs text-muted">{result.plan.difficultyAssessment}</p>
                  </div>

                  <div>
                    <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">
                      Recommended study topics
                    </h3>
                    <div className="grid gap-2.5 sm:grid-cols-2">
                      {result.plan.recommendedTopics.map((item, idx) => (
                        <div key={`${item.topic}-${idx}`} className="rounded-md border border-line bg-paper/35 p-3">
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-sm font-bold text-ink">{item.topic}</span>
                            <span className={`shrink-0 rounded border px-1.5 py-0.5 text-[11px] font-semibold ${PRIORITY_STYLE[item.priority] || PRIORITY_STYLE.Core}`}>
                              {item.priority}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-muted">{item.whyItMatters}</p>
                          {item.keyPatterns?.length > 0 && (
                            <p className="mt-1.5 text-xs text-ink">
                              <span className="font-semibold text-muted">Patterns: </span>
                              {item.keyPatterns.join(', ')}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  <div>
                    <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">
                      Prep schedule
                    </h3>
                    <ol className="divide-y divide-line rounded-md border border-line bg-paper/35">
                      {result.plan.timePlan.map((step, idx) => (
                        <li key={`${step.phase}-${idx}`} className="flex flex-col gap-0.5 px-3 py-2.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
                          <div className="min-w-0">
                            <span className="text-sm font-semibold text-ink">{step.phase}</span>
                            <p className="text-xs text-muted">{step.action}</p>
                          </div>
                          <span className="shrink-0 text-xs font-semibold tabular-nums text-pine-dark">{step.duration}</span>
                        </li>
                      ))}
                    </ol>
                  </div>

                  <div>
                    <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">
                      Contest day strategy
                    </h3>
                    <ul className="space-y-1.5 text-xs text-ink">
                      {result.plan.contestStrategy.map((tip, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-pine" aria-hidden="true" />
                          <span>{tip}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-col-reverse gap-2.5 border-t border-line px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:px-5">
          <span className="text-center text-xs text-muted sm:text-left">
            {result?.isFallback
              ? 'Built with local study planner from contest tier & tags'
              : result?.modelUsed
                ? `Generated with ${result.modelUsed}`
                : 'Tailored using contest difficulty & tags'}
          </span>
          <div className="flex items-center justify-end gap-2">
            <Button variant="secondary" size="sm" onClick={onClose}>
              Close
            </Button>
            {activeContest && (
              <Button variant="primary" size="sm" onClick={onGenerate} disabled={loading}>
                {loading ? 'Generating…' : result ? 'Regenerate plan' : 'Generate study plan'}
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
