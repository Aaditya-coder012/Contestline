import { useEffect, useState } from 'react';
import Button from '../common/Button.jsx';

const SAMPLE_CSV = `type,platform,name,difficulty,topics,solved,attempts,verdicts,date,rank,ratingChange
problem,codeforces,Array Partitioning,1300,Arrays and Strings|Greedy,true,1,OK,2026-10-12,,
problem,codeforces,Tree Paths DP,1700,Dynamic Programming|Trees and BST,false,4,WRONG_ANSWER|TIME_LIMIT_EXCEEDED,2026-10-18,,
problem,leetcode,Binary Search Median,Medium,Binary Search,true,2,WRONG_ANSWER|AC,2026-10-20,,
problem,codechef,Shortest Grid Route,Medium,Graphs|BFS and DFS,false,3,WRONG_ANSWER,2026-10-25,,
contest,codechef,Starters 185,, ,3, , ,2026-10-25,412,28`;

export default function HandleImportPanel({
  handles,
  platformStatus,
  isSimulated,
  syncing,
  importing,
  onSync,
  onImport,
  onLoadDemo,
  onClearDemo,
}) {
  const [cf, setCf] = useState(handles?.codeforces || '');
  const [lc, setLc] = useState(handles?.leetcode || '');
  const [cc, setCc] = useState(handles?.codechef || '');
  const [allowOfflineFallback, setAllowOfflineFallback] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [format, setFormat] = useState('csv');
  const [rawText, setRawText] = useState('');
  const [localError, setLocalError] = useState(null);

  useEffect(() => {
    setCf(handles?.codeforces || '');
    setLc(handles?.leetcode || '');
    setCc(handles?.codechef || '');
  }, [handles?.codeforces, handles?.leetcode, handles?.codechef]);

  const handleSyncSubmit = async (e) => {
    e.preventDefault();
    setLocalError(null);
    if (!cf.trim() && !lc.trim() && !cc.trim()) {
      setLocalError('Enter at least one Codeforces, LeetCode, or CodeChef handle, or load Simulated Offline Data.');
      return;
    }
    try {
      await onSync({
        codeforces: cf.trim(),
        leetcode: lc.trim(),
        codechef: cc.trim(),
        allowOfflineFallback,
      });
    } catch {
      // handled by parent notice
    }
  };

  const handleImportSubmit = async (e) => {
    e.preventDefault();
    setLocalError(null);
    if (!rawText.trim()) {
      setLocalError('Paste CSV rows or JSON history before importing.');
      return;
    }
    try {
      if (format === 'csv') {
        await onImport({ format: 'csv', csv: rawText });
      } else {
        const parsed = JSON.parse(rawText);
        await onImport({
          format: 'json',
          contests: Array.isArray(parsed.contests) ? parsed.contests : [],
          problems: Array.isArray(parsed.problems) ? parsed.problems : [],
        });
      }
      setRawText('');
      setShowImport(false);
    } catch (err) {
      setLocalError(err.message || 'Could not parse import payload.');
    }
  };

  const onFileSelect = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 400000) {
      setLocalError('Import file is too large (max 400 KB). Split it into smaller batches and try again.');
      return;
    }
    setLocalError(null);
    const text = await file.text();
    if (file.name.toLowerCase().endsWith('.json')) setFormat('json');
    else setFormat('csv');
    setRawText(text);
  };

  const statusEntries = ['codeforces', 'leetcode', 'codechef']
    .map((id) => ({ id, ...(platformStatus?.[id] || {}) }))
    .filter((s) => s.handle || s.connected || s.error || (s.limitations && s.limitations.length));

  return (
    <section className="rounded-lg border border-line bg-surface p-5 shadow-card" aria-labelledby="sync-heading">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 id="sync-heading" className="text-lg font-bold">Connect Platform Handles & Data Sources</h2>
          <p className="text-sm text-muted">Pull real contest ratings and submission logs, import CSV/JSON history, or preview with simulated offline data.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {onLoadDemo && (
            <Button variant="secondary" size="sm" onClick={onLoadDemo} disabled={syncing}>
              {isSimulated ? 'Reset Simulated Data' : 'Load Simulated Offline Data'}
            </Button>
          )}
          {isSimulated && onClearDemo && (
            <Button variant="secondary" size="sm" onClick={onClearDemo} disabled={syncing}>
              Clear Demo Data
            </Button>
          )}
          <Button variant="secondary" size="sm" onClick={() => setShowImport((v) => !v)}>
            {showImport ? 'Hide manual import' : 'Manual CSV / JSON import'}
          </Button>
        </div>
      </div>

      <form onSubmit={handleSyncSubmit} className="mt-4 grid gap-3 sm:grid-cols-3">
        <div>
          <label htmlFor="cf-handle" className="block text-xs font-semibold text-muted">Codeforces handle</label>
          <input
            id="cf-handle"
            value={cf}
            onChange={(e) => setCf(e.target.value)}
            placeholder="e.g. tourist"
            className="mt-1 w-full rounded-md border border-line bg-paper/50 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label htmlFor="lc-handle" className="block text-xs font-semibold text-muted">LeetCode username</label>
          <input
            id="lc-handle"
            value={lc}
            onChange={(e) => setLc(e.target.value)}
            placeholder="e.g. neal_wu"
            className="mt-1 w-full rounded-md border border-line bg-paper/50 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label htmlFor="cc-handle" className="block text-xs font-semibold text-muted">CodeChef username</label>
          <input
            id="cc-handle"
            value={cc}
            onChange={(e) => setCc(e.target.value)}
            placeholder="e.g. gennady.korotkevich"
            className="mt-1 w-full rounded-md border border-line bg-paper/50 px-3 py-2 text-sm"
          />
        </div>
        <div className="sm:col-span-3 flex flex-wrap items-center gap-4 pt-1">
          <Button type="submit" disabled={syncing}>
            {syncing ? 'Syncing platform history…' : 'Sync Platform History'}
          </Button>
          <label className="flex cursor-pointer items-center gap-2 text-xs text-muted">
            <input
              type="checkbox"
              checked={allowOfflineFallback}
              onChange={(e) => setAllowOfflineFallback(e.target.checked)}
              className="rounded border-line text-pine focus:ring-pine"
            />
            Auto-load simulated offline stats if platforms are unreachable
          </label>
          {platformStatus?.manual?.importedAt && (
            <span className="text-xs text-muted tabular">
              Manual import: {platformStatus.manual.problemCount || 0} problems, {platformStatus.manual.contestCount || 0} contests
            </span>
          )}
        </div>
      </form>

      {localError && (
        <p role="alert" className="mt-3 rounded-md bg-amber-soft px-3 py-2 text-sm text-live">{localError}</p>
      )}

      {showImport && (
        <form onSubmit={handleImportSubmit} className="mt-5 space-y-3 border-t border-line pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setFormat('csv')}
                className={`rounded-md border px-3 py-1 text-xs font-semibold ${format === 'csv' ? 'border-pine bg-pine-soft text-pine-dark' : 'border-line text-muted'}`}
              >
                CSV Format
              </button>
              <button
                type="button"
                onClick={() => setFormat('json')}
                className={`rounded-md border px-3 py-1 text-xs font-semibold ${format === 'json' ? 'border-pine bg-pine-soft text-pine-dark' : 'border-line text-muted'}`}
              >
                JSON Format
              </button>
              <button
                type="button"
                onClick={() => { setFormat('csv'); setRawText(SAMPLE_CSV); }}
                className="text-xs font-semibold text-pine hover:underline"
              >
                Insert CSV format template
              </button>
            </div>
            <label className="cursor-pointer text-xs font-semibold text-pine hover:underline">
              Upload .csv / .json file
              <input type="file" accept=".csv,.json,text/csv,application/json" onChange={onFileSelect} className="sr-only" />
            </label>
          </div>

          <textarea
            rows={6}
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            placeholder={
              format === 'csv'
                ? 'type,platform,name,difficulty,topics,solved,attempts,verdicts,date,rank,ratingChange'
                : '{"contests":[...],"problems":[{"name":"Two Sum","platform":"leetcode","difficulty":"Easy","topics":["Arrays and Strings","Hashing"],"solved":true,"attempts":1}]}'
            }
            className="w-full rounded-md border border-line bg-paper/40 p-3 font-mono text-xs"
          />
          <Button type="submit" size="sm" disabled={importing}>
            {importing ? 'Importing…' : 'Import History'}
          </Button>
        </form>
      )}

      {statusEntries.length > 0 && (
        <div className="mt-5 grid gap-3 border-t border-line pt-4 md:grid-cols-3">
          {statusEntries.map((s) => (
            <div key={s.id} className="rounded-md border border-line bg-paper/40 p-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 font-bold capitalize">
                <span className="min-w-0 break-words">{s.id} {s.handle ? `(${s.handle})` : ''}</span>
                <span className={`shrink-0 ${s.connected ? 'text-pine-dark' : 'text-amber'}`}>
                  {s.connected ? (isSimulated ? 'Simulated' : 'Synced') : 'Limited / Unavailable'}
                </span>
              </div>
              <p className="mt-1 text-muted tabular">
                {s.contestCount ?? 0} contests ·{' '}
                {typeof s.solvedCount === 'number' && s.solvedCount > 0
                  ? `${s.solvedCount} solved`
                  : `${s.problemCount ?? 0} problem logs`}
              </p>
              {s.error && <p className="mt-1 text-live">{s.error}</p>}
              {s.limitations?.map((lim, i) => (
                <p key={i} className="mt-1 text-muted">{lim}</p>
              ))}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
