function toUtcCompact(isoOrDate) {
  const d = isoOrDate instanceof Date ? isoOrDate : new Date(isoOrDate);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

function safeContestUrl(raw) {
  return typeof raw === 'string' && /^https?:\/\//i.test(raw.trim()) ? raw.trim() : '';
}

export function buildGoogleCalendarUrl(contest) {
  if (!contest?.startTime || !contest?.endTime) return '#';
  const start = toUtcCompact(contest.startTime);
  const end = toUtcCompact(contest.endTime);
  if (!start || !end) return '#';

  const platformLabel = contest.platformName || contest.platform || 'Coding Contest';
  const title = `[${platformLabel}] ${contest.title || 'Coding Contest'}`;
  const url = safeContestUrl(contest.url);
  const details = [
    `${platformLabel} contest tracked by Contestline.`,
    url ? `Contest link: ${url}` : '',
  ]
    .filter(Boolean)
    .join('\n\n');

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: title,
    dates: `${start}/${end}`,
    details,
  });
  if (url) params.set('location', url);

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}
