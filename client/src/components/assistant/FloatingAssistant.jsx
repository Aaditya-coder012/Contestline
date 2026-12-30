import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth.js';
import {
  clearAssistantHistory,
  fetchAssistantHistory,
  sendAssistantMessage,
} from '../../services/assistantService.js';
import BrandLogo from '../common/BrandLogo.jsx';

const WELCOME_MESSAGE =
  "Hey! Welcome to Contestline (DSA Sync). I'm your AI assistant. I can help you track contests, manage reminders, understand your performance, and improve your competitive programming skills. What would you like to explore?";

function getSuggestedQuestions(pathname) {
  const base = [
    'How does Contestline work?',
    'How do I connect my coding profiles?',
    'How do I enable Google Calendar reminders?',
  ];
  if (pathname.startsWith('/analyst')) {
    return [
      'What are my weakest DSA topics?',
      'Recommend five problems based on my weaknesses.',
      'How many problems have I solved so far?',
      'What should I revise before my next contest?',
    ];
  }
  if (pathname.startsWith('/settings')) {
    return [
      'Why am I not receiving email notifications?',
      'How do I enable Google Calendar reminders?',
      'How do I update my profile?',
      ...base.slice(0, 1),
    ];
  }
  if (pathname.startsWith('/dashboard') || pathname.startsWith('/contests')) {
    return [
      'How can I track upcoming contests?',
      'How do I enable Google Calendar reminders?',
      'How many problems have I solved so far?',
      'What should I revise before my next contest?',
    ];
  }
  return [
    ...base,
    'How can I track upcoming contests?',
    'How can I analyze my contest performance?',
  ];
}

function getGuestOnboardingReply(message) {
  const q = message.toLowerCase();
  if (q.includes('calendar') || q.includes('reminder') || q.includes('email') || q.includes('notification')) {
    return 'Sign in with Google on the home page, open Settings, and connect your Google Calendar. Whenever you add a contest (or turn on Automatic synchronization), Google Calendar sends a reminder 1 hour before the contest starts.';
  }
  if (q.includes('connect') || q.includes('profile') || q.includes('handle')) {
    return 'After signing in, open AI Performance Analyst in the top navigation bar. You can connect your Codeforces, LeetCode, and CodeChef handles, import CSV/JSON history (including AtCoder), or click "Load Simulated Offline Data" to preview analytics.';
  }
  if (q.includes('track') || q.includes('upcoming')) {
    return 'Visit the Contests dashboard after signing in to filter upcoming, live, and completed contests across Codeforces, LeetCode, CodeChef, and AtCoder in your timezone with 1-click Google Calendar sync.';
  }
  if (q.includes('how many') || q.includes('my ') || q.includes('weak') || q.includes('strong') || q.includes('recommend')) {
    return 'Sign in with Google to unlock your personalized analytics and let me answer questions directly from your contest and problem history.';
  }
  return 'Contestline helps you track upcoming Codeforces, LeetCode, CodeChef, and AtCoder contests, sync 1-hour reminders to Google Calendar, and analyze your DSA strengths, weaknesses, and 7/14/30-day prep roadmaps under AI Performance Analyst. Click "Sign in with Google" to get started!';
}

