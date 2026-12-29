import { useEffect, useState } from 'react';

export default function ContestSearch({ value, onChange, delay = 350 }) {
  const [text, setText] = useState(value || '');
  useEffect(() => { setText(value || ''); }, [value]);
  useEffect(() => {
    const trimmed = text.trim();
    if (trimmed === (value || '')) return undefined;
    const id = setTimeout(() => onChange(trimmed), delay);
    return () => clearTimeout(id);
  }, [text, value, delay]); // eslint-disable-line react-hooks/exhaustive-deps

  const clear = () => {
    setText('');
    onChange('');
  };

  return (
    <div className="relative flex-1">
      <label htmlFor="contest-search" className="sr-only">Search contests</label>
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
        aria-hidden="true"
      >
        <circle cx="11" cy="11" r="8" />
        <path d="m21 21-4.35-4.35" />
      </svg>
      <input
        id="contest-search"
        type="search"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            onChange(text.trim());
          }
        }}
        placeholder="Search contests by title, round, or keyword…"
        maxLength={100}
        className="w-full rounded-md border border-line bg-paper/50 py-2 pl-9 pr-9 text-sm text-ink placeholder:text-muted/75 focus:border-pine focus:bg-surface"
      />
      {text && (
        <button
          type="button"
          onClick={clear}
          aria-label="Clear search"
          className="absolute right-2 top-1/2 inline-flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded text-muted hover:bg-line/60 hover:text-ink"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="h-3.5 w-3.5" aria-hidden="true">
            <path d="M18 6 6 18M6 6l12 12" />
          </svg>
        </button>
      )}
    </div>
  );
}
