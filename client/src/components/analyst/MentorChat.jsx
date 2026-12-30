import { useState } from 'react';
import Button from '../common/Button.jsx';

const SUGGESTED_QUESTIONS = [
  'Which topic should I study before my next contest?',
  'Why am I struggling with my weakest topic?',
  'Am I ready to move up to harder problems?',
  'Summarize my last 30 days of accuracy.',
];

export default function MentorChat({ messages = [], busy, error, offlineMode, onAsk }) {
  const [question, setQuestion] = useState('');
  const [localError, setLocalError] = useState(null);

  const submitQuestion = async (text) => {
    const trimmed = String(text || '').trim();
    if (!trimmed || busy) return;
    setQuestion('');
    setLocalError(null);
    try {
      await onAsk(trimmed);
    } catch (err) {
      setLocalError(err?.message || 'Contestline AI Mentor could not reply right now.');
    }
  };

  const displayError = localError || error;
  const hasFallbackReply = Boolean(offlineMode || messages.some((m) => m.isFallback));

  return (
    <section id="mentor" className="rounded-lg border border-line bg-surface p-4 shadow-card sm:p-5" aria-labelledby="mentor-heading">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 id="mentor-heading" className="text-xl font-extrabold tracking-tight">Contestline AI Mentor</h2>
            {hasFallbackReply && (
              <span className="rounded border border-line bg-paper px-2 py-0.5 text-[11px] font-semibold text-muted">
                Offline Coach Active
              </span>
            )}
          </div>
          <p className="text-sm text-muted">Ask personalized coaching questions grounded strictly in your synced performance metrics.</p>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        {SUGGESTED_QUESTIONS.map((q) => (
          <button
            key={q}
            type="button"
            disabled={busy}
            onClick={() => submitQuestion(q)}
            className="rounded-md border border-line bg-paper/60 px-2.5 py-1.5 text-left text-xs font-medium text-ink hover:border-pine disabled:opacity-50 sm:py-1"
          >
            {q}
          </button>
        ))}
      </div>

      <div className="mt-4 max-h-80 space-y-3 overflow-y-auto rounded-md border border-line bg-paper/30 p-3 sm:p-4">
        {messages.length === 0 ? (
          <p className="text-sm text-muted">Ask Contestline AI Mentor about your topic gaps, contest readiness, or next week’s practice plan.</p>
        ) : (
          messages.map((m, idx) => (
            <div
              key={`${m.role}-${idx}`}
              className={`rounded-md p-3 text-sm ${
                m.role === 'user'
                  ? 'ml-auto max-w-[90%] border border-pine/30 bg-pine-soft/70 text-ink sm:max-w-[85%]'
                  : 'mr-auto max-w-[95%] border border-line bg-surface text-ink sm:max-w-[92%]'
              }`}
            >
              <p className="mb-1 text-[11px] font-bold text-muted">
                {m.role === 'user' ? 'You' : 'Contestline AI Mentor'}
              </p>
              <p className="whitespace-pre-wrap break-words leading-relaxed">{m.content}</p>
            </div>
          ))
        )}
      </div>

      {displayError && (
        <p role="alert" className="mt-3 rounded-md border border-live/30 bg-amber-soft px-3 py-2 text-sm text-live">
          {displayError}
        </p>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          submitQuestion(question);
        }}
        className="mt-3 flex flex-col gap-2 sm:flex-row"
      >
        <label htmlFor="mentor-input" className="sr-only">Ask Contestline AI Mentor</label>
        <input
          id="mentor-input"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask about weak topics, contest strategy, or rating progression…"
          className="min-w-0 flex-1 rounded-md border border-line bg-paper/50 px-3 py-2 text-sm"
        />
        <Button type="submit" disabled={busy || question.trim().length < 2} className="shrink-0 whitespace-nowrap">
          {busy ? 'Thinking…' : 'Ask Mentor'}
        </Button>
      </form>
    </section>
  );
}
