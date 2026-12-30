import { describe, expect, test, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import HandleImportPanel from '../components/analyst/HandleImportPanel.jsx';
import PerformanceOverview from '../components/analyst/PerformanceOverview.jsx';
import TopicHeatmap from '../components/analyst/TopicHeatmap.jsx';
import StrengthsWeaknesses from '../components/analyst/StrengthsWeaknesses.jsx';
import ActionRoadmap from '../components/analyst/ActionRoadmap.jsx';
import ReportComparison from '../components/analyst/ReportComparison.jsx';
import MentorChat from '../components/analyst/MentorChat.jsx';

vi.mock('recharts', async () => {
  const actual = await vi.importActual('recharts');
  return {
    ...actual,
    ResponsiveContainer: ({ children }) => <div style={{ width: 640, height: 240 }}>{children}</div>,
  };
});

describe('AI Performance Analyst UI components', () => {
  test('HandleImportPanel exposes Load Simulated Offline Data and Clear Demo Data buttons', () => {
    const onLoadDemo = vi.fn();
    const onClearDemo = vi.fn();
    render(
      <HandleImportPanel
        handles={{ codeforces: 'demo_cf_coder', leetcode: '', codechef: '' }}
        platformStatus={{ codeforces: { connected: true, handle: 'demo_cf_coder', contestCount: 4, problemCount: 25 } }}
        isSimulated={true}
        syncing={false}
        importing={false}
        onSync={vi.fn()}
        onImport={vi.fn()}
        onLoadDemo={onLoadDemo}
        onClearDemo={onClearDemo}
      />
    );

    expect(screen.getByText('Simulated')).toBeInTheDocument();
    expect(screen.getByRole('checkbox')).not.toBeChecked();
    fireEvent.click(screen.getByRole('button', { name: 'Reset Simulated Data' }));
    expect(onLoadDemo).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Clear Demo Data' }));
    expect(onClearDemo).toHaveBeenCalledTimes(1);
  });

  test('HandleImportPanel shows profile solvedCount when problem logs are empty', () => {
    render(
      <HandleImportPanel
        handles={{ codeforces: '', leetcode: 'neal_wu', codechef: '' }}
        platformStatus={{
          leetcode: { connected: true, handle: 'neal_wu', contestCount: 51, problemCount: 0, solvedCount: 253 },
        }}
        isSimulated={false}
        syncing={false}
        importing={false}
        onSync={vi.fn()}
        onImport={vi.fn()}
      />
    );
    expect(screen.getByText(/51 contests · 253 solved/i)).toBeInTheDocument();
  });

  test('PerformanceOverview shows submission stats, separate platform cards, LeetCode difficultyTotals, and time-range filters', () => {
    const onLoadDemo = vi.fn();
    const onTimeRangeChange = vi.fn();
    const { rerender } = render(
      <PerformanceOverview
        onLoadDemo={onLoadDemo}
        analytics={{
          dataAvailability: { hasAnyData: false, hasContestData: false, hasProblemData: false, hasAttemptVerdictData: false },
          overall: {
            totalContests: 0,
            totalProblemsAttempted: 0,
            totalProblemsSolved: 0,
            overallSuccessRate: null,
            overallAcceptanceRate: null,
            averageProblemsSolvedPerContest: null,
            consistency: { label: 'Insufficient Data' },
            recentVsHistorical: { accuracyTrend: 'Insufficient Data', recentAvgSolved: null, historicalAvgSolved: null },
          },
          ratingProgression: [],
          acceptanceOverTime: [],
          difficultyAnalysis: [{ tier: 'Easy', attempted: 0, solved: 0, successRate: null }],
        }}
      />
    );
    expect(screen.getAllByText('Unavailable').length).toBeGreaterThan(0);
    expect(screen.getByText('No data')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Preview Simulated Offline Charts' }));
    expect(onLoadDemo).toHaveBeenCalledTimes(1);

    rerender(
      <PerformanceOverview
        onTimeRangeChange={onTimeRangeChange}
        analytics={{
          dataAvailability: { hasAnyData: true, hasContestData: true, hasProblemData: true, hasAttemptVerdictData: true },
          overall: {
            totalContests: 2,
            totalProblemsAttempted: 10,
            totalProblemsSolved: 7,
            totalSubmissions: 14,
            acceptedSubmissions: 7,
            unsuccessfulSubmissions: 7,
            overallAcceptanceRate: 50,
            overallSuccessRate: 70,
            averageProblemsSolvedPerContest: 3,
            consistency: { label: 'Insufficient Data' },
            practiceConsistency: { totalActiveDays: 12, totalActiveWeeks: 4, activeDaysLast30d: 8 },
            highestDifficultySolved: { summary: 'CF 1600 / LC Medium' },
            mostPracticedTopic: { topic: 'Dynamic Programming' },
            recentVsHistorical: { accuracyTrend: 'Improving', recentAvgSolved: 3, historicalAvgSolved: 2 },
          },
          platformBreakdown: [
            { platform: 'codeforces', label: 'Codeforces', handle: 'alice_cf', uniqueSolved: 5, uniqueAttempted: 7, contestsCount: 1, currentRating: 1450, latestRatingChange: 40, successRate: 71, ratingBands: [{ band: '800–1199', attempted: 2, solved: 2 }] },
            { platform: 'leetcode', label: 'LeetCode', handle: 'alice_lc', uniqueSolved: 2, uniqueAttempted: 3, contestsCount: 1, currentRating: 1700, latestRatingChange: 55, successRate: 67, highestDifficultySolved: 'Medium', difficultyDistribution: { Easy: { solved: 0 }, Medium: { solved: 0 }, Hard: { solved: 0 } }, difficultyTotals: { Easy: { count: 42 }, Medium: { count: 85 }, Hard: { count: 17 } } },
          ],
          ratingProgression: [
            { platform: 'codeforces', externalId: '1', contestName: 'CF 1', date: '2026-10-01T00:00:00Z', newRating: 1400, ratingChange: 40 },
            { platform: 'leetcode', externalId: '2', contestName: 'LC 1', date: '2026-10-10T00:00:00Z', newRating: 1700, ratingChange: 55 },
          ],
          acceptanceOverTime: [{ period: '2026-10', attempted: 10, solved: 7, successRate: 70 }],
          trendsByRange: {
            '7d': { problemsSolved: 3, problemsAttempted: 4, acceptanceRate: 75, contestsCount: 1, monthlyActivity: [{ period: '2026-10', attempted: 4, solved: 3, successRate: 75 }], improvingTopics: ['Binary Search'], decliningTopics: [] },
            all: { problemsSolved: 7, problemsAttempted: 10, acceptanceRate: 70, contestsCount: 2, monthlyActivity: [{ period: '2026-10', attempted: 10, solved: 7, successRate: 70 }], improvingTopics: ['Binary Search'], decliningTopics: [] },
          },
          difficultyAnalysis: [{ tier: 'Medium', attempted: 10, solved: 7, successRate: 70 }],
          difficultyTransition: 'Medium → Hard transition',
        }}
      />
    );

    expect(screen.getByText('50%')).toBeInTheDocument();
    expect(screen.getByText('Platform-Wise Statistics')).toBeInTheDocument();
    expect(screen.getByText('1450')).toBeInTheDocument();
    expect(screen.getAllByText('1700').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('All-time Solved Totals')).toBeInTheDocument();
    expect(screen.getByText(/Easy 42 · Medium 85 · Hard 17/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '7D' }));
    expect(onTimeRangeChange).toHaveBeenCalledWith('7d');
  });

  test('PerformanceOverview renders submission volume activity bars and offers View All time activity when short range is empty', () => {
    const onTimeRangeChange = vi.fn();
    render(
      <PerformanceOverview
        timeRange="7d"
        onTimeRangeChange={onTimeRangeChange}
        analytics={{
          dataAvailability: { hasAnyData: true, hasContestData: true, hasProblemData: true, hasAttemptVerdictData: false },
          overall: {
            totalContests: 2,
            totalProblemsAttempted: 0,
            totalProblemsSolved: 253,
            overallSuccessRate: null,
            overallAcceptanceRate: null,
            consistency: { label: 'Insufficient Data' },
            practiceConsistency: { totalActiveDays: 55, totalActiveWeeks: 18, activeDaysLast30d: 4 },
            recentVsHistorical: { accuracyTrend: 'Insufficient Data' },
          },
          platformBreakdown: [],
          ratingProgression: [],
          difficultyAnalysis: [],
          trendsByRange: {
            '7d': { problemsSolved: 0, problemsAttempted: 0, contestsCount: 0, activityMode: 'none', activityBuckets: [] },
            all: {
              problemsSolved: 0,
              problemsAttempted: 0,
              contestsCount: 2,
              activityMode: 'submissions',
              activitySummary: { totalSubmissions: 12, activeDays: 3 },
              activityBuckets: [
                { period: '2026-11', count: 5, attempted: 0, solved: 0, successRate: null },
                { period: '2026-12', count: 7, attempted: 0, solved: 0, successRate: null },
              ],
            },
          },
        }}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'View All time activity' }));
    expect(onTimeRangeChange).toHaveBeenCalledWith('all');
  });

  test('TopicHeatmap supports table filters, heatmap toggle, and inspecting any topic', () => {
    const topics = [
      {
        topic: 'Binary Search',
        category: 'Fundamentals',
        classification: 'Excellent',
        priority: 'Maintenance',
        confidence: 'High',
        problemsAttempted: 10,
        problemsSolved: 9,
        unsuccessfulAttempts: 1,
        aggregateSolvedCount: 0,
        successRate: 90,
        difficultyRange: 'Easy to Medium',
        difficultyDistribution: { Easy: 3, Medium: 6, Hard: 1 },
        recentPerformance: { attempted: 3, solved: 3, successRate: 100 },
        trend: 'Improving',
        failureFrequency: 1,
        topVerdicts: [],
        sampleProblems: [],
      },
      {
        topic: 'Dynamic Programming',
        category: 'Algorithms',
        classification: 'Weak',
        priority: 'High Priority',
        confidence: 'Medium',
        problemsAttempted: 6,
        problemsSolved: 2,
        unsuccessfulAttempts: 4,
        aggregateSolvedCount: 0,
        successRate: 33,
        difficultyRange: 'Medium to Hard',
        difficultyDistribution: { Easy: 1, Medium: 3, Hard: 2 },
        recentPerformance: { attempted: 2, solved: 0, successRate: 0 },
        trend: 'Declining',
        failureFrequency: 9,
        topVerdicts: [{ verdict: 'WRONG_ANSWER', count: 5 }],
        sampleProblems: [],
      },
      {
        topic: 'Fenwick Tree',
        category: 'Data Structures',
        classification: 'Not Practiced',
        priority: 'Explore',
        confidence: 'None',
        problemsAttempted: 0,
        problemsSolved: 0,
        unsuccessfulAttempts: 0,
        aggregateSolvedCount: 0,
        successRate: null,
        difficultyRange: 'Mixed / Unrated',
        difficultyDistribution: { Easy: 0, Medium: 0, Hard: 0 },
        recentPerformance: { attempted: 0, solved: 0, successRate: null },
        failureFrequency: 0,
        topVerdicts: [],
        sampleProblems: [],
      },
    ];

    render(<TopicHeatmap topics={topics} />);
    fireEvent.click(screen.getByRole('button', { name: 'Dynamic Programming' }));
    expect(screen.getByText(/33% success rate/i)).toBeInTheDocument();
    expect(screen.getByText(/WRONG_ANSWER \(5\)/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Not practiced' }));
    expect(screen.getAllByText('Fenwick Tree').length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole('button', { name: 'Category Heatmap' }));
    expect(screen.getByText('Data Structures')).toBeInTheDocument();
  });

  test('StrengthsWeaknesses renders Not Practiced Yet separately from Weakest Topics', () => {
    render(
      <StrengthsWeaknesses
        strengths={[]}
        weaknesses={[
          { topic: 'Dynamic Programming', successRate: 25, unsuccessfulAttempts: 3, difficultyRange: 'Medium', confidence: 'Medium', repeatedPatterns: 'WA (3)', practiceStrategy: 'Drill 1D DP' },
        ]}
        notPracticedTopics={[
          { topic: 'Digit DP', category: 'Advanced Topics', label: 'Not Practiced Yet' },
        ]}
      />
    );
    expect(screen.getByText('Not Practiced Yet (1)')).toBeInTheDocument();
    expect(screen.getByText('Digit DP')).toBeInTheDocument();
  });

  test('ActionRoadmap displays verified recommended problem links, trackable study tasks, and daily prep minutes', () => {
    const onGenerate = vi.fn();
    const onToggleTask = vi.fn();
    const latestReport = {
      _id: 'rep-1',
      dailyMinutes: 90,
      isFallback: true,
      aiReport: {
        summary: 'Focus on Dynamic Programming before your next round.',
        recommendations: ['Practice state transitions daily.'],
        priorityTopics: [{ topic: 'Dynamic Programming', priority: 'High', reason: 'Low rate', focusBeforeNextContest: '1D DP' }],
        nextContestFocus: { readinessSummary: 'Revise 1D DP.', topicsToRevise: ['Dynamic Programming'], targetGoals: ['2 problems'] },
        studyPlan: {
          '7Days': [{ taskId: '7d-0', dayRange: 'Days 1-7', focusTopic: 'DP Sprint', subtopic: '1D DP', dailyMinutes: 90, recommendedDifficulty: 'Medium', objectives: ['Solve 7 DP'], expectedOutcome: '70%+ DP rate', targetProblemsCount: 7, drillType: 'Timed', completed: false }],
          '14Days': [{ taskId: '14d-0', dayRange: 'Days 8-14', focusTopic: 'Graph Build', dailyMinutes: 90, objectives: ['Solve 10 Graphs'], targetProblemsCount: 10, drillType: 'Mixed', completed: false }],
          '30Days': [{ taskId: '30d-0', dayRange: 'Days 15-30', focusTopic: 'Full Contests', dailyMinutes: 90, objectives: ['4 virtual contests'], targetProblemsCount: 16, drillType: 'Virtual', completed: false }],
        },
      },
    };

    render(
      <ActionRoadmap
        latestReport={latestReport}
        reportStale={false}
        hasAnyData={true}
        generating={false}
        onGenerate={onGenerate}
        onToggleTask={onToggleTask}
        recommendedProblems={[
          { name: 'House Robber', platform: 'leetcode', difficulty: 'Medium', topics: ['Dynamic Programming'], url: 'https://leetcode.com/problems/house-robber/', priority: 'High Priority', reason: 'Targets Dynamic Programming weakness.' },
        ]}
      />
    );

    const link = screen.getByRole('link', { name: 'House Robber' });
    expect(link).toHaveAttribute('href', 'https://leetcode.com/problems/house-robber/');

    fireEvent.click(screen.getByLabelText('Mark DP Sprint complete'));
    expect(onToggleTask).toHaveBeenCalledWith('rep-1', '7d-0', true);

    expect(screen.getByText('Offline Deterministic Engine')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '14-Day Build' }));
    expect(screen.getByText('Graph Build')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Daily prep:'), { target: { value: '120' } });
    fireEvent.click(screen.getByRole('button', { name: 'Regenerate AI Report' }));
    expect(onGenerate).toHaveBeenCalledWith({ dailyMinutes: 120, force: true });
  });

  test('ReportComparison renders metric deltas and resolved weaknesses', () => {
    render(
      <ReportComparison
        reports={[{ _id: 'r2', createdAt: '2026-11-01T00:00:00Z', aiReport: { summary: 'Latest report' }, analyticsSummary: { totalProblemsSolved: 20, totalProblemsAttempted: 25, overallSuccessRate: 80 } }]}
        comparison={{
          contestsDelta: 3,
          solvedDelta: 8,
          successRateDelta: 12,
          resolvedWeaknesses: ['Greedy'],
          persistentWeaknesses: ['Dynamic Programming'],
        }}
      />
    );
    expect(screen.getByText('+12%')).toBeInTheDocument();
    expect(screen.getByText('Greedy')).toBeInTheDocument();
    expect(screen.getByText('Dynamic Programming')).toBeInTheDocument();
  });

  test('MentorChat submits suggested questions and shows Offline Coach Active when offline', () => {
    const onAsk = vi.fn();
    render(
      <MentorChat
        messages={[{ role: 'assistant', content: 'Ready to help.', isFallback: true }]}
        busy={false}
        offlineMode={true}
        onAsk={onAsk}
      />
    );
    expect(screen.getByText('Offline Coach Active')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Which topic should I study before my next contest?' }));
    expect(onAsk).toHaveBeenCalledWith('Which topic should I study before my next contest?');
  });
});
