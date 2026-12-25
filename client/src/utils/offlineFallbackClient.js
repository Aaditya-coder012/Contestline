const TOPIC_CATALOG = [
  ['Arrays', 'Fundamentals', 5, 5, { Easy: 2, Medium: 3, Hard: 0 }, 0, []],
  ['Strings', 'Fundamentals', 5, 4, { Easy: 1, Medium: 4, Hard: 0 }, 1, [{ verdict: 'WRONG_ANSWER', count: 1 }]],
  ['Sorting', 'Fundamentals', 4, 4, { Easy: 1, Medium: 3, Hard: 0 }, 0, []],
  ['Binary Search', 'Fundamentals', 5, 4, { Easy: 1, Medium: 3, Hard: 1 }, 2, [{ verdict: 'TIME_LIMIT_EXCEEDED', count: 1 }]],
  ['Hashing', 'Fundamentals', 4, 3, { Easy: 1, Medium: 3, Hard: 0 }, 2, [{ verdict: 'TIME_LIMIT_EXCEEDED', count: 1 }]],
  ['Two Pointers', 'Fundamentals', 4, 4, { Easy: 1, Medium: 3, Hard: 0 }, 0, []],
  ['Sliding Window', 'Fundamentals', 3, 1, { Easy: 0, Medium: 2, Hard: 1 }, 4, [{ verdict: 'TIME_LIMIT_EXCEEDED', count: 2 }]],
  ['Prefix Sum', 'Fundamentals', 4, 3, { Easy: 1, Medium: 3, Hard: 0 }, 2, [{ verdict: 'WRONG_ANSWER', count: 1 }]],
  ['Bit Manipulation', 'Fundamentals', 3, 2, { Easy: 0, Medium: 2, Hard: 1 }, 3, [{ verdict: 'WRONG_ANSWER', count: 1 }]],
  ['Mathematics', 'Fundamentals', 3, 2, { Easy: 0, Medium: 2, Hard: 1 }, 2, [{ verdict: 'WRONG_ANSWER', count: 1 }]],
  ['Number Theory', 'Fundamentals', 3, 1, { Easy: 0, Medium: 2, Hard: 1 }, 5, [{ verdict: 'WRONG_ANSWER', count: 2 }]],
  ['Linked List', 'Data Structures', 3, 2, { Easy: 0, Medium: 2, Hard: 1 }, 2, [{ verdict: 'RUNTIME_ERROR', count: 1 }]],
  ['Stack', 'Data Structures', 3, 3, { Easy: 1, Medium: 2, Hard: 0 }, 1, []],
  ['Queue', 'Data Structures', 3, 2, { Easy: 0, Medium: 2, Hard: 1 }, 2, [{ verdict: 'TIME_LIMIT_EXCEEDED', count: 1 }]],
  ['Heap / Priority Queue', 'Data Structures', 4, 2, { Easy: 0, Medium: 4, Hard: 0 }, 5, [{ verdict: 'WRONG_ANSWER', count: 2 }]],
  ['Trees', 'Data Structures', 3, 2, { Easy: 0, Medium: 2, Hard: 1 }, 3, [{ verdict: 'TIME_LIMIT_EXCEEDED', count: 1 }]],
  ['Binary Search Tree', 'Data Structures', 3, 2, { Easy: 0, Medium: 2, Hard: 1 }, 3, [{ verdict: 'WRONG_ANSWER', count: 1 }]],
  ['Trie', 'Data Structures', 3, 1, { Easy: 0, Medium: 1, Hard: 2 }, 5, [{ verdict: 'WRONG_ANSWER', count: 2 }]],
  ['Segment Tree', 'Data Structures', 3, 1, { Easy: 0, Medium: 1, Hard: 2 }, 6, [{ verdict: 'TIME_LIMIT_EXCEEDED', count: 2 }]],
  ['Fenwick Tree', 'Data Structures', 0, 0, { Easy: 0, Medium: 0, Hard: 0 }, 0, []],
  ['Disjoint Set Union', 'Data Structures', 4, 1, { Easy: 0, Medium: 1, Hard: 3 }, 6, [{ verdict: 'WRONG_ANSWER', count: 3 }]],
  ['Greedy', 'Algorithms', 4, 3, { Easy: 0, Medium: 4, Hard: 0 }, 2, [{ verdict: 'WRONG_ANSWER', count: 1 }]],
  ['Recursion & Backtracking', 'Algorithms', 3, 2, { Easy: 0, Medium: 2, Hard: 1 }, 3, [{ verdict: 'TIME_LIMIT_EXCEEDED', count: 1 }]],
  ['Dynamic Programming', 'Algorithms', 5, 1, { Easy: 0, Medium: 2, Hard: 3 }, 13, [{ verdict: 'WRONG_ANSWER', count: 4 }, { verdict: 'TIME_LIMIT_EXCEEDED', count: 3 }]],
  ['Graphs', 'Algorithms', 5, 2, { Easy: 0, Medium: 4, Hard: 1 }, 8, [{ verdict: 'WRONG_ANSWER', count: 3 }]],
  ['BFS', 'Algorithms', 3, 2, { Easy: 0, Medium: 3, Hard: 0 }, 2, [{ verdict: 'WRONG_ANSWER', count: 1 }]],
  ['DFS', 'Algorithms', 3, 3, { Easy: 0, Medium: 3, Hard: 0 }, 0, []],
  ['Topological Sorting', 'Algorithms', 2, 1, { Easy: 0, Medium: 2, Hard: 0 }, 2, [{ verdict: 'WRONG_ANSWER', count: 1 }]],
  ['Shortest Path', 'Algorithms', 3, 1, { Easy: 0, Medium: 2, Hard: 1 }, 4, [{ verdict: 'TIME_LIMIT_EXCEEDED', count: 1 }]],
  ['Minimum Spanning Tree', 'Algorithms', 3, 1, { Easy: 0, Medium: 1, Hard: 2 }, 4, [{ verdict: 'WRONG_ANSWER', count: 2 }]],
  ['LCA & Binary Lifting', 'Advanced Topics', 0, 0, { Easy: 0, Medium: 0, Hard: 0 }, 0, []],
  ['String Matching (KMP / Z)', 'Advanced Topics', 0, 0, { Easy: 0, Medium: 0, Hard: 0 }, 0, []],
  ['Bitmask DP', 'Advanced Topics', 0, 0, { Easy: 0, Medium: 0, Hard: 0 }, 0, []],
  ['Digit DP', 'Advanced Topics', 0, 0, { Easy: 0, Medium: 0, Hard: 0 }, 0, []],
  ['Combinatorics', 'Advanced Topics', 3, 1, { Easy: 0, Medium: 2, Hard: 1 }, 2, [{ verdict: 'WRONG_ANSWER', count: 1 }]],
];

