import { describe, expect, test, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import {
  buildMonthlyContestFrequency,
  buildMonthlyRatingSeries,
  ContestFrequencyTrendChart,
  RatingTrajectoryChart,
} from '../components/analyst/StatisticsCharts.jsx';

vi.mock('recharts', async () => {
  const actual = await vi.importActual('recharts');
  return {
    ...actual,
    ResponsiveContainer: ({ children }) => <div style={{ width: 640, height: 240 }}>{children}</div>,
  };
});

const SAMPLE_POINTS = [
  { platform: 'codeforces', externalId: 'cf-1', contestName: 'CF Round 1', date: '2026-09-05T14:00:00Z', rank: 1800, oldRating: 1200, newRating: 1260, ratingChange: 60, problemsSolved: 3 },
  { platform: 'leetcode', externalId: 'lc-1', contestName: 'Weekly 400', date: '2026-09-12T02:30:00Z', rank: 1500, oldRating: 1580, newRating: 1620, ratingChange: 40, problemsSolved: 2 },
  { platform: 'codeforces', externalId: 'cf-2', contestName: 'CF Round 2', date: '2026-10-03T14:00:00Z', rank: 1400, oldRating: 1260, newRating: 1320, ratingChange: 60, problemsSolved: 3 },
  { platform: 'codeforces', externalId: 'cf-3', contestName: 'CF Round 3', date: '2026-12-10T14:00:00Z', rank: 980, oldRating: 1320, newRating: 1410, ratingChange: 90, problemsSolved: 4 },
];

describe('StatisticsCharts data helpers', () => {
  test('buildMonthlyRatingSeries keeps each platform on its own series and computes monthly deltas', () => {
    const res = buildMonthlyRatingSeries(SAMPLE_POINTS, 'all');
    expect(res.platforms).toEqual(['codeforces', 'leetcode']);
    expect(res.rows).toHaveLength(3); // Sep, Oct, Dec
    expect(res.rows[0].codeforces).toBe(1260);
    expect(res.rows[0].leetcode).toBe(1620);
    expect(res.rows[0].deltas.codeforces).toBe(60);
    expect(res.rows[2].codeforces).toBe(1410);
    expect(res.rows[2].leetcode).toBeUndefined();
  });

  test('buildMonthlyContestFrequency fills gap months and computes rolling average and cumulative totals', () => {
    const res = buildMonthlyContestFrequency(SAMPLE_POINTS, 'all');
    expect(res.rows.map((r) => r.monthKey)).toEqual(['2026-09', '2026-10', '2026-11', '2026-12']);
    expect(res.rows[2].total).toBe(0); // gap month Nov filled cleanly
    expect(res.rows[3].cumulative).toBe(4);
    expect(res.totalContests).toBe(4);
    expect(res.avgPerMonth).toBe(1);
    expect(res.bestMonth).toMatchObject({ total: 2 });
    expect(res.activeMonths).toBe(3);
  });
});

describe('Interactive Recharts statistics components', () => {
  test('RatingTrajectoryChart toggles between Monthly / By contest and filters by platform', () => {
    render(<RatingTrajectoryChart points={SAMPLE_POINTS} />);

    expect(screen.getByText('4 rated contests')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Monthly rating trajectory chart' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'CF' }));
    expect(screen.getByText('+150 net')).toBeInTheDocument();
    expect(screen.getAllByText('1410')).toHaveLength(2);

    fireEvent.click(screen.getByRole('button', { name: 'By contest' }));
    expect(screen.getByRole('button', { name: 'By contest' })).toHaveAttribute('aria-pressed', 'true');
  });

  test('ContestFrequencyTrendChart switches between 3-mo avg and Cumulative overlay', () => {
    render(<ContestFrequencyTrendChart points={SAMPLE_POINTS} range="all" />);

    expect(screen.getByText(/\/mo avg/)).toBeInTheDocument();
    expect(screen.getByText('3-month average')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Monthly contest frequency trend chart' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Cumulative' }));
    expect(screen.getByText('Cumulative total')).toBeInTheDocument();
  });

  test('renders clean empty states when no contest points are provided', () => {
    const onLoadDemo = vi.fn();
    render(
      <>
        <RatingTrajectoryChart points={[]} onLoadDemo={onLoadDemo} />
        <ContestFrequencyTrendChart points={[]} />
      </>
    );

    expect(screen.getByText(/Rating progression unavailable/i)).toBeInTheDocument();
    expect(screen.getByText(/Monthly contest frequency trends appear once/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Preview Simulated Offline Charts' }));
    expect(onLoadDemo).toHaveBeenCalledTimes(1);
  });
});
