import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth.js';
import { useTimezone } from '../hooks/useTimezone.js';
import { fetchContests } from '../services/contestService.js';
import { getPlatform } from '../constants/platforms.js';
import { setServerTime } from '../utils/clock.js';
import { formatDateTime, formatDuration, formatTimeZoneName } from '../utils/dateFormatter.js';
import { STATUS_LABEL, STATUS_STYLE } from '../utils/contestHelpers.js';
import Button from '../components/common/Button.jsx';
import Spinner from '../components/common/Spinner.jsx';
import ContestCountdown from '../components/contest/ContestCountdown.jsx';

const STEPS = [
  { title: 'Pick your platforms', text: 'Follow Codeforces, LeetCode, CodeChef, and AtCoder. Everything else stays out of your way.' },
  { title: 'See what is next', text: 'One list in your own timezone, with a countdown and the contest link.' },
  { title: 'Stay on your calendar', text: 'Add a contest in one click, or let Contestline add them for you. Each event reminds you an hour before. If a contest moves, your event moves with it.' },
];

export default function LandingPage() {
  const { user, status, isSigningIn, authError, login } = useAuth();
  const [tz] = useTimezone();
  const navigate = useNavigate();
  const [nextContest, setNextContest] = useState(null);
  const [loadingContest, setLoadingContest] = useState(true);
  const isAuthed = status === 'authenticated' && Boolean(user);

  useEffect(() => {
    const ctrl = new AbortController();
    setLoadingContest(true);
    fetchContests({ platform: 'all', status: 'upcoming', sort: 'startTime', limit: 1 }, ctrl.signal)
      .then(({ data, meta }) => {
        if (meta?.serverTime) setServerTime(meta.serverTime);
        setNextContest(data?.contests?.[0] || null);
      })
      .catch((err) => {
        if (err.name !== 'AbortError') setNextContest(null);
      })
      .finally(() => {
        if (!ctrl.signal.aborted) setLoadingContest(false);
      });
    return () => ctrl.abort();
  }, []);

  const onSignIn = async () => {
    const u = await login();
    if (u) navigate('/dashboard', { replace: true });
  };

  const platform = nextContest ? getPlatform(nextContest.platform) : null;

  return (
    <div className="space-y-12 sm:space-y-20">
      <section className="grid items-center gap-8 md:grid-cols-[1.2fr_1fr] md:gap-10">
        <div className="min-w-0">
          <h1 className="text-3xl font-extrabold leading-[1.08] tracking-tight sm:text-5xl">Every coding contest, already on your calendar.</h1>
          <p className="mt-4 max-w-prose text-base text-muted sm:mt-5 sm:text-lg">Contestline gathers upcoming contests from Codeforces, LeetCode, CodeChef, and AtCoder, adds the ones you care about to Google Calendar, and analyzes your contest performance.</p>
          <div className="mt-6 flex flex-wrap items-center gap-3 sm:mt-8 sm:gap-4">
            {isAuthed ? (
              <>
                <Button as={Link} to="/dashboard" className="px-6 py-3 text-base">Go to Contests</Button>
                <Button as={Link} to="/analyst" variant="secondary" className="px-5 py-3 text-base">AI Performance Analyst</Button>
                <Button as={Link} to="/settings" variant="secondary" className="px-5 py-3 text-base">Settings</Button>
              </>
            ) : (
              <>
                <Button onClick={onSignIn} disabled={isSigningIn} className="px-6 py-3 text-base">
                  <svg className="h-4 w-4 shrink-0" viewBox="0 0 48 48" aria-hidden="true">
                    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                  </svg>
                  {isSigningIn ? 'Signing in…' : 'Sign in with Google'}
                </Button>
                <span className="text-sm text-muted">We only ask for calendar access when you connect it.</span>
              </>
            )}
          </div>
          {authError && (
            <p role="alert" className="mt-4 rounded-md border border-live/30 bg-amber-soft px-4 py-2.5 text-sm text-live">
              {authError}
            </p>
          )}
        </div>
        <div aria-label="Next upcoming contest" className="min-w-0 rounded-lg border border-line bg-surface p-4 shadow-card sm:p-5 md:rotate-1">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-muted">Next upcoming contest</p>
            {nextContest && (
              <span className={`rounded px-2 py-0.5 text-xs font-bold ${STATUS_STYLE[nextContest.status]}`}>
                {STATUS_LABEL[nextContest.status]}
              </span>
            )}
          </div>
          {loadingContest ? (
            <div className="py-8 text-center">
              <Spinner label="Loading next contest" />
            </div>
          ) : nextContest ? (
            <>
              <p className={`mt-2 text-sm font-bold ${platform?.text || 'text-cf'}`}>{nextContest.platformName}</p>
              <p className="text-xl font-bold leading-snug">{nextContest.title}</p>
              <p className="mt-1 text-sm text-muted">
                {formatDateTime(nextContest.startTime, tz)} {formatTimeZoneName(tz, new Date(nextContest.startTime))} · Duration {formatDuration(nextContest.duration)}
              </p>
              <div className="mt-4"><ContestCountdown contest={nextContest} large /></div>
              <p className="mt-3 inline-flex items-center gap-1.5 text-xs text-muted">
                <span className="h-2 w-2 rounded-full bg-pine" /> Reminder 1 hour before when added to Google Calendar
              </p>
            </>
          ) : (
            <p className="mt-3 text-sm text-muted">No upcoming contests found right now. Sign in to view the full schedule.</p>
          )}
        </div>
      </section>

      <section aria-labelledby="how">
        <h2 id="how" className="text-2xl font-extrabold tracking-tight">How it works</h2>
        <ol className="mt-6 grid gap-6 md:grid-cols-3">
          {STEPS.map((s) => (
            <li key={s.title} className="border-t-2 border-ink pt-4">
              <h3 className="text-lg font-bold">{s.title}</h3>
              <p className="mt-1.5 text-muted">{s.text}</p>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