function daysAgoIso(days) {
  return new Date(Date.now() - days * 86400 * 1000).toISOString();
}

function classifyTopic({ attempted, successRate }) {
  if (attempted === 0) return 'Not Practiced';
  if (attempted < 3) return 'Insufficient Data';
  if (successRate >= 80 && attempted >= 5) return 'Excellent';
  if (successRate >= 85 && attempted >= 3) return 'Excellent';
  if (successRate >= 68) return 'Strong';
  if (successRate >= 50) return 'Average';
  if (successRate >= 35) return 'Needs Improvement';
  return 'Weak';
}

export function buildClientSimulatedOverview() {
  const now = new Date();
  const ratingProgression = [
    { platform: 'codeforces', externalId: 'sim-cf-981', contestName: 'Codeforces Round 981 (Div. 3)', date: daysAgoIso(130), rank: 2410, oldRating: 1240, newRating: 1295, ratingChange: 55, problemsAttempted: 4, problemsSolved: 3 },
    { platform: 'leetcode', externalId: 'sim-lc-418', contestName: 'Weekly Contest 418', date: daysAgoIso(112), rank: 3120, oldRating: 1580, newRating: 1625, ratingChange: 45, problemsAttempted: 4, problemsSolved: 2 },
    { platform: 'codechef', externalId: 'sim-cc-160', contestName: 'CodeChef Starters 160', date: daysAgoIso(98), rank: 890, oldRating: 1460, newRating: 1502, ratingChange: 42, problemsAttempted: 4, problemsSolved: 2 },
    { platform: 'codeforces', externalId: 'sim-cf-986', contestName: 'Codeforces Round 986 (Div. 2)', date: daysAgoIso(84), rank: 2850, oldRating: 1295, newRating: 1278, ratingChange: -17, problemsAttempted: 4, problemsSolved: 2 },
    { platform: 'leetcode', externalId: 'sim-lc-422', contestName: 'Biweekly Contest 144', date: daysAgoIso(68), rank: 2150, oldRating: 1625, newRating: 1692, ratingChange: 67, problemsAttempted: 4, problemsSolved: 3 },
    { platform: 'codechef', externalId: 'sim-cc-164', contestName: 'CodeChef Starters 164', date: daysAgoIso(52), rank: 640, oldRating: 1502, newRating: 1564, ratingChange: 62, problemsAttempted: 4, problemsSolved: 3 },
    { platform: 'codeforces', externalId: 'sim-cf-992', contestName: 'Codeforces Round 992 (Div. 2)', date: daysAgoIso(38), rank: 1690, oldRating: 1278, newRating: 1365, ratingChange: 87, problemsAttempted: 4, problemsSolved: 3 },
    { platform: 'leetcode', externalId: 'sim-lc-426', contestName: 'Weekly Contest 426', date: daysAgoIso(24), rank: 1480, oldRating: 1692, newRating: 1765, ratingChange: 73, problemsAttempted: 4, problemsSolved: 3 },
    { platform: 'codechef', externalId: 'sim-cc-168', contestName: 'CodeChef Starters 168', date: daysAgoIso(14), rank: 495, oldRating: 1564, newRating: 1628, ratingChange: 64, problemsAttempted: 5, problemsSolved: 4 },
    { platform: 'codeforces', externalId: 'sim-cf-996', contestName: 'Codeforces Round 996 (Div. 2)', date: daysAgoIso(5), rank: 1210, oldRating: 1365, newRating: 1448, ratingChange: 83, problemsAttempted: 5, problemsSolved: 4 },
  ];

  const topics = TOPIC_CATALOG.map(([topic, category, attempted, solved, dist, failureFrequency, topVerdicts]) => {
    const successRate = attempted > 0 ? Math.round((solved / attempted) * 100) : null;
    const classification = classifyTopic({ attempted, successRate });
    const priority =
      classification === 'Not Practiced'
        ? 'Explore'
        : classification === 'Weak' || classification === 'Needs Improvement'
          ? 'High Priority'
          : classification === 'Average' || classification === 'Insufficient Data'
            ? 'Medium Priority'
            : 'Maintenance';

    return {
      topic,
      category,
      problemsAttempted: attempted,
      problemsSolved: solved,
      aggregateSolvedCount: 0,
      unsuccessfulAttempts: attempted - solved,
      successRate,
      difficultyDistribution: { ...dist, Unknown: 0 },
      difficultyRange: attempted === 0 ? 'Mixed / Unrated' : dist.Hard > 0 ? 'Medium to Hard' : dist.Easy > 0 ? 'Easy to Medium' : 'Medium',
      recentPerformance: { attempted: attempted > 0 ? 1 : 0, solved: successRate >= 60 ? 1 : 0, successRate: attempted > 0 ? (successRate >= 60 ? 100 : 0) : null },
      trend: attempted === 0 ? 'Insufficient Data' : successRate >= 68 ? 'Improving' : successRate < 40 ? 'Declining' : 'Stagnant',
      failureFrequency,
      topVerdicts,
      classification,
      priority,
      confidence: attempted >= 5 ? 'Medium' : attempted > 0 ? 'Low' : 'None',
      sampleProblems: attempted > 0
        ? [
            { name: `${topic} Practice I`, platform: 'codeforces', difficultyTier: 'Medium', solved: true, attempts: 1 },
            { name: `${topic} Contest Variant`, platform: 'leetcode', difficultyTier: 'Hard', solved: successRate >= 68, attempts: successRate >= 68 ? 1 : 3 },
          ]
        : [],
    };
  });

  const strengths = topics
    .filter((t) => ['Excellent', 'Strong'].includes(t.classification))
    .slice(0, 5)
    .map((t) => ({
      topic: t.topic,
      category: t.category,
      classification: t.classification,
      successRate: t.successRate,
      solvedCount: t.problemsSolved,
      attemptedCount: t.problemsAttempted,
      difficultyRange: t.difficultyRange,
      recentPerformance: t.recentPerformance,
      trend: t.trend,
      confidence: t.confidence,
      reason: `Solved ${t.problemsSolved} of ${t.problemsAttempted} attempted problems (${t.successRate}% success rate across ${t.difficultyRange}).`,
      advancementSuggestion: `Push into time-constrained Hard problems combining ${t.topic} with secondary tags.`,
    }));

  const weaknesses = topics
    .filter((t) => ['Weak', 'Needs Improvement'].includes(t.classification))
    .slice(0, 5)
    .map((t) => ({
      topic: t.topic,
      category: t.category,
      classification: t.classification,
      successRate: t.successRate,
      solvedCount: t.problemsSolved,
      unsuccessfulAttempts: t.unsuccessfulAttempts,
      attemptedCount: t.problemsAttempted,
      failureFrequency: t.failureFrequency,
      difficultyRange: t.difficultyRange,
      recentPerformance: t.recentPerformance,
      trend: t.trend,
      confidence: t.confidence,
      repeatedPatterns: t.topVerdicts.map((v) => `${v.verdict} (${v.count})`).join(', ') || `${t.failureFrequency} failed attempts`,
      subtopics: [`${t.topic} Contest Variant`],
      practiceStrategy: `Rebuild core invariants for ${t.topic} on Easy/Medium problems until achieving >=75% accuracy before timed contest sets.`,
    }));

  const notPracticedTopics = topics
    .filter((t) => t.classification === 'Not Practiced')
    .map((t) => ({ topic: t.topic, category: t.category, label: 'Not Practiced Yet' }));

  const monthlyActivity = [
    { period: '2026-08', attempted: 9, solved: 5, successRate: 56 },
    { period: '2026-09', attempted: 12, solved: 7, successRate: 58 },
    { period: '2026-10', attempted: 13, solved: 9, successRate: 69 },
    { period: '2026-11', attempted: 15, solved: 11, successRate: 73 },
    { period: '2026-12', attempted: 14, solved: 10, successRate: 71 },
  ];

  const trendsByRange = {
    '7d': { range: '7d', days: 7, problemsSolved: 4, problemsAttempted: 5, acceptanceRate: 80, contestsCount: 1, monthlyActivity: monthlyActivity.slice(-1), weeklyActivity: monthlyActivity.slice(-1), improvingTopics: ['Arrays', 'Binary Search'], decliningTopics: ['Dynamic Programming'], stagnantTopics: [] },
    '30d': { range: '30d', days: 30, problemsSolved: 12, problemsAttempted: 17, acceptanceRate: 71, contestsCount: 3, monthlyActivity: monthlyActivity.slice(-2), weeklyActivity: monthlyActivity.slice(-2), improvingTopics: ['Arrays', 'Binary Search'], decliningTopics: ['Dynamic Programming'], stagnantTopics: ['Graphs'] },
    '90d': { range: '90d', days: 90, problemsSolved: 28, problemsAttempted: 42, acceptanceRate: 67, contestsCount: 7, monthlyActivity: monthlyActivity.slice(-3), weeklyActivity: monthlyActivity.slice(-3), improvingTopics: ['Arrays', 'Binary Search', 'Two Pointers'], decliningTopics: ['Dynamic Programming'], stagnantTopics: ['Graphs'] },
    '6m': { range: '6m', days: 180, problemsSolved: 42, problemsAttempted: 63, acceptanceRate: 67, contestsCount: 10, monthlyActivity, weeklyActivity: monthlyActivity, improvingTopics: ['Arrays', 'Binary Search', 'Two Pointers'], decliningTopics: ['Dynamic Programming'], stagnantTopics: ['Graphs'] },
    all: { range: 'all', days: null, problemsSolved: 42, problemsAttempted: 63, acceptanceRate: 67, contestsCount: 10, monthlyActivity, weeklyActivity: monthlyActivity, improvingTopics: ['Arrays', 'Binary Search', 'Two Pointers'], decliningTopics: ['Dynamic Programming'], stagnantTopics: ['Graphs'] },
  };

  const analytics = {
    generatedAt: now.toISOString(),
    isSimulated: true,
    dataAvailability: {
      hasAnyData: true,
      hasContestData: true,
      hasProblemData: true,
      hasAttemptVerdictData: true,
      hasLeetCodeTagAggregates: false,
    },
    platformStatus: {
      codeforces: { connected: true, handle: 'demo_cf_coder', fetchedAt: now.toISOString(), contestCount: 4, problemCount: 30, error: null, limitations: ['Simulated offline sample dataset for Codeforces (4 contests + verdict logs).'] },
      leetcode: { connected: true, handle: 'demo_lc_coder', fetchedAt: now.toISOString(), contestCount: 3, problemCount: 22, error: null, limitations: ['Simulated offline sample dataset for LeetCode (3 contests + topic problems).'] },
      codechef: { connected: true, handle: 'demo_cc_coder', fetchedAt: now.toISOString(), contestCount: 3, problemCount: 11, error: null, limitations: ['Simulated offline sample dataset for CodeChef (3 contests + topic problems).'] },
      manual: { contestCount: 0, problemCount: 0, importedAt: null },
    },
    platformBreakdown: [
      { platform: 'leetcode', label: 'LeetCode', connected: true, handle: 'demo_lc_coder', uniqueSolved: 15, uniqueAttempted: 22, totalSubmissions: 35, acceptedSubmissions: 15, contestsCount: 3, currentRating: 1765, latestRatingChange: 73, latestContestName: 'Weekly Contest 426', successRate: 68, highestDifficultySolved: 'Hard', difficultyDistribution: { Easy: { attempted: 2, solved: 2 }, Medium: { attempted: 13, solved: 10 }, Hard: { attempted: 7, solved: 3 } } },
      { platform: 'codeforces', label: 'Codeforces', connected: true, handle: 'demo_cf_coder', uniqueSolved: 21, uniqueAttempted: 30, totalSubmissions: 46, acceptedSubmissions: 21, contestsCount: 4, currentRating: 1448, latestRatingChange: 83, latestContestName: 'Codeforces Round 996 (Div. 2)', successRate: 70, highestDifficultySolved: '1700', ratingBands: [{ band: '800–1199', attempted: 5, solved: 5, successRate: 100 }, { band: '1200–1599', attempted: 16, solved: 13, successRate: 81 }, { band: '1600–1899', attempted: 7, solved: 3, successRate: 43 }, { band: '1900+', attempted: 2, solved: 0, successRate: 0 }] },
      { platform: 'codechef', label: 'CodeChef', connected: true, handle: 'demo_cc_coder', uniqueSolved: 6, uniqueAttempted: 11, totalSubmissions: 21, acceptedSubmissions: 6, contestsCount: 3, currentRating: 1628, latestRatingChange: 64, latestContestName: 'CodeChef Starters 168', successRate: 55, highestDifficultySolved: 'Hard', difficultyDistribution: { Easy: { attempted: 1, solved: 1 }, Medium: { attempted: 8, solved: 5 }, Hard: { attempted: 2, solved: 0 } } },
    ],
    overall: {
      totalContests: 10,
      totalProblemsAttempted: 63,
      totalProblemsSolved: 42,
      totalSubmissions: 102,
      acceptedSubmissions: 42,
      unsuccessfulSubmissions: 60,
      overallAcceptanceRate: 41,
      overallSuccessRate: 67,
      averageProblemsSolvedPerContest: 2.9,
      consistency: { label: 'Consistent', stdDev: 31, positiveRate: 90 },
      practiceConsistency: { totalActiveDays: 42, totalActiveWeeks: 18, activeDaysLast30d: 14 },
      highestDifficultySolved: { codeforces: '1700', leetcode: 'Hard', codechef: 'Medium', summary: 'CF 1700 / LC Hard' },
      mostPracticedTopic: { topic: 'Arrays', problemsAttempted: 5, problemsSolved: 5 },
      recentVsHistorical: {
        recentContestCount: 5,
        historicalContestCount: 5,
        recentAvgSolved: 3.4,
        historicalAvgSolved: 2.4,
        recentAvgRatingChange: 75,
        historicalAvgRatingChange: 38,
        recentSuccessRate: 72,
        historicalSuccessRate: 63,
        accuracyTrend: 'Improving',
      },
      latestRatings: {
        codeforces: { rating: 1448, contestName: 'Codeforces Round 996 (Div. 2)', date: daysAgoIso(5) },
        leetcode: { rating: 1765, contestName: 'Weekly Contest 426', date: daysAgoIso(24) },
        codechef: { rating: 1628, contestName: 'CodeChef Starters 168', date: daysAgoIso(14) },
      },
    },
    ratingProgression,
    acceptanceOverTime: monthlyActivity,
    trendsByRange,
    topics,
    strengths,
    weaknesses,
    notPracticedTopics,
    difficultyAnalysis: [
      { tier: 'Easy', attempted: 8, solved: 8, successRate: 100 },
      { tier: 'Medium', attempted: 36, solved: 27, successRate: 75 },
      { tier: 'Hard', attempted: 19, solved: 7, successRate: 37 },
      { tier: 'Unknown', attempted: 0, solved: 0, successRate: null },
    ],
    difficultyTransition: 'Medium → Hard transition (75% Medium vs 37% Hard)',
    comfortableDifficulty: 'Medium',
    recommendedProblems: [
      { name: 'House Robber', platform: 'leetcode', difficulty: 'Medium', topics: ['Dynamic Programming'], url: 'https://leetcode.com/problems/house-robber/', targetTopic: 'Dynamic Programming', priority: 'High Priority', isRevision: false, reason: 'Targets Dynamic Programming weakness (20% current accuracy across 5 attempts).' },
      { name: 'Redundant Connection', platform: 'leetcode', difficulty: 'Medium', topics: ['Disjoint Set Union', 'Graphs'], url: 'https://leetcode.com/problems/redundant-connection/', targetTopic: 'Disjoint Set Union', priority: 'High Priority', isRevision: false, reason: 'Targets Disjoint Set Union weakness (25% accuracy).' },
      { name: 'Range Sum Query - Mutable', platform: 'leetcode', difficulty: 'Medium', topics: ['Segment Tree', 'Fenwick Tree'], url: 'https://leetcode.com/problems/range-sum-query-mutable/', targetTopic: 'Segment Tree', priority: 'High Priority', isRevision: false, reason: 'Targets Segment Tree range-update bugs.' },
      { name: 'Dijkstra?', platform: 'codeforces', difficulty: 'Hard', topics: ['Shortest Path', 'Graphs'], url: 'https://codeforces.com/problemset/problem/20/C', targetTopic: 'Shortest Path', priority: 'High Priority', isRevision: false, reason: 'Targets Shortest Path implementation speed.' },
      { name: 'Sliding Window Maximum', platform: 'leetcode', difficulty: 'Hard', topics: ['Queue', 'Sliding Window'], url: 'https://leetcode.com/problems/sliding-window-maximum/', targetTopic: 'Sliding Window', priority: 'High Priority', isRevision: false, reason: 'Targets Sliding Window complexity optimization.' },
    ],
    problemSolvingAnalysis: {
      verdictTotals: { WRONG_ANSWER: 18, TIME_LIMIT_EXCEEDED: 12, RUNTIME_ERROR: 3 },
      multiAttemptProblems: 16,
      slowSolveCount: 6,
      observedBehavior: [
        'Observed 18 problem(s) with Wrong Answer verdicts.',
        'Observed 12 problem(s) hitting Time Limit Exceeded.',
        'Observed 16 problem(s) requiring 3+ submission attempts.',
        'Difficulty step-down detected at Medium → Hard transition (75% Medium vs 37% Hard).',
      ],
      possibleExplanations: [
        'Inferred: edge-case handling or invariant verification before coding may need stronger dry-run checks.',
        'Inferred: algorithm time-complexity selection or constraint analysis before implementation could be tightened.',
        'Inferred: bridging multi-concept problem patterns with timed upsolving will stabilize higher-tier solves.',
      ],
    },
    upcomingContests: [
      { platform: 'codeforces', title: 'Codeforces Round (Simulated Next)', startTime: daysAgoIso(-3) },
    ],
  };

  return {
    handles: { codeforces: 'demo_cf_coder', leetcode: 'demo_lc_coder', codechef: 'demo_cc_coder' },
    lastSyncedAt: now.toISOString(),
    dataHash: 'client-simulated-demo-v2',
    analytics,
    latestReport: null,
    reportStale: false,
    comparison: null,
    reportCount: 0,
  };
}

