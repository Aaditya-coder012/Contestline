import { Link } from 'react-router-dom';

export default function Footer() {
  return (
    <footer className="mt-12 border-t border-line sm:mt-16">
      <div className="mx-auto flex max-w-6xl flex-col gap-2 px-3 pb-20 pt-5 text-sm text-muted sm:flex-row sm:items-center sm:justify-between sm:px-4 sm:py-6">
        <p className="max-w-prose">Contestline keeps coding contests on your calendar and tracks your competitive programming growth.</p>
        <div className="flex flex-wrap items-center gap-3">
          <Link to="/privacy" className="whitespace-nowrap hover:text-ink hover:underline">Privacy Policy</Link>
          <span aria-hidden="true">·</span>
          <Link to="/terms" className="whitespace-nowrap hover:text-ink hover:underline">Terms of Service</Link>
        </div>
      </div>
    </footer>
  );
}
