process.env.NODE_ENV = 'test';
const request = require('supertest');
const { createApp } = require('../../src/app');
const { CANONICAL_TOPICS, TOPIC_CATEGORY_MAP, mapTagsToCanonicalTopics } = require('../../src/services/analyst/topicTaxonomy');
const { buildAnalytics } = require('../../src/services/analyst/analyticsEngine');
const { parseImportedHistory, mergeSnapshots } = require('../../src/services/analyst/platformHistoryService');
const { aiReportZodSchema, generatePerformanceReport, chatWithMentor } = require('../../src/services/analyst/geminiService');
const { buildSimulatedSnapshot } = require('../../src/services/analyst/offlineAnalystFallback');
const analystReportService = require('../../src/services/analyst/analystReportService');
const memoryStore = require('../../src/services/fallback/memoryStore');

const app = createApp();
const csrf = { 'X-Requested-With': 'contestline' };

describe('AI Analyst Taxonomy & Deterministic Analytics Engine', () => {
  test('contains 35 canonical DSA topics across 4 categories with multi-tag mapping', () => {
    expect(CANONICAL_TOPICS).toHaveLength(35);
    expect(new Set(Object.values(TOPIC_CATEGORY_MAP))).toEqual(
      new Set(['Fundamentals', 'Data Structures', 'Algorithms', 'Advanced Topics'])
    );
    expect(mapTagsToCanonicalTopics(['dp', 'dfs and similar', 'two pointers'])).toEqual([
      'Dynamic Programming',
      'DFS',
      'Two Pointers',
    ]);
    expect(mapTagsToCanonicalTopics(['Arrays and Strings', 'BFS and DFS'])).toEqual([
      'Arrays',
      'Strings',
      'BFS',
      'DFS',
    ]);
  });

  test('distinguishes unavailable data from 0% performance and keeps unpracticed separate from weaknesses', () => {
    const analytics = buildAnalytics(null, []);
    expect(analytics.dataAvailability.hasAnyData).toBe(false);
    expect(analytics.overall.totalContests).toBe(0);
    expect(analytics.overall.overallSuccessRate).toBeNull();
    expect(analytics.overall.overallAcceptanceRate).toBeNull();
    expect(analytics.overall.averageProblemsSolvedPerContest).toBeNull();
    expect(analytics.topics.every((t) => t.classification === 'Not Practiced')).toBe(true);
    expect(analytics.weaknesses).toEqual([]);
    expect(analytics.notPracticedTopics).toHaveLength(35);
  });

  test('does not inflate overallSuccessRate from LeetCode AC-only recent submissions', () => {
    const analytics = buildAnalytics({
      contests: [],
      problems: [
        {
          platform: 'leetcode',
          problemKey: 'leetcode:two-sum',
          externalId: 'two-sum',
          name: 'Two Sum',
          difficultyTier: 'Unknown',
          topics: [],
          solved: true,
          attempts: 1,
          verdicts: ['AC'],
          timestamp: new Date('2026-10-01'),
          source: 'leetcode-recent-ac',
        },
      ],
      topicAggregates: [{ platform: 'leetcode', topic: 'Arrays and Strings', solvedCount: 45 }],
    }, []);

    expect(analytics.dataAvailability.hasProblemData).toBe(true);
    expect(analytics.dataAvailability.hasAttemptVerdictData).toBe(false);
    expect(analytics.overall.totalProblemsAttempted).toBe(0);
    expect(analytics.overall.totalProblemsSolved).toBe(1);
    expect(analytics.overall.overallSuccessRate).toBeNull();
    expect(analytics.acceptanceOverTime).toHaveLength(0);
  });

  test('deduplicates multi-tag problems without double-counting global totals', () => {
    const snapshot = {
      contests: [
        { platform: 'codeforces', externalId: '100', name: 'CF 100', date: new Date('2026-10-01'), rank: 500, oldRating: 1400, newRating: 1450, ratingChange: 50, problemsAttempted: 4, problemsSolved: 3 },
        { platform: 'codeforces', externalId: '101', name: 'CF 101', date: new Date('2026-10-10'), rank: 420, oldRating: 1450, newRating: 1510, ratingChange: 60, problemsAttempted: 4, problemsSolved: 3 },
        { platform: 'codeforces', externalId: '102', name: 'CF 102', date: new Date('2026-10-20'), rank: 380, oldRating: 1510, newRating: 1555, ratingChange: 45, problemsAttempted: 4, problemsSolved: 4 },
      ],
      problems: [
        { platform: 'codeforces', problemKey: 'cf:100A', externalId: '100A', name: 'P1', difficultyTier: 'Easy', topics: ['Binary Search', 'Greedy'], solved: true, attempts: 1, verdicts: ['OK'], timestamp: new Date('2026-10-01') },
        { platform: 'codeforces', problemKey: 'cf:100B', externalId: '100B', name: 'P2', difficultyTier: 'Medium', topics: ['Binary Search'], solved: true, attempts: 1, verdicts: ['OK'], timestamp: new Date('2026-10-05') },
        { platform: 'codeforces', problemKey: 'cf:100C', externalId: '100C', name: 'P3', difficultyTier: 'Medium', topics: ['Binary Search'], solved: true, attempts: 1, verdicts: ['OK'], timestamp: new Date('2026-10-10') },
        { platform: 'codeforces', problemKey: 'cf:101A', externalId: '101A', name: 'P4', difficultyTier: 'Hard', topics: ['Dynamic Programming'], solved: false, attempts: 4, verdicts: ['WRONG_ANSWER', 'TIME_LIMIT_EXCEEDED'], timestamp: new Date('2026-10-12') },
        { platform: 'codeforces', problemKey: 'cf:101B', externalId: '101B', name: 'P5', difficultyTier: 'Medium', topics: ['Dynamic Programming'], solved: false, attempts: 3, verdicts: ['WRONG_ANSWER'], timestamp: new Date('2026-10-15') },
        { platform: 'codeforces', problemKey: 'cf:102A', externalId: '102A', name: 'P6', difficultyTier: 'Medium', topics: ['Dynamic Programming'], solved: true, attempts: 2, verdicts: ['WRONG_ANSWER', 'OK'], timestamp: new Date('2026-10-20') },
      ],
    };

    const analytics = buildAnalytics(snapshot, []);
    expect(analytics.overall.totalProblemsAttempted).toBe(6);
    expect(analytics.overall.totalProblemsSolved).toBe(4);
    expect(analytics.overall.totalSubmissions).toBe(12);
    expect(analytics.overall.acceptedSubmissions).toBe(4);
    expect(analytics.overall.overallAcceptanceRate).toBe(33);
    expect(analytics.overall.overallSuccessRate).toBe(67);
    expect(analytics.overall.consistency.label).toBe('Consistent');

    const bs = analytics.topics.find((t) => t.topic === 'Binary Search');
    expect(bs.classification).toBe('Excellent');
    expect(bs.successRate).toBe(100);

    const dp = analytics.topics.find((t) => t.topic === 'Dynamic Programming');
    expect(dp.classification).toBe('Weak');
    expect(dp.successRate).toBe(33);

    expect(analytics.strengths.some((s) => s.topic === 'Binary Search')).toBe(true);
    expect(analytics.weaknesses.some((w) => w.topic === 'Dynamic Programming')).toBe(true);
    expect(analytics.weaknesses.some((w) => w.topic === 'Fenwick Tree')).toBe(false);
    expect(analytics.notPracticedTopics.some((t) => t.topic === 'Fenwick Tree')).toBe(true);
    expect(analytics.problemSolvingAnalysis.observedBehavior.length).toBeGreaterThan(0);
  });

  test('simulated offline snapshot builds 35 topics, separate platforms, range trends, and verified problem recommendations', () => {
    const sim = buildSimulatedSnapshot(new Date('2026-12-01T00:00:00Z'));
    const analytics = buildAnalytics(sim, []);

    expect(analytics.isSimulated).toBe(true);
    expect(analytics.overall.totalContests).toBe(10);
    expect(analytics.topics).toHaveLength(35);
    expect(analytics.notPracticedTopics.length).toBeGreaterThanOrEqual(4);
    expect(analytics.platformBreakdown).toHaveLength(3);
    expect(analytics.platformBreakdown.find((p) => p.platform === 'codeforces').ratingBands).toHaveLength(4);
    expect(Object.keys(analytics.trendsByRange)).toEqual(['7d', '30d', '90d', '6m', 'all']);
    expect(analytics.ratingProgression.some((p) => p.platform === 'codeforces')).toBe(true);
    expect(analytics.ratingProgression.some((p) => p.platform === 'leetcode')).toBe(true);
    expect(analytics.ratingProgression.some((p) => p.platform === 'codechef')).toBe(true);
    expect(analytics.acceptanceOverTime.length).toBeGreaterThanOrEqual(4);
    expect(analytics.strengths.length).toBeGreaterThan(0);
    expect(analytics.weaknesses.length).toBeGreaterThan(0);
    expect(analytics.recommendedProblems.length).toBeGreaterThan(0);
    expect(analytics.recommendedProblems.every((p) => p.url.startsWith('https://'))).toBe(true);
  });

  test('parses manual CSV imports and merges without dropping API contests or retaining simulated items', () => {
    const csv = [
      'type,platform,name,difficulty,topics,solved,attempts,verdicts,date,rank,ratingChange',
      'problem,codechef,Chef Graph,Medium,Graphs|BFS and DFS,false,3,WRONG_ANSWER,2026-11-01,,',
      'contest,codechef,Starters 190,,,,,2026-11-01,250,40',
    ].join('\n');
    const parsed = parseImportedHistory({ format: 'csv', csv });
    expect(parsed.problems).toHaveLength(1);
    expect(parsed.problems[0].topics).toEqual(['Graphs', 'BFS', 'DFS']);
    expect(parsed.contests).toHaveLength(1);

    const merged = mergeSnapshots(null, {
      contests: [
        { platform: 'codeforces', externalId: '999', name: 'CF 999', date: new Date('2026-10-01') },
        { platform: 'codeforces', externalId: 'sim-1', name: 'Simulated', date: new Date('2026-10-01'), source: 'simulated-demo' },
      ],
      problems: [],
      topicAggregates: [],
    }, parsed);
    expect(merged.contests).toHaveLength(2);
    expect(merged.problems).toHaveLength(1);
  });

  test('does not map generic "data structures" tag to Segment Tree', () => {
    expect(mapTagsToCanonicalTopics(['data structures'])).toEqual([]);
    expect(mapTagsToCanonicalTopics(['segment tree'])).toEqual(['Segment Tree']);
  });

  test('excludes unrated Codeforces problems from 800-1199 band and preserves LC AC-only solves when CF is also synced', () => {
    const analytics = buildAnalytics({
      contests: [],
      problems: [
        {
          platform: 'codeforces',
          problemKey: 'codeforces:2000-A',
          externalId: '2000-A',
          name: 'Unrated CF Problem',
          difficultyTier: 'Unknown',
          rawDifficulty: null,
          topics: ['Arrays'],
          solved: true,
          attempts: 1,
          verdicts: ['OK'],
          timestamp: null,
          source: 'codeforces-api',
        },
        {
          platform: 'codeforces',
          problemKey: 'codeforces:2000-B',
          externalId: '2000-B',
          name: 'Rated 1000 CF Problem',
          difficultyTier: 'Easy',
          rawDifficulty: 1000,
          topics: ['Arrays'],
          solved: true,
          attempts: 1,
          verdicts: ['OK'],
          timestamp: new Date('2026-10-01'),
          source: 'codeforces-api',
        },
        {
          platform: 'leetcode',
          problemKey: 'leetcode:two-sum',
          externalId: 'two-sum',
          name: 'Two Sum',
          difficultyTier: 'Unknown',
          rawDifficulty: null,
          topics: [],
          solved: true,
          attempts: 1,
          verdicts: ['AC'],
          timestamp: new Date('2026-11-25'),
          source: 'leetcode-recent-ac',
        },
      ],
      topicAggregates: [{ platform: 'leetcode', topic: 'Arrays', solvedCount: 12 }],
    }, [], new Date('2026-12-01T00:00:00Z'));

    const cf = analytics.platformBreakdown.find((p) => p.platform === 'codeforces');
    const band800 = cf.ratingBands.find((b) => b.band === '800–1199');
    expect(band800.attempted).toBe(1);
    expect(analytics.overall.totalProblemsAttempted).toBe(2);
    expect(analytics.overall.totalProblemsSolved).toBe(3);
    expect(analytics.overall.overallSuccessRate).toBe(100);
    // Null-timestamp problem must not distort historical vs recent accuracy trend
    expect(analytics.overall.recentVsHistorical.recentSuccessRate).toBeNull();
    expect(analytics.overall.recentVsHistorical.historicalSuccessRate).toBe(100);
  });

  test('includes manual and atcoder platforms dynamically in platformBreakdown and preserves topicAggregates when requested', () => {
    const analytics = buildAnalytics({
      contests: [
        { platform: 'atcoder', externalId: 'abc-380', name: 'ABC 380', date: new Date('2026-11-01'), newRating: 950, ratingChange: 45 },
      ],
      problems: [
        { platform: 'manual', problemKey: 'manual:import:p1', externalId: 'import:p1', name: 'Manual P1', difficultyTier: 'Medium', topics: ['Greedy'], solved: true, attempts: 1, verdicts: ['OK'], timestamp: new Date('2026-11-02'), source: 'manual-csv' },
      ],
      topicAggregates: [],
    }, []);

    expect(analytics.platformBreakdown.some((p) => p.platform === 'atcoder')).toBe(true);
    expect(analytics.platformBreakdown.some((p) => p.platform === 'manual')).toBe(true);
    expect(analytics.overall.latestRatings.atcoder.rating).toBe(950);

    const existing = {
      contests: [],
      problems: [],
      topicAggregates: [{ platform: 'leetcode', topic: 'Arrays', solvedCount: 30 }],
    };
    const mergedPreserved = mergeSnapshots(existing, {
      contests: [],
      problems: [],
      topicAggregates: [],
      preserveExistingAggregates: true,
    });
    expect(mergedPreserved.topicAggregates).toEqual(existing.topicAggregates);
  });

  test('computes accurate solved, submission, difficulty, and bounded solve-rate metrics from profile-level stats when per-problem logs are empty', () => {
    const analytics = buildAnalytics({
      contests: [],
      problems: [],
      topicAggregates: [],
      platformStatus: {
        leetcode: {
          connected: true,
          handle: 'neal_wu',
          solvedCount: 253,
          attemptedCount: 255,
          acceptedSubmissions: 440,
          totalSubmissions: 541,
          difficultyTotals: {
            Easy: { count: 60, submissions: 76, attempted: 60, totalSubmissions: 83 },
            Medium: { count: 141, submissions: 236, attempted: 142, totalSubmissions: 284 },
            Hard: { count: 52, submissions: 128, attempted: 53, totalSubmissions: 174 },
          },
          profileStats: { currentRating: 3686, globalRanking: 2, topPercentage: 0.01 },
        },
        codechef: {
          connected: true,
          handle: 'gennady.korotkevich',
          solvedCount: 632,
          profileStats: { currentRating: 3355, maxRating: 3445 },
        },
      },
    }, []);

    expect(analytics.dataAvailability.hasAnyData).toBe(true);
    expect(analytics.dataAvailability.hasProblemData).toBe(true);
    expect(analytics.dataAvailability.hasAttemptVerdictData).toBe(true);
    expect(analytics.dataAvailability.hasProfileTotals).toBe(true);

    expect(analytics.overall.totalProblemsSolved).toBe(885);
    expect(analytics.overall.totalProblemsAttempted).toBe(255);
    expect(analytics.overall.overallSuccessRate).toBe(99);
    expect(analytics.overall.totalSubmissions).toBe(541);
    expect(analytics.overall.acceptedSubmissions).toBe(440);
    expect(analytics.overall.unsuccessfulSubmissions).toBe(101);
    expect(analytics.overall.overallAcceptanceRate).toBe(81);

    const lc = analytics.platformBreakdown.find((p) => p.platform === 'leetcode');
    expect(lc.uniqueSolved).toBe(253);
    expect(lc.uniqueAttempted).toBe(255);
    expect(lc.currentRating).toBe(3686);
    expect(lc.globalRanking).toBe(2);
    expect(lc.topPercentage).toBe(0.01);

    const cc = analytics.platformBreakdown.find((p) => p.platform === 'codechef');
    expect(cc.uniqueSolved).toBe(632);
    expect(cc.uniqueAttempted).toBe(0);
    expect(cc.successRate).toBeNull();
    expect(cc.currentRating).toBe(3355);
    expect(cc.maxRating).toBe(3445);

    const easy = analytics.difficultyAnalysis.find((d) => d.tier === 'Easy');
    const medium = analytics.difficultyAnalysis.find((d) => d.tier === 'Medium');
    const hard = analytics.difficultyAnalysis.find((d) => d.tier === 'Hard');
    expect(easy).toEqual({ tier: 'Easy', attempted: 60, solved: 60, successRate: 100 });
    expect(medium).toEqual({ tier: 'Medium', attempted: 142, solved: 141, successRate: 99 });
    expect(hard).toEqual({ tier: 'Hard', attempted: 53, solved: 52, successRate: 98 });

    expect(analytics.overall.latestRatings.leetcode.rating).toBe(3686);
    expect(analytics.overall.latestRatings.codechef.rating).toBe(3355);
  });

  test('populates activityBuckets for LeetCode submissionCalendar, contest-problems, and CodeChef contests without fabricating acceptanceOverTime', () => {
    const now = new Date('2026-12-29T00:00:00Z');
    const withCalendar = buildAnalytics({
      contests: [],
      problems: [],
      platformStatus: {
        leetcode: {
          connected: true,
          handle: 'lee215',
          solvedCount: 100,
          activityCalendar: [
            { date: '2026-11-10', count: 5 },
            { date: '2026-12-20', count: 3 },
            { date: '2026-12-27', count: 4 },
          ],
        },
      },
    }, [], now);
    expect(withCalendar.acceptanceOverTime).toHaveLength(0);
    expect(withCalendar.dataAvailability.hasActivityTrendData).toBe(true);
    expect(withCalendar.overall.practiceConsistency.totalActiveDays).toBe(3);
    expect(withCalendar.trendsByRange.all.activityMode).toBe('submissions');
    expect(withCalendar.trendsByRange.all.activitySummary).toEqual({ totalSubmissions: 12, activeDays: 3 });
    expect(withCalendar.trendsByRange.all.activityBuckets.map((b) => [b.period, b.count])).toEqual([
      ['2026-11', 5],
      ['2026-12', 7],
    ]);

    const withContests = buildAnalytics({
      contests: [
        { platform: 'leetcode', externalId: 'w1', name: 'Weekly 1', date: new Date('2026-10-10T00:00:00Z'), problemsSolved: 3, problemsAttempted: 4 },
        { platform: 'leetcode', externalId: 'w2', name: 'Weekly 2', date: new Date('2026-10-17T00:00:00Z'), problemsSolved: 4, problemsAttempted: 4 },
      ],
      problems: [],
    }, [], now);
    expect(withContests.trendsByRange.all.activityMode).toBe('contest-problems');
    expect(withContests.trendsByRange.all.activityBuckets).toEqual([
      { period: '2026-10', solved: 7, attempted: 8, successRate: 88 },
    ]);

    const ccOnly = buildAnalytics({
      contests: [
        { platform: 'codechef', externalId: 's1', name: 'Starters 1', date: new Date('2026-09-05T00:00:00Z'), newRating: 1600 },
        { platform: 'codechef', externalId: 's2', name: 'Starters 2', date: new Date('2026-09-12T00:00:00Z'), newRating: 1650 },
      ],
      problems: [],
    }, [], now);
    expect(ccOnly.trendsByRange.all.activityMode).toBe('contests');
    expect(ccOnly.trendsByRange.all.activityBuckets[0].count).toBe(2);
    expect(ccOnly.trendsByRange['7d'].activityBuckets).toHaveLength(0);
  });
});