function formatTime(iso) {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export default function FloatingAssistant() {
  const { user, status } = useAuth();
  const location = useLocation();
  const isAuthed = status === 'authenticated' && Boolean(user);

  const [open, setOpen] = useState(false);
  const [minimized, setMinimized] = useState(false);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(null);
  const listRef = useRef(null);

  const suggestions = useMemo(() => getSuggestedQuestions(location.pathname), [location.pathname]);

  useEffect(() => {
    if (!isAuthed) {
      setMessages([]);
      return;
    }
    let cancelled = false;
    setLoadingHistory(true);
    fetchAssistantHistory()
      .then((res) => {
        if (!cancelled) setMessages(res.data?.messages || []);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoadingHistory(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isAuthed, user?._id]);

  useEffect(() => {
    if (open && !minimized && listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages, open, minimized, sending]);

  const handleSend = async (rawText) => {
    const text = String(rawText || '').trim();
    if (!text || sending) return;
    setInput('');
    setError(null);

    const optimisticUser = {
      role: 'user',
      content: text,
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimisticUser]);
    setSending(true);

    try {
      if (!isAuthed) {
        const reply = getGuestOnboardingReply(text);
        setMessages((prev) => [
          ...prev,
          { role: 'assistant', content: reply, isFallback: true, createdAt: new Date().toISOString() },
        ]);
        return;
      }

      const res = await sendAssistantMessage({
        message: text,
        pageContext: {
          path: location.pathname,
          section: location.hash ? location.hash.replace('#', '') : '',
          selectedTopic: '',
        },
      });
      if (Array.isArray(res.data?.messages)) {
        setMessages(res.data.messages);
      }
    } catch (err) {
      setError(err?.message || 'Assistant could not respond right now.');
    } finally {
      setSending(false);
    }
  };

  const handleClear = async () => {
    setError(null);
    if (!isAuthed) {
      setMessages([]);
      return;
    }
    try {
      await clearAssistantHistory();
      setMessages([]);
    } catch (err) {
      setError(err?.message || 'Could not clear history.');
    }
  };

  return (
    <div className="fixed bottom-3 right-3 z-40 flex flex-col items-end gap-2 sm:bottom-4 sm:right-4">
      {open && (
        <section
          aria-label="Contestline AI Assistant"
          className={`flex flex-col overflow-hidden rounded-xl border border-line bg-surface shadow-card transition-all duration-200 ${
            minimized ? 'w-[min(18rem,calc(100vw-1.5rem))]' : 'h-[min(540px,calc(100dvh-5.5rem))] w-[calc(100vw-1.5rem)] sm:w-[390px]'
          }`}
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-2 border-b border-line bg-pine px-4 py-3 text-white">
            <div className="flex min-w-0 items-center gap-2.5">
              <BrandLogo className="h-7 w-7 shrink-0 rounded-md ring-1 ring-white/25" />
              <div className="min-w-0">
                <p className="truncate text-sm font-bold leading-tight">Contestline AI Assistant</p>
                <p className="truncate text-[11px] text-white/80">Guide & Performance Coach</p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              {messages.length > 0 && !minimized && (
                <button
                  type="button"
                  onClick={handleClear}
                  className="rounded px-2 py-1 text-[11px] font-semibold text-white/90 hover:bg-pine-hover"
                  title="Clear conversation"
                >
                  Clear
                </button>
              )}
              <button
                type="button"
                onClick={() => setMinimized((v) => !v)}
                aria-label={minimized ? 'Expand assistant' : 'Minimize assistant'}
                className="rounded px-2 py-1 text-xs font-bold text-white hover:bg-pine-hover"
              >
                {minimized ? '+' : '–'}
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close assistant"
                className="rounded px-2 py-1 text-xs font-bold text-white hover:bg-pine-hover"
              >
                ×
              </button>
            </div>
          </div>

          {!minimized && (
            <>
              {/* Messages */}
              <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto bg-paper/40 p-3.5 text-sm">
                <div className="rounded-lg border border-line bg-surface p-3 text-ink">
                  <p className="text-[11px] font-semibold text-pine-dark">Contestline AI Assistant</p>
                  <p className="mt-1 leading-relaxed">{WELCOME_MESSAGE}</p>
                  {isAuthed && (
                    <div className="mt-2 flex flex-wrap gap-2 text-xs">
                      <Link to="/dashboard" className="font-semibold text-pine hover:underline">Contests</Link>
                      <span className="text-muted">·</span>
                      <Link to="/analyst" className="font-semibold text-pine hover:underline">Performance Analyst</Link>
                      <span className="text-muted">·</span>
                      <Link to="/settings" className="font-semibold text-pine hover:underline">Settings</Link>
                    </div>
                  )}
                </div>

                {loadingHistory && (
                  <p className="text-xs text-muted">Loading previous conversation…</p>
                )}

                {messages.map((m, idx) => (
                  <div
                    key={`${m.role}-${idx}-${m.createdAt || idx}`}
                    className={`rounded-lg p-3 ${
                      m.role === 'user'
                        ? 'ml-auto max-w-[85%] border border-pine/25 bg-pine-soft/80 text-ink'
                        : 'mr-auto max-w-[92%] border border-line bg-surface text-ink'
                    }`}
                  >
                    <div className="mb-1 flex items-center justify-between gap-2 text-[11px] text-muted">
                      <span className="font-semibold">
                        {m.role === 'user' ? 'You' : 'AI Assistant'}
                      </span>
                      <span className="tabular">{formatTime(m.createdAt)}</span>
                    </div>
                    <p className="whitespace-pre-wrap leading-relaxed">{m.content}</p>
                  </div>
                ))}

                {sending && (
                  <div className="mr-auto max-w-[70%] rounded-lg border border-line bg-surface px-3 py-2 text-xs text-muted">
                    Thinking…
                  </div>
                )}
              </div>

              {/* Suggested questions */}
              <div className="border-t border-line bg-surface px-3 py-2">
                <div className="flex gap-1.5 overflow-x-auto pb-1">
                  {suggestions.map((q) => (
                    <button
                      key={q}
                      type="button"
                      disabled={sending}
                      onClick={() => handleSend(q)}
                      className="shrink-0 whitespace-nowrap rounded-md border border-line bg-paper/60 px-2.5 py-1 text-[11px] font-medium text-ink hover:border-pine disabled:opacity-50"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>

              {error && (
                <p role="alert" className="border-t border-line bg-amber-soft px-3 py-1.5 text-xs text-live">
                  {error}
                </p>
              )}

              {/* Input */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSend(input);
                }}
                className="flex items-center gap-2 border-t border-line bg-surface p-3"
              >
                <label htmlFor="floating-ai-input" className="sr-only">Ask Contestline AI Assistant</label>
                <input
                  id="floating-ai-input"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Ask about contests, topics, or your stats…"
                  className="min-w-0 flex-1 rounded-md border border-line bg-paper/50 px-3 py-2 text-sm"
                />
                <button
                  type="submit"
                  disabled={sending || !input.trim()}
                  className="shrink-0 whitespace-nowrap rounded-md bg-pine px-3.5 py-2 text-xs font-semibold text-white hover:bg-pine-hover disabled:opacity-50"
                >
                  Send
                </button>
              </form>
            </>
          )}
        </section>
      )}

      {/* Floating Launcher Button */}
      <button
        type="button"
        onClick={() => {
          setOpen((v) => !v);
          setMinimized(false);
        }}
        aria-label={open ? 'Close Contestline AI Assistant' : 'Open Contestline AI Assistant'}
        aria-expanded={open}
        className="flex h-12 w-12 items-center justify-center rounded-full bg-pine text-white shadow-card ring-2 ring-surface transition-transform duration-150 hover:scale-105 hover:bg-pine-hover"
      >
        {open ? (
          <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
            <path d="M18 6L6 18M6 6l12 12" strokeLinecap="round" />
          </svg>
        ) : (
          <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M21 15a4 4 0 0 1-4 4H8l-5 3V7a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4z" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M8 10h8M8 14h5" strokeLinecap="round" />
          </svg>
        )}
      </button>
    </div>
  );
}
