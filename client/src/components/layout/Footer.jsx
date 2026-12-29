import { Link } from 'react-router-dom';

export default function Footer() {
  return (
    <footer className="mt-16 border-t border-line">
      <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 text-sm text-muted sm:flex-row sm:items-center sm:justify-between">
        <p>Contestline keeps coding contests on your calendar and tracks your competitive programming growth.</p>
        <div className="flex flex-wrap items-center gap-3">
          <Link to="/privacy" className="whitespace-nowrap hover:text-ink hover:underline">Privacy Policy</Link>
          <span aria-hidden="true">·</span>
          <Link to="/terms" className="whitespace-nowrap hover:text-ink hover:underline">Terms of Service</Link>
        </div>
      </div>
    </footer>
  );
}