describe('Gemini Service Offline Fallback & Schema Validation', () => {
  test('generates deterministic offline performance report with trackable tasks and mentor reply when GEMINI_API_KEY is missing', async () => {
    const sim = buildSimulatedSnapshot(new Date('2026-12-01T00:00:00Z'));
    const analytics = buildAnalytics(sim, []);

    const reportRes = await generatePerformanceReport({ analytics, dailyMinutes: 120 });
    expect(reportRes.isFallback).toBe(true);
    expect(reportRes.modelUsed).toBe('offline-deterministic-analyst');
    expect(aiReportZodSchema.safeParse(reportRes.aiReport).success).toBe(true);
    expect(reportRes.aiReport.studyPlan['7Days'][0].dailyMinutes).toBe(120);
    expect(reportRes.aiReport.studyPlan['7Days'][0].taskId).toBe('7d-0');
    expect(reportRes.aiReport.studyPlan['7Days'][0].completed).toBe(false);

    const chatRes = await chatWithMentor({
      analytics,
      latestReport: reportRes,
      history: [],
      question: 'Why am I struggling with my weakest topic?',
    });
    expect(chatRes.isFallback).toBe(true);
    expect(chatRes.modelUsed).toBe('offline-deterministic-mentor');
    expect(chatRes.answer).toMatch(/Dynamic Programming|lowest-performing|weak/i);
  });

  test('validates structured AI JSON schema strictly', () => {
    const validSample = {
      summary: 'Strong in Binary Search; focus on DP.',
      strengths: [{ topic: 'Binary Search', successRate: 100, reason: 'Consistent AC', confidence: 'Low', nextStep: 'Try harder bounds' }],
      weaknesses: [{ topic: 'Dynamic Programming', successRate: 33, reason: 'WA on transitions', confidence: 'Low', actionTip: 'Write recurrence first' }],
      priorityTopics: [{ topic: 'Dynamic Programming', priority: 'High', reason: 'Low solve rate', focusBeforeNextContest: 'Practice 1D/2D DP' }],
      recommendations: ['Dry-run edge cases before submitting.'],
      nextContestFocus: { readinessSummary: 'Revise DP transitions.', topicsToRevise: ['Dynamic Programming'], targetGoals: ['Solve 3 problems'] },
      studyPlan: {
        '7Days': [{ dayRange: 'Days 1-3', focusTopic: 'Dynamic Programming', subtopic: '1D DP', dailyMinutes: 90, recommendedDifficulty: 'Medium', objectives: ['Solve 6 Easy-Medium DP'], expectedOutcome: 'Higher accuracy', targetProblemsCount: 6, drillType: 'Concept rebuild' }],
        '14Days': [{ dayRange: 'Days 8-14', focusTopic: 'Dynamic Programming', dailyMinutes: 90, objectives: ['Timed Medium DP'], targetProblemsCount: 8, drillType: 'Timed sets' }],
        '30Days': [{ dayRange: 'Days 15-30', focusTopic: 'Graphs', dailyMinutes: 90, objectives: ['Mixed contest simulations'], targetProblemsCount: 14, drillType: 'Virtual contests' }],
      },
    };
    expect(aiReportZodSchema.safeParse(validSample).success).toBe(true);
    expect(aiReportZodSchema.safeParse({ summary: 'incomplete' }).success).toBe(false);
  });
});

