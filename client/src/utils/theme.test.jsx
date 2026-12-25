import { describe, expect, test, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ThemeProvider, THEME_STORAGE_KEY } from '../context/ThemeContext.jsx';
import Navbar from '../components/layout/Navbar.jsx';

vi.mock('../hooks/useAuth.js', () => ({
  useAuth: () => ({ user: null, status: 'unauthenticated', isSigningIn: false, login: vi.fn(), logout: vi.fn() }),
}));

describe('Seamless Dark Mode Toggle', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.classList.remove('dark');
    delete document.documentElement.dataset.theme;
  });

  test('toggles .dark class on html element, persists in localStorage, and switches aria-label', () => {
    render(
      <MemoryRouter>
        <ThemeProvider>
          <Navbar />
        </ThemeProvider>
      </MemoryRouter>
    );

    const toggle = screen.getByRole('button', { name: 'Switch to dark mode' });
    expect(toggle).toHaveAttribute('aria-pressed', 'false');
    expect(document.documentElement.classList.contains('dark')).toBe(false);

    fireEvent.click(toggle);

    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
    const lightBtn = screen.getByRole('button', { name: 'Switch to light mode' });
    expect(lightBtn).toHaveAttribute('aria-pressed', 'true');

    fireEvent.click(lightBtn);
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('light');
  });

  test('restores saved dark preference on mount', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'dark');

    render(
      <MemoryRouter>
        <ThemeProvider>
          <Navbar />
        </ThemeProvider>
      </MemoryRouter>
    );

    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(screen.getByRole('button', { name: 'Switch to light mode' })).toHaveAttribute('aria-pressed', 'true');
  });
});
