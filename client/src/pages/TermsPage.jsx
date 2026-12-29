import { Link } from 'react-router-dom';

const SUPPORT_EMAIL = 'barnwalaaditya5@gmail.com';
const UPDATED_DATE = 'December 25, 2026';

export default function TermsPage() {
  return (
    <article className="mx-auto max-w-3xl space-y-8">
      <header className="space-y-2 border-b border-line pb-6">
        <p className="text-xs font-semibold text-muted">Legal · Updated {UPDATED_DATE}</p>
        <h1 className="text-3xl font-extrabold tracking-tight">Terms of Service</h1>
        <p className="text-muted">
          By accessing or using Contestline, you agree to these Terms of Service.
        </p>
      </header>

      <section className="space-y-3">
        <h2 className="text-xl font-bold">1. Service Description</h2>
        <p className="text-sm leading-relaxed text-ink">
          Contestline aggregates upcoming competitive programming contest schedules from public platforms (Codeforces, LeetCode, CodeChef, and AtCoder), optionally syncs reminders to your Google Calendar, and provides contest performance analytics and study recommendations.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold">2. Third-Party Schedules &amp; Availability</h2>
        <p className="text-sm leading-relaxed text-ink">
          Contest dates, durations, and historical submission metrics are retrieved from third-party public feeds and APIs. While we strive to keep schedules accurate and updated, Contestline is not responsible for last-minute changes, cancellations, or outages on Codeforces, LeetCode, CodeChef, AtCoder, clist.by, or Google Calendar. Always verify critical start times on the host platform.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold">3. User Accounts &amp; Acceptable Use</h2>
        <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-ink">
          <li>You are responsible for actions taken under your signed-in account.</li>
          <li>Do not abuse API endpoints, attempt to access another user&apos;s data, or disrupt Contestline&apos;s availability.</li>
          <li>You may only import contest or problem history that you are authorized to use.</li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold">4. Disclaimer</h2>
        <p className="text-sm leading-relaxed text-ink">
          Contestline is provided &ldquo;as is&rdquo; without warranties of any kind. Performance insights and study roadmaps are informational coaching aids and are not guarantees of contest ratings or interview outcomes.
        </p>
      </section>

      <section className="space-y-2 border-t border-line pt-6">
        <h2 className="text-xl font-bold">5. Contact</h2>
        <p className="text-sm text-muted">
          Questions about these terms:{' '}
          <a href={`mailto:${SUPPORT_EMAIL}`} className="font-semibold text-pine-dark underline underline-offset-2">
            {SUPPORT_EMAIL}
          </a>
        </p>
        <p className="pt-2 text-sm">
          <Link to="/" className="font-semibold text-pine-dark hover:underline">&larr; Back to Contestline</Link>
          <span className="mx-2 text-muted">·</span>
          <Link to="/privacy" className="font-semibold text-pine-dark hover:underline">Privacy Policy</Link>
        </p>
      </section>
    </article>
  );
}
