import { describe, expect, test, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext.jsx';
import { buildGoogleCalendarUrl } from './calendarExport.js';
import CalendarButton from '../components/calendar/CalendarButton.jsx';

const SAMPLE_CONTEST = {
  id: 'cf-999',
  platform: 'codeforces',
  platformName: 'Codeforces',
  title: 'Round 999 (Div. 2), Finals; Special',
  url: 'https://codeforces.com/contest/999',
  startTime: '2026-12-26T14:35:00.000Z',
  endTime: '2026-12-26T16:35:00.000Z',
  duration: 7200,
  status: 'upcoming',
  syncState: null,
};

describe('calendarExport utilities', () => {
  test('buildGoogleCalendarUrl creates a valid zero-OAuth Google Calendar render URL', () => {
    const url = new URL(buildGoogleCalendarUrl(SAMPLE_CONTEST));
    expect(url.origin + url.pathname).toBe('https://calendar.google.com/calendar/render');
    expect(url.searchParams.get('action')).toBe('TEMPLATE');
    expect(url.searchParams.get('text')).toBe('[Codeforces] Round 999 (Div. 2), Finals; Special');
    expect(url.searchParams.get('dates')).toBe('20261226T143500Z/20261226T163500Z');
    expect(url.searchParams.get('location')).toBe('https://codeforces.com/contest/999');
    expect(url.searchParams.get('details')).toContain('https://codeforces.com/contest/999');
  });

  test('strips unsafe non-http URLs from exported calendar entries', () => {
    const bad = { ...SAMPLE_CONTEST, url: 'javascript:alert(1)' };
    const url = new URL(buildGoogleCalendarUrl(bad));
    expect(url.searchParams.get('location')).toBeNull();
    expect(url.searchParams.get('details')).not.toContain('javascript:');
  });
});

describe('CalendarButton component', () => {
  test('renders a single direct Add to Calendar link when Calendar API is not connected', () => {
    const authValue = {
      user: { id: 'u1', calendar: { connected: false, reauthRequired: false } },
      status: 'authenticated',
      refresh: vi.fn(),
      connectCalendar: vi.fn(),
    };
    render(
      <AuthContext.Provider value={authValue}>
        <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          <CalendarButton contest={SAMPLE_CONTEST} syncState={null} />
        </MemoryRouter>
      </AuthContext.Provider>
    );

    const gcalLink = screen.getByRole('link', { name: 'Add to Calendar' });
    expect(gcalLink).toHaveAttribute('href', expect.stringContaining('https://calendar.google.com/calendar/render?'));
    expect(gcalLink).toHaveAttribute('target', '_blank');
    expect(screen.queryByRole('button', { name: '.ics' })).not.toBeInTheDocument();
  });

  test('renders a single Add to Calendar sync button when Google Calendar API is connected', () => {
    const authValue = {
      user: { id: 'u1', calendar: { connected: true, reauthRequired: false } },
      status: 'authenticated',
      refresh: vi.fn(),
      connectCalendar: vi.fn(),
    };
    render(
      <AuthContext.Provider value={authValue}>
        <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          <CalendarButton contest={SAMPLE_CONTEST} syncState={null} />
        </MemoryRouter>
      </AuthContext.Provider>
    );

    expect(screen.getByRole('button', { name: 'Add to Calendar' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '.ics' })).not.toBeInTheDocument();
  });
});