export function buildClientOfflineReport({ analytics, dailyMinutes = 90 }) {
  const overall = analytics?.overall || {};
  const strengths = (analytics?.strengths || []).slice(0, 5);
  const weaknesses = (analytics?.weaknesses || []).slice(0, 5);
  const primaryWeak = weaknesses[0]?.topic || 'Dynamic Programming';
  const secondaryWeak = weaknesses[1]?.topic || 'Disjoint Set Union';
  const primaryStrong = strengths[0]?.topic || 'Arrays';
  const scale = Math.max(1, Math.round(dailyMinutes / 30));

  const aiReport = {
    summary: `Across ${overall.totalContests || 0} contests and ${overall.totalProblemsSolved || 0} unique solved problems (${overall.overallSuccessRate ?? 'N/A'}% accuracy), ${primaryStrong} is your most dependable edge while ${primaryWeak} and ${secondaryWeak} offer the highest rating upside.`,
    strengths: strengths.map((s) => ({
      topic: s.topic,
      successRate: s.successRate,
      reason: s.reason,
      confidence: s.confidence,
      nextStep: s.advancementSuggestion,
    })),
    weaknesses: weaknesses.map((w) => ({
      topic: w.topic,
      successRate: w.successRate,
      reason: w.repeatedPatterns,
      confidence: w.confidence,
      actionTip: w.practiceStrategy,
    })),
    priorityTopics: [
      ...weaknesses.slice(0, 3).map((w, i) => ({
        topic: w.topic,
        priority: i === 0 ? 'High' : 'Medium',
        reason: `${w.successRate}% accuracy across ${w.attemptedCount} attempts (${w.repeatedPatterns}).`,
        focusBeforeNextContest: `Complete ${2 + scale} timed Medium ${w.topic} drills with complexity bounds written upfront.`,
      })),
    ],
    recommendations: [
      `Target ${primaryWeak} before your next rated contest to reduce WRONG_ANSWER and TLE retries.`,
      `Keep ${primaryStrong} sharp with 1 Hard multi-tag problem per week.`,
      ...(analytics?.problemSolvingAnalysis?.observedBehavior?.slice(0, 2) || []),
    ],
    nextContestFocus: {
      readinessSummary: `Lock in early solves using ${primaryStrong}, then reserve focused time for ${primaryWeak} transitions.`,
      topicsToRevise: [primaryWeak, secondaryWeak, primaryStrong],
      targetGoals: [
        'Clear Easy/Medium problems cleanly on 1st attempt.',
        `Dry-run boundary inputs before submitting ${primaryWeak} solutions.`,
      ],
    },
    studyPlan: {
      '7Days': [
        {
          taskId: '7d-0',
          dayRange: 'Days 1-3',
          focusTopic: primaryWeak,
          subtopic: 'Core invariants & state transitions',
          dailyMinutes,
          recommendedDifficulty: 'Medium',
          objectives: [`Review core state transitions & invariants in ${primaryWeak}.`, 'Verify constraints before coding.'],
          expectedOutcome: `Reach >=70% accuracy on Medium ${primaryWeak} drills.`,
          targetProblemsCount: Math.max(3, scale * 2),
          drillType: 'Concept rebuild',
          completed: false,
          completedAt: null,
        },
        {
          taskId: '7d-1',
          dayRange: 'Days 4-7',
          focusTopic: secondaryWeak,
          subtopic: 'Timed implementation drills',
          dailyMinutes,
          recommendedDifficulty: 'Medium',
          objectives: [`Solve timed Medium ${secondaryWeak} problems.`, 'Upsolve every non-AC attempt.'],
          expectedOutcome: `Eliminate repeated retries in ${secondaryWeak}.`,
          targetProblemsCount: Math.max(4, scale * 2 + 1),
          drillType: 'Timed sets',
          completed: false,
          completedAt: null,
        },
      ],
      '14Days': [
        {
          taskId: '14d-0',
          dayRange: 'Days 1-7',
          focusTopic: `${primaryWeak} + ${secondaryWeak}`,
          subtopic: 'Pattern recognition under contest clock',
          dailyMinutes,
          recommendedDifficulty: 'Medium',
          objectives: [`Reach >=75% accuracy on targeted Medium ${primaryWeak} drills.`],
          expectedOutcome: `Sustained accuracy gain in ${primaryWeak} & ${secondaryWeak}.`,
          targetProblemsCount: Math.max(6, scale * 3),
          drillType: 'Topic remediation',
          completed: false,
          completedAt: null,
        },
        {
          taskId: '14d-1',
          dayRange: 'Days 8-14',
          focusTopic: weaknesses[2]?.topic || 'Segment Tree',
          subtopic: 'Combined tag sets',
          dailyMinutes,
          recommendedDifficulty: 'Medium-Hard',
          objectives: ['Mix weak and strong tags in 90-minute mini-contests.'],
          expectedOutcome: 'Confident complexity selection before implementation.',
          targetProblemsCount: Math.max(6, scale * 3 + 1),
          drillType: 'Mixed simulation',
          completed: false,
          completedAt: null,
        },
      ],
      '30Days': [
        {
          taskId: '30d-0',
          dayRange: 'Days 1-15',
          focusTopic: `${primaryWeak} & ${secondaryWeak}`,
          subtopic: 'Deep weakness overhaul',
          dailyMinutes,
          recommendedDifficulty: 'Medium-Hard',
          objectives: ['Eliminate 3+ attempt penalties with explicit corner-case checklists.'],
          expectedOutcome: 'Consistent Medium solve speed under 25 minutes.',
          targetProblemsCount: Math.max(12, scale * 5),
          drillType: 'Deep overhaul',
          completed: false,
          completedAt: null,
        },
        {
          taskId: '30d-1',
          dayRange: 'Days 16-30',
          focusTopic: `Hard Transitions (${primaryStrong})`,
          subtopic: 'Virtual contests & upsolving',
          dailyMinutes,
          recommendedDifficulty: 'Hard',
          objectives: ['Complete 4 full virtual contests and upsolve the first unsolved Hard problem.'],
          expectedOutcome: 'Smooth Medium → Hard transition.',
          targetProblemsCount: Math.max(14, scale * 6),
          drillType: 'Virtual contests',
          completed: false,
          completedAt: null,
        },
      ],
    },
  };

  return {
    _id: `offline-report-${Date.now()}`,
    createdAt: new Date().toISOString(),
    dataHash: 'client-offline',
    dailyMinutes,
    analyticsSummary: {
      totalContests: overall.totalContests || 0,
      totalProblemsAttempted: overall.totalProblemsAttempted || 0,
      totalProblemsSolved: overall.totalProblemsSolved || 0,
      overallSuccessRate: overall.overallSuccessRate ?? null,
    },
    aiReport,
    modelUsed: 'offline-client-analyst',
    isFallback: true,
  };
}

