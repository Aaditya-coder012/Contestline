import { describe, expect, test, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import ContestForecastCharts from '../components/contest/ContestForecastCharts.jsx';

vi.mock('recharts', async () => {
  const actual = await vi.importActual('recharts');
  return {
    ...actual,
    ResponsiveContainer: ({ children }) => <div style={{ width: 600, height: 220 }}>{children}</div>,
  };
});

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

    render(<ContestForecastCharts forecast={forecast} loading={false} />);

    expect(screen.getByText('Contest frequency')).toBeInTheDocument();
    expect(screen.getByText('8 scheduled')).toBeInTheDocument();
    expect(screen.getByText('Difficulty distribution')).toBeInTheDocument();
    expect(screen.getByText('Beginner')).toBeInTheDocument();
    expect(screen.getByText('Intermediate')).toBeInTheDocument();
    expect(screen.getByText('Advanced')).toBeInTheDocument();
    expect(screen.queryByText('Open')).not.toBeInTheDocument();
  });

  test('renders clean empty states when no contests fall in the next 30 days', () => {
    render(
      <ContestForecastCharts
        forecast={{
          totalInMonth: 0,
          weekly: [],
          difficulty: [{ tier: 'Beginner', count: 0 }],
        }}
        loading={false}
      />
    );

    expect(screen.getByText('No contests scheduled in the next 30 days.')).toBeInTheDocument();
    expect(screen.getByText('No difficulty data available yet.')).toBeInTheDocument();
  });
});