describe('AI Analyst Auth, Study Task Toggle & Multi-User Isolation', () => {
  test.each([
    ['get', '/api/ai-analyst/overview'],
    ['get', '/api/ai-analyst/platforms'],
    ['get', '/api/ai-analyst/topics'],
    ['get', '/api/ai-analyst/difficulty'],
    ['get', '/api/ai-analyst/trends'],
    ['get', '/api/ai-analyst/strengths-weaknesses'],
    ['get', '/api/ai-analyst/recommendations'],
    ['get', '/api/ai-analyst/roadmap'],
    ['get', '/api/ai-analyst/report-history'],
    ['post', '/api/ai-analyst/sync-history'],
    ['post', '/api/ai-analyst/import'],
    ['post', '/api/ai-analyst/load-demo'],
    ['post', '/api/ai-analyst/clear-demo'],
    ['post', '/api/ai-analyst/generate-report'],
    ['post', '/api/ai-analyst/chat'],
    ['patch', '/api/ai-analyst/reports/rep-1/tasks'],
  ])('unauthenticated %s %s -> 401', async (method, url) => {
    const req = request(app)[method](url);
    if (method === 'post' || method === 'patch') req.set(csrf).send({ taskId: '7d-0', completed: true });
    const res = await req;
    expect(res.status).toBe(401);
  });

  test('loads and clears simulated demo, toggles study tasks per user, and isolates data between users', async () => {
    const userA = memoryStore.findOrCreateUser({ sub: 'sub-a', email: 'a@example.com', name: 'User A' });
    const userB = memoryStore.findOrCreateUser({ sub: 'sub-b', email: 'b@example.com', name: 'User B' });

    const demoOv = await analystReportService.loadSimulatedDemo(userA);
    expect(demoOv.analytics.isSimulated).toBe(true);
    expect(demoOv.analytics.overall.totalContests).toBe(10);

    const genRes = await analystReportService.generateAndStoreReport(userA, { dailyMinutes: 90 });
    const reportId = genRes.report._id;
    const firstTaskId = genRes.report.aiReport.studyPlan['7Days'][0].taskId;

    const toggled = await analystReportService.toggleReportTask(userA._id, reportId, firstTaskId, true);
    expect(toggled.aiReport.studyPlan['7Days'][0].completed).toBe(true);
    expect(toggled.aiReport.studyPlan['7Days'][0].completedAt).toBeTruthy();

    await expect(
      analystReportService.toggleReportTask(userB._id, reportId, firstTaskId, false)
    ).rejects.toMatchObject({ status: 404, code: 'REPORT_TASK_NOT_FOUND' });

    const ovB = await analystReportService.getOverview(userB._id, userB);
    expect(ovB.analytics.isSimulated).toBe(false);
    expect(ovB.analytics.dataAvailability.hasAnyData).toBe(false);

    const cleared = await analystReportService.clearSimulatedDemo(userA);
    expect(cleared.analytics.isSimulated).toBe(false);
    expect(cleared.analytics.dataAvailability.hasAnyData).toBe(false);

    await analystReportService.importManualHistory(userA, {
      format: 'json',
      problems: [{ platform: 'codeforces', name: 'User A Secret Problem', topics: ['Dynamic Programming'], solved: true, attempts: 1 }],
    });

    const ovA = await analystReportService.getOverview(userA._id, userA);
    expect(ovA.analytics.overall.totalProblemsSolved).toBe(1);
    expect(ovB.analytics.overall.totalProblemsSolved).toBe(0);
  });
});
