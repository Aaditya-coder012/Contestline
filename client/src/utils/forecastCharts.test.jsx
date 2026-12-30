import { describe, expect, test, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { fireEvent, render, screen } from '@testing-library/react';
import ContestForecastCharts from '../components/contest/ContestForecastCharts.jsx';

vi.mock('recharts', async () => {
  const actual = await vi.importActual('recharts');
  return {
    ...actual,
    ResponsiveContainer: ({ children }) => <div style={{ width: 600, height: 220 }}>{children}</div>,
  };
});

const routerFuture = { v7_startTransition: true, v7_relativeSplatPath: true };

describe('ContestForecastCharts', () => {
  test('renders frequency and difficulty distribution charts with real counts', () => {
    const forecast = {
      totalInMonth: 8,
      weekly: [
        { label: 'Wk 1', range: 'Dec 29 – Jan 4', codeforces: 1, leetcode: 1, codechef: 1, atcoder: 1, total: 4 },
        { label: 'Wk 2', range: 'Jan 5 – Jan 11', codeforces: 0, leetcode: 1, codechef: 0, atcoder: 1, total: 2 },
        { label: 'Wk 3', range: 'Jan 12 – Jan 18', codeforces: 1, leetcode: 0, codechef: 0, atcoder: 0, total: 1 },
        { label: 'Wk 4', range: 'Jan 19 – Jan 28', codeforces: 0, leetcode: 0, codechef: 1, atcoder: 0, total: 1 },
      ],
      difficulty: [
        { tier: 'Beginner', count: 4 },
        { tier: 'Intermediate', count: 3 },
        { tier: 'Advanced', count: 1 },
        { tier: 'Open', count: 0 },
      ],
    };

    render(
      <MemoryRouter future={routerFuture}>
        <ContestForecastCharts forecast={forecast} loading={false} />
      </MemoryRouter>
    );

    expect(screen.getByText('Contest frequency')).toBeInTheDocument();
    expect(screen.getByText('8 scheduled')).toBeInTheDocument();
    expect(screen.getByText('Difficulty distribution')).toBeInTheDocument();
    expect(screen.getByText('Beginner')).toBeInTheDocument();
    expect(screen.getByText('Intermediate')).toBeInTheDocument();
    expect(screen.getByText('Advanced')).toBeInTheDocument();
    expect(screen.queryByText('Open')).not.toBeInTheDocument();
  });

  test('switches to Monthly given view and displays monthly achievement metrics', () => {
    const forecast = {
      totalInMonth: 5,
      weekly: [{ label: 'Wk 1', range: 'Dec 29 – Jan 4', codeforces: 2, leetcode: 1, codechef: 1, atcoder: 1, total: 5 }],
      difficulty: [{ tier: 'Beginner', count: 3 }],
    };
    const monthlyAchievement = {
      hasData: true,
      isSimulated: false,
      currentMonthLabel: 'December 2026',
      monthlyGoal: 4,
      thisMonthContests: 3,
      lastMonthContests: 1,
      totalContests: 12,
      tier: 'Consistent',
      nextTierLabel: 'Dedicated',
      contestsToNextTier: 1,
      activeStreakMonths: 4,
      bestMonth: { label: 'Oct', range: 'October 2026', total: 4 },
      platformTotals: [
        { platform: 'codeforces', label: 'Codeforces', count: 7 },
        { platform: 'leetcode', label: 'LeetCode', count: 5 },
      ],
      performance: {
        avgProblemsSolved: 3.1,
        totalProblemsSolved: 37,
        bestRank: 412,
        totalRatedContests: 10,
        positiveRounds: 6,
        monthRatingDelta: 48,
        latestRating: {
          platform: 'codeforces',
          label: 'Codeforces',
          rating: 1520,
          change: 24,
        },
      },
      monthly: [
        { label: 'Sep', range: 'September 2026', codeforces: 1, leetcode: 1, codechef: 0, atcoder: 0, manual: 0, total: 2, solvedProblems: 6, ratingDelta: 15 },
        { label: 'Oct', range: 'October 2026', codeforces: 2, leetcode: 1, codechef: 1, atcoder: 0, manual: 0, total: 4, solvedProblems: 12, ratingDelta: 30 },
        { label: 'Nov', range: 'November 2026', codeforces: 0, leetcode: 1, codechef: 0, atcoder: 0, manual: 0, total: 1, solvedProblems: 3, ratingDelta: -5 },
        { label: 'Dec', range: 'December 2026', codeforces: 1, leetcode: 1, codechef: 0, atcoder: 1, manual: 0, total: 3, solvedProblems: 10, ratingDelta: 48 },
      ],
    };

    render(
      <MemoryRouter future={routerFuture}>
        <ContestForecastCharts forecast={forecast} monthlyAchievement={monthlyAchievement} loading={false} />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', { name: 'Monthly given' }));

    expect(screen.getByText('3 this month')).toBeInTheDocument();
    expect(screen.getByText('Consistent')).toBeInTheDocument();
    expect(screen.getByText(/\+2 vs last month/)).toBeInTheDocument();
    expect(screen.getByText('1 more for Dedicated')).toBeInTheDocument();
    expect(screen.getByText('12')).toBeInTheDocument();
    expect(screen.getByText('CF 7 · LC 5')).toBeInTheDocument();
    expect(screen.getByText('4 mo')).toBeInTheDocument();
    expect(screen.getByText('Best: 4 (Oct)')).toBeInTheDocument();
    expect(screen.getByText('3.1/round')).toBeInTheDocument();
    expect(screen.getByText('+48')).toBeInTheDocument();
    expect(screen.getByText('6/10 positive')).toBeInTheDocument();
    expect(screen.getByText('Codeforces 1520')).toBeInTheDocument();
    expect(screen.getByText('#412')).toBeInTheDocument();
  });

  test('renders clean empty states when no contests fall in the next 30 days', () => {
    render(
      <MemoryRouter future={routerFuture}>
        <ContestForecastCharts
          forecast={{
            totalInMonth: 0,
            weekly: [],
            difficulty: [{ tier: 'Beginner', count: 0 }],
          }}
          loading={false}
        />
      </MemoryRouter>
    );

    expect(screen.getByText('No contests scheduled in the next 30 days.')).toBeInTheDocument();
    expect(screen.getByText('No difficulty data available yet.')).toBeInTheDocument();
  });
});