export function buildClientOfflineMentorReply({ analytics, question }) {
  const q = String(question || '').toLowerCase();
  const weaknesses = analytics?.weaknesses || [];
  const strengths = analytics?.strengths || [];
  const overall = analytics?.overall || {};
  const topWeak = weaknesses[0];
  const topStrong = strengths[0];

  if (!analytics?.dataAvailability?.hasAnyData) {
    return 'Load Simulated Offline Data or sync a platform handle first so I can base coaching on concrete topic metrics.\n\n(Generated via Offline Client Coach fallback)';
  }
  if (q.includes('weak') || q.includes('struggl')) {
    return `Your top weakness is ${topWeak?.topic || 'Dynamic Programming'} (${topWeak?.successRate ?? 'N/A'}% accuracy — ${topWeak?.repeatedPatterns || 'multiple retries'}). Focus on Medium invariant drills before your next round.\n\n(Generated via Offline Client Coach fallback)`;
  }
  if (q.includes('strength') || q.includes('hard') || q.includes('ready')) {
    return `You are comfortable at the ${analytics.comfortableDifficulty || 'Medium'} tier. Strongest topic: ${topStrong?.topic || 'Arrays'} (${topStrong?.successRate ?? 'N/A'}%). ${topStrong?.advancementSuggestion || ''}\n\n(Generated via Offline Client Coach fallback)`;
  }
  return `Snapshot summary: ${overall.totalContests || 0} contests, ${overall.overallSuccessRate ?? 'N/A'}% accuracy (30d trend: ${overall.recentVsHistorical?.accuracyTrend || 'Insufficient Data'}). Focus on ${topWeak?.topic || 'Dynamic Programming'} before your next contest while banking fast points on ${topStrong?.topic || 'Arrays'}.\n\n(Generated via Offline Client Coach fallback)`;
}
