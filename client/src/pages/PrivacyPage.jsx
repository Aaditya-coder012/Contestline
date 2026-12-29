import { Link } from 'react-router-dom';

const SUPPORT_EMAIL = 'barnwalaaditya5@gmail.com';
const UPDATED_DATE = 'December 25, 2026';

export default function PrivacyPage() {
  return (
    <article className="mx-auto max-w-3xl space-y-8">
      <header className="space-y-2 border-b border-line pb-6">
        <p className="text-xs font-semibold text-muted">Legal · Updated {UPDATED_DATE}</p>
        <h1 className="text-3xl font-extrabold tracking-tight">Privacy Policy</h1>
        <p className="text-muted">
          This Privacy Policy explains how Contestline collects, uses, and protects your information when you use our coding contest tracker, Google Calendar sync, and AI Performance Analyst.
        </p>
      </header>

      <section className="space-y-3">
        <h2 className="text-xl font-bold">1. Information We Collect</h2>
        <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-ink">
          <li>
            <strong>Google Account Information:</strong> When you sign in with Google, we receive your basic profile information (name, email address, and profile picture) to create and maintain your Contestline account.
          </li>
          <li>
            <strong>Google Calendar Access (Optional):</strong> Only if you explicitly connect Google Calendar in Settings, Contestline requests the <code className="rounded bg-paper px-1.5 py-0.5 text-xs">calendar.events</code> permission solely to create, update, or remove coding contest reminder events on your primary calendar.
          </li>
          <li>
            <strong>Competitive Programming Data (Optional):</strong> If you use the AI Performance Analyst, you may provide public handles (Codeforces, LeetCode, or CodeChef) or manually import CSV/JSON contest and problem history (including AtCoder).
          </li>
          <li>
            <strong>Preferences &amp; Chat History:</strong> We store your followed platforms, automatic sync preference, study plan progress, and assistant conversation history so your experience persists across sessions. Theme and timezone preferences are stored locally in your browser.
          </li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold">2. How We Use Google User Data</h2>
        <p className="text-sm leading-relaxed text-ink">
          Contestline&apos;s use and transfer of information received from Google APIs adheres to the{' '}
          <a
            href="https://developers.google.com/terms/api-services-user-data-policy"
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-pine-dark underline underline-offset-2"
          >
            Google API Services User Data Policy
          </a>
          , including the Limited Use requirements.
        </p>
        <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-ink">
          <li>We only access Google Calendar events created by Contestline to manage your contest reminders.</li>
          <li>We do not sell, rent, or share your Google user data with advertisers or data brokers.</li>
          <li>We do not use your Google Calendar data or email address to train AI models.</li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold">3. Storage &amp; Security</h2>
        <p className="text-sm leading-relaxed text-ink">
          Google Calendar access tokens granted through popup sign-in are kept strictly in browser memory during your active session and are not saved in <code className="rounded bg-paper px-1.5 py-0.5 text-xs">localStorage</code> or <code className="rounded bg-paper px-1.5 py-0.5 text-xs">sessionStorage</code>. Account records and analytics are scoped strictly to your authenticated user ID.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold">4. Your Controls &amp; Data Deletion</h2>
        <p className="text-sm leading-relaxed text-ink">
          You can disconnect Google Calendar, disable automatic sync, or clear simulated analyst data at any time in the app. You can also revoke Contestline&apos;s access from your{' '}
          <a
            href="https://myaccount.google.com/permissions"
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-pine-dark underline underline-offset-2"
          >
            Google Account Permissions
          </a>{' '}
          page. To request complete deletion of your account data, email us at the address below.
        </p>
      </section>

      <section className="space-y-2 border-t border-line pt-6">
        <h2 className="text-xl font-bold">5. Contact</h2>
        <p className="text-sm text-muted">
          Questions or data deletion requests:{' '}
          <a href={`mailto:${SUPPORT_EMAIL}`} className="font-semibold text-pine-dark underline underline-offset-2">
            {SUPPORT_EMAIL}
          </a>
        </p>
        <p className="pt-2 text-sm">
          <Link to="/" className="font-semibold text-pine-dark hover:underline">&larr; Back to Contestline</Link>
          <span className="mx-2 text-muted">·</span>
          <Link to="/terms" className="font-semibold text-pine-dark hover:underline">Terms of Service</Link>
        </p>
      </section>
    </article>
  );
}
