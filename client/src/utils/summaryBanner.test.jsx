import { afterEach, describe, expect, test, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ContestSummaryBanner from '../components/contest/ContestSummaryBanner.jsx';

afterEach(() => vi.useRealTimers());

describe('ContestSummaryBanner', () => {
  test('renders upcoming synced counts, live indicator, weekly count, and countdown to next contest', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-29T12:00:00Z'));

    const summary = {
      upcoming: 4,
      live: 1,
      active: 5,
      syncedUpcoming: 2,
      thisWeek: 3,
      nextContest: {
        id: 'cf-101',
        title: 'Round 101',
        platform: 'codeforces',
        platformName: 'Codeforces',
        startTime: '2026-12-29T17:30:00.000Z',
        endTime: '2026-12-29T19:30:00.000Z',
      },
    };

    render(
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <ContestSummaryBanner summary={summary} loading={false} calendarConnected />
      </MemoryRouter>
    );

    expect(screen.getByLabelText('Upcoming contest summary')).toBeInTheDocument();
    expect(screen.getByText('Synced upcoming')).toBeInTheDocument();
    expect(screen.getByText('of 5')).toBeInTheDocument();
    expect(screen.getByText('40%')).toBeInTheDocument();
    expect(screen.getByText('1 live now')).toBeInTheDocument();
    expect(screen.getByText('5h 30m')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Codeforces · Round 101/i })).toHaveAttribute('href', '/contests/cf-101');
  });

  test('renders empty state gracefully when no upcoming contests exist', () => {
    render(
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <ContestSummaryBanner
          summary={{ upcoming: 0, live: 0, active: 0, syncedUpcoming: 0, thisWeek: 0, nextContest: null }}
          loading={false}
          calendarConnected={false}
        />
      </MemoryRouter>
    );

    expect(screen.getByText('No contests live now')).toBeInTheDocument();
    expect(screen.getByText('No upcoming contests')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Sync' })).toHaveAttribute('href', '/settings');
  });

  test('renders monthly attendance and achievement summary strip when contest history is available', () => {
    render(
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <ContestSummaryBanner
          summary={{
            upcoming: 2,
            live: 0,
            active: 2,
            syncedUpcoming: 1,
            thisWeek: 1,
            nextContest: null,
            monthlyAchievement: {
              hasData: true,
              totalContests: 18,
              thisMonthContests: 4,
              monthlyGoal: 4,
              tier: 'Dedicated',
              activeStreakMonths: 3,
              performance: { monthRatingDelta: 34 },
            },
          }}
          loading={false}
          calendarConnected
        />
      </MemoryRouter>
    );

    expect(screen.getByText(/attended all-time/i)).toBeInTheDocument();
    expect(screen.getByText('Dedicated')).toBeInTheDocument();
    expect(screen.getByText('3 mo streak')).toBeInTheDocument();
    expect(screen.getByText('+34 rating this month')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'View performance' })).toHaveAttribute('href', '/analyst');
  });
});
