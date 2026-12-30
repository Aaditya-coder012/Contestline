import { Link } from 'react-router-dom';
import { useReminders } from '../../hooks/useReminders.js';
import { useTimezone } from '../../hooks/useTimezone.js';
import { now as getServerNow } from '../../utils/clock.js';
import { formatDateTime, formatTimeZoneName } from '../../utils/dateFormatter.js';
import { formatMinutesLeft, isSafeHttpUrl } from '../../utils/reminderUtils.js';
import Button from '../common/Button.jsx';

export default function ReminderAlertStack() {
  const { activeAlerts, dismissAlert, snoozeAlert } = useReminders();
  const [tz] = useTimezone();

  if (!activeAlerts.length) return null;

  return (
    <aside
      aria-label="Contest reminder alerts"
      aria-live="assertive"
      className="fixed right-4 top-20 z-50 flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-3"
    >
      {activeAlerts.map((alert) => {
        const timing = alert.isTest
          ? `Test alert · ${alert.leadMinutes} min lead time`
          : formatMinutesLeft(alert.startTime, getServerNow());
        const hasUrl = isSafeHttpUrl(alert.url);
        return (
          <div
            key={alert.key}
            role="alert"
            className="rounded-lg border border-pine/40 bg-surface p-4 shadow-card"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-bold text-pine-dark">
                  {alert.platformName} · {timing}
                </p>
                <p className="mt-0.5 text-sm font-bold leading-snug text-ink">
                  {alert.title}
                </p>
                {!alert.isTest && (
                  <p className="mt-1 text-xs text-muted tabular">
                    {formatDateTime(alert.startTime, tz)} {formatTimeZoneName(tz, new Date(alert.startTime))}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismissAlert(alert.key)}
                aria-label={`Dismiss alert for ${alert.title}`}
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-muted hover:bg-paper hover:text-ink"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="h-4 w-4" aria-hidden="true">
                  <path d="M18 6 6 18M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              {hasUrl && (
                <Button as="a" size="sm" href={alert.url} target="_blank" rel="noopener noreferrer">
                  Open contest
                </Button>
              )}
              {alert.contestId && (
                <Button as={Link} variant="secondary" size="sm" to={`/contests/${alert.contestId}`} onClick={() => dismissAlert(alert.key)}>
                  Details
                </Button>
              )}
              {!alert.isTest && (
                <Button variant="ghost" size="sm" onClick={() => snoozeAlert(alert, 5)}>
                  Snooze 5m
                </Button>
              )}
              <Button variant="ghost" size="sm" onClick={() => dismissAlert(alert.key)}>
                Dismiss
              </Button>
            </div>
          </div>
        );
      })}
    </aside>
  );
}
