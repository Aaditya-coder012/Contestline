import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth.js';
import { useTheme } from '../../hooks/useTheme.js';
import Button from '../common/Button.jsx';
import BrandLogo from '../common/BrandLogo.jsx';

const link = ({ isActive }) =>
  `whitespace-nowrap shrink-0 rounded px-2 py-1 text-sm font-semibold ${
    isActive ? 'text-pine-dark underline decoration-2 underline-offset-8' : 'text-muted hover:text-ink'
  }`;

const mobileLink = ({ isActive }) =>
  `block rounded-md px-3 py-2 text-sm font-semibold transition-colors ${
    isActive ? 'bg-pine-soft text-pine-dark' : 'text-ink hover:bg-surface'
  }`;

function ThemeToggleButton() {
  const { isDark, toggleTheme } = useTheme();
  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      aria-pressed={isDark}
      title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-line bg-surface text-ink transition-colors hover:border-ink/40 hover:bg-paper"
    >
      {isDark ? (
        <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" strokeLinecap="round" />
        </svg>
      ) : (
        <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
    </button>
  );
}

export default function Navbar() {
  const { user, status, isSigningIn, login, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  const onSignIn = async () => {
    const u = await login();
    if (u) navigate('/dashboard');
  };

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-paper/95 backdrop-blur transition-colors duration-200">
      <nav className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 py-2.5 sm:gap-4 sm:px-4 sm:py-3" aria-label="Main">
        <Link to="/" className="flex min-w-0 shrink-0 items-center gap-2 whitespace-nowrap text-base font-extrabold tracking-tight sm:gap-2.5 sm:text-lg">
          <BrandLogo className="h-7 w-7 shrink-0 sm:h-8 sm:w-8" />
          <span>Contestline</span>
        </Link>

        <div className="flex shrink-0 items-center gap-2 md:gap-3">
          {/* Desktop nav links */}
          {user && (
            <div className="hidden items-center gap-3 md:flex">
              <NavLink to="/" end className={link}>Home</NavLink>
              <NavLink to="/dashboard" className={link}>Contests</NavLink>
              <NavLink to="/analyst" className={link}>AI Performance Analyst</NavLink>
              <NavLink to="/settings" className={link}>Settings</NavLink>
            </div>
          )}

          <ThemeToggleButton />

          {/* Desktop user/sign-in controls */}
          {user ? (
            <div className="hidden items-center gap-3 md:flex">
              {user.avatar && <img src={user.avatar} alt="" referrerPolicy="no-referrer" className="h-8 w-8 shrink-0 rounded-full" />}
              <Button variant="ghost" size="sm" className="whitespace-nowrap shrink-0" onClick={logout}>Sign out</Button>
            </div>
          ) : (
            status !== 'loading' && (
              <Button size="sm" className="whitespace-nowrap shrink-0 px-3 text-xs sm:text-sm" onClick={onSignIn} disabled={isSigningIn}>
                {isSigningIn ? 'Signing in…' : (
                  <>
                    Sign in<span className="hidden sm:inline"> with Google</span>
                  </>
                )}
              </Button>
            )
          )}

          {/* Mobile menu toggle */}
          {user && (
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-expanded={menuOpen}
              aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-line bg-surface text-ink transition-colors hover:border-ink/40 md:hidden"
            >
              {menuOpen ? (
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
                  <path d="M18 6 6 18M6 6l12 12" />
                </svg>
              ) : (
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
                  <path d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              )}
            </button>
          )}
        </div>
      </nav>

      {/* Mobile dropdown menu */}
      {user && menuOpen && (
        <div className="border-t border-line bg-paper px-3 py-3 md:hidden">
          <div className="space-y-1">
            <NavLink to="/" end className={mobileLink}>Home</NavLink>
            <NavLink to="/dashboard" className={mobileLink}>Contests</NavLink>
            <NavLink to="/analyst" className={mobileLink}>AI Performance Analyst</NavLink>
            <NavLink to="/settings" className={mobileLink}>Settings</NavLink>
          </div>
          <div className="mt-3 flex items-center justify-between gap-3 border-t border-line pt-3">
            <div className="flex min-w-0 items-center gap-2.5">
              {user.avatar && <img src={user.avatar} alt="" referrerPolicy="no-referrer" className="h-7 w-7 shrink-0 rounded-full" />}
              <span className="truncate text-xs font-medium text-muted">{user.name || user.email}</span>
            </div>
            <Button variant="secondary" size="sm" className="whitespace-nowrap shrink-0" onClick={logout}>Sign out</Button>
          </div>
        </div>
      )}
    </header>
  );
}
