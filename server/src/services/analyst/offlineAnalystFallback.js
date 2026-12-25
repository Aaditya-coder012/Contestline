const { sha256 } = require('../../utils/crypto');

function daysAgo(days, now = new Date()) {
  return new Date(now.getTime() - days * 86400 * 1000);
}

function buildSimulatedSnapshot(now = new Date()) {
  const contests = [
    { platform: 'codeforces', externalId: 'sim-cf-981', name: 'Codeforces Round 981 (Div. 3)', date: daysAgo(130, now), rank: 2410, oldRating: 1240, newRating: 1295, ratingChange: 55, problemsAttempted: 4, problemsSolved: 3, score: null, source: 'simulated-demo' },
    { platform: 'leetcode', externalId: 'sim-lc-418', name: 'Weekly Contest 418', date: daysAgo(112, now), rank: 3120, oldRating: 1580, newRating: 1625, ratingChange: 45, problemsAttempted: 4, problemsSolved: 2, score: null, source: 'simulated-demo' },
    { platform: 'codechef', externalId: 'sim-cc-160', name: 'CodeChef Starters 160', date: daysAgo(98, now), rank: 890, oldRating: 1460, newRating: 1502, ratingChange: 42, problemsAttempted: 4, problemsSolved: 2, score: null, source: 'simulated-demo' },
    { platform: 'codeforces', externalId: 'sim-cf-986', name: 'Codeforces Round 986 (Div. 2)', date: daysAgo(84, now), rank: 2850, oldRating: 1295, newRating: 1278, ratingChange: -17, problemsAttempted: 4, problemsSolved: 2, score: null, source: 'simulated-demo' },
    { platform: 'leetcode', externalId: 'sim-lc-422', name: 'Biweekly Contest 144', date: daysAgo(68, now), rank: 2150, oldRating: 1625, newRating: 1692, ratingChange: 67, problemsAttempted: 4, problemsSolved: 3, score: null, source: 'simulated-demo' },
    { platform: 'codechef', externalId: 'sim-cc-164', name: 'CodeChef Starters 164', date: daysAgo(52, now), rank: 640, oldRating: 1502, newRating: 1564, ratingChange: 62, problemsAttempted: 4, problemsSolved: 3, score: null, source: 'simulated-demo' },
    { platform: 'codeforces', externalId: 'sim-cf-992', name: 'Codeforces Round 992 (Div. 2)', date: daysAgo(38, now), rank: 1690, oldRating: 1278, newRating: 1365, ratingChange: 87, problemsAttempted: 4, problemsSolved: 3, score: null, source: 'simulated-demo' },
    { platform: 'leetcode', externalId: 'sim-lc-426', name: 'Weekly Contest 426', date: daysAgo(24, now), rank: 1480, oldRating: 1692, newRating: 1765, ratingChange: 73, problemsAttempted: 4, problemsSolved: 3, score: null, source: 'simulated-demo' },
    { platform: 'codechef', externalId: 'sim-cc-168', name: 'CodeChef Starters 168', date: daysAgo(14, now), rank: 495, oldRating: 1564, newRating: 1628, ratingChange: 64, problemsAttempted: 5, problemsSolved: 4, score: null, source: 'simulated-demo' },
    { platform: 'codeforces', externalId: 'sim-cf-996', name: 'Codeforces Round 996 (Div. 2)', date: daysAgo(5, now), rank: 1210, oldRating: 1365, newRating: 1448, ratingChange: 83, problemsAttempted: 5, problemsSolved: 4, score: null, source: 'simulated-demo' },
  ];

  // Rich multi-platform problems covering Fundamentals, Data Structures, Algorithms, plus some Advanced Topics left unpracticed ("Not Practiced Yet")
  const defs = [
    ['cf', '101', 'Balanced Subarray Split', 'Easy', 1000, ['Arrays', 'Prefix Sum'], true, 1, ['OK'], 125],
    ['cf', '102', 'Pair Sum Rotation', 'Easy', 1100, ['Arrays', 'Two Pointers'], true, 1, ['OK'], 118],
    ['lc', '103', 'Minimum Window Coverage', 'Medium', 'Medium', ['Strings', 'Sliding Window'], true, 2, ['WRONG_ANSWER', 'AC'], 102],
    ['cf', '104', 'Distinct Hash Windows', 'Medium', 1400, ['Arrays', 'Hashing', 'Sliding Window'], true, 1, ['OK'], 85],
    ['lc', '105', 'Merge Interval Queries', 'Medium', 'Medium', ['Arrays', 'Sorting'], true, 1, ['OK'], 64],
    ['cc', '106', 'Prefix Parity Flip', 'Medium', 1500, ['Strings', 'Prefix Sum'], false, 3, ['WRONG_ANSWER'], 26],
    ['cf', '107', 'Peak Threshold Search', 'Easy', 1100, ['Binary Search'], true, 1, ['OK'], 110],
    ['cf', '108', 'Kth Allocation Bound', 'Medium', 1400, ['Binary Search', 'Greedy'], true, 1, ['OK'], 72],
    ['lc', '109', 'Split Array Max Cost', 'Hard', 'Hard', ['Binary Search'], true, 2, ['WRONG_ANSWER', 'AC'], 36],
    ['cf', '110', 'Aggressive Guards Placement', 'Medium', 1500, ['Binary Search', 'Sorting'], true, 1, ['OK'], 19],
    ['cc', '111', 'Monotone Speed Limit', 'Medium', 1450, ['Binary Search'], false, 2, ['TIME_LIMIT_EXCEEDED'], 9],
    ['cf', '112', 'Two-Sided Sweeps', 'Easy', 1000, ['Two Pointers', 'Sorting'], true, 1, ['OK'], 95],
    ['lc', '113', 'Three-Way Partition Match', 'Medium', 'Medium', ['Two Pointers', 'Strings'], true, 1, ['OK'], 47],
    ['cf', '114', 'Sliding Median Window', 'Medium', 1600, ['Sliding Window', 'Hashing', 'Heap / Priority Queue'], false, 3, ['TIME_LIMIT_EXCEEDED'], 21],
    ['lc', '115', 'Subarray Sum Equals K', 'Medium', 'Medium', ['Prefix Sum', 'Hashing'], true, 1, ['OK'], 76],
    ['cf', '116', 'Frequency Balance Map', 'Easy', 1100, ['Hashing', 'Strings'], true, 1, ['OK'], 55],
    ['lc', '117', 'Custom Comparator Schedule', 'Medium', 'Medium', ['Sorting', 'Greedy'], true, 1, ['OK'], 41],
    ['cf', '118', 'Next Greater Bars', 'Medium', 1400, ['Stack'], true, 2, ['WRONG_ANSWER', 'OK'], 88],
    ['lc', '119', 'Monotonic Window Queue', 'Hard', 'Hard', ['Queue', 'Sliding Window'], false, 3, ['TIME_LIMIT_EXCEEDED'], 17],
    ['cf', '120', 'Bracket Repair Stack', 'Easy', 1000, ['Stack', 'Strings'], true, 1, ['OK'], 62],
    ['lc', '121', 'Cycle Entry Pointer', 'Medium', 'Medium', ['Linked List', 'Two Pointers'], true, 1, ['OK'], 114],
    ['lc', '122', 'Reverse K-Group List', 'Hard', 'Hard', ['Linked List'], false, 3, ['RUNTIME_ERROR', 'WRONG_ANSWER'], 44],
    ['lc', '123', 'Flatten Nested Linked Nodes', 'Medium', 'Medium', ['Linked List'], true, 1, ['OK'], 14],
    ['cf', '124', 'Tree Diameter Pruning', 'Medium', 1500, ['Trees', 'DFS'], true, 1, ['OK'], 79],
    ['lc', '125', 'Validate BST Subtree', 'Medium', 'Medium', ['Binary Search Tree', 'DFS'], true, 1, ['OK'], 51],
    ['cf', '126', 'Balanced Tree Order Merge', 'Hard', 1800, ['Trees', 'Binary Search Tree'], false, 4, ['TIME_LIMIT_EXCEEDED', 'WRONG_ANSWER'], 15],
    ['cf', '127', 'Connected Island Bridges', 'Medium', 1400, ['Graphs', 'BFS', 'DFS'], true, 1, ['OK'], 93],
    ['lc', '128', 'Course Cycle Detection', 'Medium', 'Medium', ['Graphs', 'Topological Sorting', 'BFS'], true, 2, ['WRONG_ANSWER', 'AC'], 60],
    ['cc', '129', 'Bipartite Relay Coloring', 'Medium', 1650, ['Graphs', 'BFS'], false, 3, ['WRONG_ANSWER'], 11],
    ['cf', '130', 'Greedy Bandwidth Pairing', 'Medium', 1500, ['Greedy', 'Heap / Priority Queue'], true, 1, ['OK'], 48],
    ['cf', '131', 'Interval Deadline Penalty', 'Medium', 1600, ['Greedy', 'Heap / Priority Queue'], false, 3, ['WRONG_ANSWER'], 18],
    ['cf', '132', 'Knapsack State Compression', 'Medium', 1600, ['Dynamic Programming'], true, 2, ['WRONG_ANSWER', 'OK'], 106],
    ['cf', '133', 'DAG Path Transitions', 'Medium', 1700, ['Dynamic Programming', 'Graphs', 'Topological Sorting'], false, 4, ['WRONG_ANSWER', 'TIME_LIMIT_EXCEEDED'], 82],
    ['lc', '134', 'Burst Subarray Memoization', 'Hard', 'Hard', ['Dynamic Programming'], false, 5, ['TIME_LIMIT_EXCEEDED', 'WRONG_ANSWER'], 39],
    ['cc', '135', 'Matrix Chain State Split', 'Hard', 1950, ['Dynamic Programming'], false, 4, ['TIME_LIMIT_EXCEEDED'], 23],
    ['cf', '136', 'Grid Path DP Constraints', 'Hard', 1900, ['Dynamic Programming'], false, 3, ['WRONG_ANSWER'], 8],
    ['lc', '137', 'Subset Backtrack Permutations', 'Medium', 'Medium', ['Recursion & Backtracking'], true, 1, ['OK'], 71],
    ['cf', '138', 'Divide Conquer Inversions', 'Medium', 1600, ['Recursion & Backtracking', 'Sorting'], true, 2, ['WRONG_ANSWER', 'OK'], 32],
    ['lc', '139', 'N-Queens Conflict Pruning', 'Hard', 'Hard', ['Recursion & Backtracking'], false, 3, ['TIME_LIMIT_EXCEEDED'], 6],
    ['cf', '140', 'XOR Prefix Basis', 'Medium', 1500, ['Bit Manipulation', 'Prefix Sum'], true, 1, ['OK'], 67],
    ['cc', '141', 'Bitwise And Submasks', 'Medium', 1550, ['Bit Manipulation'], true, 2, ['WRONG_ANSWER', 'OK'], 25],
    ['cf', '142', 'Prime Sieve Divisors', 'Medium', 1500, ['Number Theory', 'Mathematics'], true, 1, ['OK'], 89],
    ['cf', '143', 'Modular Inverse Chains', 'Hard', 1800, ['Number Theory', 'Combinatorics'], false, 3, ['WRONG_ANSWER', 'RUNTIME_ERROR'], 28],
    ['cc', '144', 'GCD Pair Partition', 'Medium', 1650, ['Number Theory'], false, 3, ['WRONG_ANSWER'], 12],
    ['cf', '145', 'Combinatorics Grid Paths', 'Medium', 1600, ['Mathematics', 'Combinatorics'], true, 2, ['OK'], 53],
    ['cf', '146', 'Range Lazy Update Query', 'Hard', 1900, ['Segment Tree'], false, 4, ['TIME_LIMIT_EXCEEDED', 'RUNTIME_ERROR'], 45],
    ['cf', '147', 'Point Update Max Segment', 'Medium', 1700, ['Segment Tree'], true, 2, ['OK'], 27],
    ['cc', '148', 'Range Dynamic Query', 'Hard', 1850, ['Segment Tree'], false, 3, ['WRONG_ANSWER'], 7],
    ['cf', '149', 'Offline DSU Connectivity', 'Medium', 1650, ['Disjoint Set Union', 'Graphs'], true, 2, ['WRONG_ANSWER', 'OK'], 58],
    ['lc', '150', 'Weighted Ratio Union Find', 'Hard', 'Hard', ['Disjoint Set Union'], false, 3, ['WRONG_ANSWER'], 20],
    ['cf', '151', 'Rollback DSU Components', 'Hard', 2000, ['Disjoint Set Union'], false, 3, ['TIME_LIMIT_EXCEEDED'], 4],
    ['lc', '152', 'Prefix Dictionary Trie', 'Medium', 'Medium', ['Trie', 'Strings'], true, 1, ['OK'], 69],
    ['cf', '153', 'Maximum XOR Trie Query', 'Hard', 1850, ['Trie', 'Bit Manipulation'], false, 3, ['WRONG_ANSWER'], 30],
    ['lc', '154', 'Word Search Matrix Trie', 'Hard', 'Hard', ['Trie', 'Recursion & Backtracking'], false, 3, ['TIME_LIMIT_EXCEEDED'], 10],
    ['cf', '155', 'Dijkstra Multi-State Graph', 'Hard', 1850, ['Shortest Path', 'Graphs'], false, 4, ['TIME_LIMIT_EXCEEDED', 'WRONG_ANSWER'], 42],
    ['lc', '156', 'Network Shortest Route', 'Medium', 'Medium', ['Shortest Path', 'Heap / Priority Queue'], true, 1, ['OK'], 34],
    ['cf', '157', 'MST Kruskal Bridges', 'Hard', 1900, ['Minimum Spanning Tree', 'Disjoint Set Union'], false, 3, ['WRONG_ANSWER'], 3],
    ['cf', '158', 'Cable Network Spanning Cost', 'Medium', 1550, ['Minimum Spanning Tree'], true, 1, ['OK'], 22],
    ['lc', '159', 'Min Cost Connect Grid', 'Hard', 'Hard', ['Minimum Spanning Tree'], false, 3, ['WRONG_ANSWER'], 2],
    ['lc', '160', 'Sliding Queue Maximum', 'Medium', 'Medium', ['Queue'], true, 1, ['OK'], 16],
    ['cf', '161', 'Deque Circular Shift', 'Medium', 1450, ['Queue'], true, 1, ['OK'], 5],
    ['lc', '162', 'Symmetric Tree Mirror Check', 'Easy', 'Easy', ['Trees'], true, 1, ['OK'], 13],
    ['lc', '163', 'Kth Smallest BST Element', 'Medium', 'Medium', ['Binary Search Tree'], true, 1, ['OK'], 11],
  ];

  const platformMap = { cf: 'codeforces', lc: 'leetcode', cc: 'codechef' };
  const problems = defs.map(([pCode, id, name, tier, rawDiff, topics, solved, attempts, verdicts, ageDays]) => {
    const platform = platformMap[pCode];
    return {
      platform,
      problemKey: `${platform}:sim:${id}`,
      externalId: `sim:${id}`,
      name,
      difficultyTier: tier,
      rawDifficulty: rawDiff,
      topics,
      solved,
      attempts,
      verdicts,
      timeTakenSec: solved ? 900 + (Number(id) % 4) * 520 : 2550,
      contestExternalId: null,
      timestamp: daysAgo(ageDays, now),
      source: 'simulated-demo',
    };
  });

  const handles = {
    codeforces: 'demo_cf_coder',
    leetcode: 'demo_lc_coder',
    codechef: 'demo_cc_coder',
  };

  const cfContests = contests.filter((c) => c.platform === 'codeforces').length;
  const lcContests = contests.filter((c) => c.platform === 'leetcode').length;
  const ccContests = contests.filter((c) => c.platform === 'codechef').length;

  const platformStatus = {
    codeforces: {
      connected: true,
      handle: handles.codeforces,
      fetchedAt: now.toISOString(),
      contestCount: cfContests,
      problemCount: problems.filter((p) => p.platform === 'codeforces').length,
      error: null,
      limitations: [`Simulated offline sample dataset for Codeforces (${cfContests} contests + verdict logs).`],
    },
    leetcode: {
      connected: true,
      handle: handles.leetcode,
      fetchedAt: now.toISOString(),
      contestCount: lcContests,
      problemCount: problems.filter((p) => p.platform === 'leetcode').length,
      error: null,
      limitations: [`Simulated offline sample dataset for LeetCode (${lcContests} contests + topic problems).`],
    },
    codechef: {
      connected: true,
      handle: handles.codechef,
      fetchedAt: now.toISOString(),
      contestCount: ccContests,
      problemCount: problems.filter((p) => p.platform === 'codechef').length,
      error: null,
      limitations: [`Simulated offline sample dataset for CodeChef (${ccContests} contests + topic problems).`],
    },
    manual: { contestCount: 0, problemCount: 0, importedAt: null },
  };

  const canonical = JSON.stringify({
    simulated: true,
    contests: contests.map((c) => [c.platform, c.externalId, c.newRating]),
    problems: problems.map((p) => [p.problemKey, p.solved, p.attempts]),
  });

  return {
    handles,
    contests,
    problems,
    topicAggregates: [],
    platformStatus,
    isSimulated: true,
    dataHash: sha256(canonical),
  };
}

function getCompletedTaskTopics(previousReport) {
  const completed = new Set();
  const plan = previousReport?.aiReport?.studyPlan;
  if (!plan) return completed;
  for (const bucket of ['7Days', '14Days', '30Days']) {
    for (const step of plan[bucket] || []) {
      if (step?.completed && step?.focusTopic) {
        completed.add(step.focusTopic);
      }
    }
  }
  return completed;
}

function buildOfflinePerformanceReport({ analytics, dailyMinutes = 90, previousReport = null }) {
  const overall = analytics.overall || {};
  const completedTopics = getCompletedTaskTopics(previousReport);
  const strengthsList = (analytics.strengths || []).slice(0, 5);
  const rawWeaknesses = analytics.weaknesses || [];
  // Deprioritize already-completed study tasks so next weak topics step up
  const weaknessesList = [
    ...rawWeaknesses.filter((w) => !completedTopics.has(w.topic)),
    ...rawWeaknesses.filter((w) => completedTopics.has(w.topic)),
  ].slice(0, 5);

  const avgTopics = (analytics.topics || []).filter((t) => t.classification === 'Average').slice(0, 2);
  const primaryWeak = weaknessesList[0]?.topic || avgTopics[0]?.topic || 'Dynamic Programming';
  const secondaryWeak = weaknessesList[1]?.topic || avgTopics[1]?.topic || 'Graphs';
  const tertiaryWeak = weaknessesList[2]?.topic || 'Segment Tree';
  const primaryStrong = strengthsList[0]?.topic || 'Arrays';

  const rateText =
    overall.overallSuccessRate !== null && overall.overallSuccessRate !== undefined
      ? `${overall.overallSuccessRate}%`
      : 'unverified attempt-rate';
  const trendText = overall.recentVsHistorical?.accuracyTrend || 'Insufficient Data';
  const scale = Math.max(1, Math.round(dailyMinutes / 30));

  const upcomingTitle = analytics.upcomingContests?.[0]?.title
    ? `${analytics.upcomingContests[0].title} (${analytics.upcomingContests[0].platform})`
    : 'your next rated contest';

  const completedNote = completedTopics.size > 0
    ? ` Building on ${completedTopics.size} completed study task(s), the next focus shifts toward remaining bottlenecks.`
    : '';

  const summary = [
    `Across ${overall.totalContests || 0} recorded contests and ${overall.totalProblemsSolved || 0} unique solved problems (${rateText} overall accuracy, trend: ${trendText}),`,
    `your strongest edge is ${primaryStrong}, while ${primaryWeak}${weaknessesList[1] ? ` and ${secondaryWeak}` : ''} create the largest rating upside.${completedNote}`,
  ].join(' ');

  const strengths = strengthsList.map((s) => ({
    topic: s.topic,
    successRate: s.successRate,
    reason: s.reason,
    confidence: s.confidence,
    nextStep: s.advancementSuggestion,
  }));

  const weaknesses = weaknessesList.map((w) => ({
    topic: w.topic,
    successRate: w.successRate,
    reason: `${w.repeatedPatterns}.`,
    confidence: w.confidence,
    actionTip: w.practiceStrategy,
  }));

  const priorityTopics = [
    ...weaknessesList.slice(0, 3).map((w, idx) => ({
      topic: w.topic,
      priority: idx === 0 ? 'High' : 'Medium',
      reason: `${w.successRate}% accuracy across ${w.attemptedCount} problems (${w.repeatedPatterns}).`,
      focusBeforeNextContest: `Complete ${2 + scale} timed Medium problems in ${w.topic} with edge-case dry runs before submitting.`,
    })),
    ...(strengthsList[0]
      ? [
          {
            topic: strengthsList[0].topic,
            priority: 'Low',
            reason: `Maintenance: already strong at ${strengthsList[0].successRate}%; preserve speed on harder variants.`,
            focusBeforeNextContest: `Solve 1 Hard ${strengthsList[0].topic} problem to sharpen upper-tier contest speed.`,
          },
        ]
      : []),
  ];

  const recommendations = [
    `Prioritize ${primaryWeak} before ${upcomingTitle}, verifying constraints before coding to cut repeated WA/TLE penalties.`,
    analytics.difficultyTransition
      ? `Address your ${analytics.difficultyTransition} by practicing 2–3 bridge Medium-to-Hard problems daily.`
      : analytics.comfortableDifficulty
        ? `Your comfortable tier is ${analytics.comfortableDifficulty}. Allocate ~65% of practice to ${analytics.comfortableDifficulty === 'Easy' ? 'Medium' : 'Hard'} transition problems.`
        : 'Build a baseline across 10+ Easy and Medium tagged problems so topic strengths can be measured with Medium/High confidence.',
    ...(analytics.problemSolvingAnalysis?.observedBehavior?.slice(0, 2) || []),
  ];

  const studyPlan = {
    '7Days': [
      {
        taskId: '7d-0',
        dayRange: 'Days 1-3',
        focusTopic: primaryWeak,
        subtopic: 'Core invariants & state transitions',
        dailyMinutes,
        recommendedDifficulty: 'Medium',
        objectives: [
          `Review core patterns and invariants in ${primaryWeak}.`,
          'Write 3 boundary checks before running submissions.',
        ],
        expectedOutcome: `Reach >=70% first-attempt accuracy on Medium ${primaryWeak} drills.`,
        targetProblemsCount: Math.max(3, scale * 2),
        drillType: 'Concept rebuild',
        completed: false,
        completedAt: null,
      },
      {
        taskId: '7d-1',
        dayRange: 'Days 4-7',
        focusTopic: secondaryWeak,
        subtopic: 'Timed multi-constraint implementation',
        dailyMinutes,
        recommendedDifficulty: 'Medium',
        objectives: [
          `Solve Medium timed sets mixing ${secondaryWeak} and ${primaryWeak}.`,
          'Log root causes for every non-AC attempt.',
        ],
        expectedOutcome: `Reduce 3+ submission retries across ${secondaryWeak}.`,
        targetProblemsCount: Math.max(4, scale * 2 + 1),
        drillType: 'Timed problem drill',
        completed: false,
        completedAt: null,
      },
    ],
    '14Days': [
      {
        taskId: '14d-0',
        dayRange: 'Days 1-7',
        focusTopic: `${primaryWeak} + ${secondaryWeak}`,
        subtopic: 'Pattern recognition under contest timer',
        dailyMinutes,
        recommendedDifficulty: 'Medium',
        objectives: [
          `Raise accuracy above 75% on targeted Medium ${primaryWeak} sets.`,
          'Verify time complexity analytically before coding.',
        ],
        expectedOutcome: `Sustained >=75% solve rate in ${primaryWeak} & ${secondaryWeak}.`,
        targetProblemsCount: Math.max(6, scale * 3),
        drillType: 'Structured remediation',
        completed: false,
        completedAt: null,
      },
      {
        taskId: '14d-1',
        dayRange: 'Days 8-14',
        focusTopic: tertiaryWeak,
        subtopic: 'Combined tag & edge-case resilience',
        dailyMinutes,
        recommendedDifficulty: 'Medium-Hard',
        objectives: [
          `Pair ${tertiaryWeak} with ${primaryStrong} in 90-minute mini-contests.`,
          'Upsolve at least 1 failed contest problem immediately after each session.',
        ],
        expectedOutcome: 'Zero unverified TLEs in timed practice rounds.',
        targetProblemsCount: Math.max(6, scale * 3 + 1),
        drillType: 'Mixed contest simulation',
        completed: false,
        completedAt: null,
      },
    ],
    '30Days': [
      {
        taskId: '30d-0',
        dayRange: 'Days 1-15',
        focusTopic: `${primaryWeak} & ${secondaryWeak}`,
        subtopic: 'Full gap closure & upsolving workflow',
        dailyMinutes,
        recommendedDifficulty: 'Medium-Hard',
        objectives: [
          `Close fundamental gaps across ${primaryWeak} and ${secondaryWeak}.`,
          'Track time-to-first-AC across timed drills.',
        ],
        expectedOutcome: 'Consistent Medium solve speed under 25 minutes.',
        targetProblemsCount: Math.max(12, scale * 5),
        drillType: 'Deep weakness overhaul',
        completed: false,
        completedAt: null,
      },
      {
        taskId: '30d-1',
        dayRange: 'Days 16-30',
        focusTopic: `Hard Transitions (${primaryStrong} + ${tertiaryWeak})`,
        subtopic: 'Virtual contest execution & Hard upsolving',
        dailyMinutes,
        recommendedDifficulty: 'Hard',
        objectives: [
          'Run 4 full virtual contests matching your target platform duration.',
          'Upsolve the first unsolved Hard problem from every virtual contest.',
        ],
        expectedOutcome: 'Smooth Medium → Hard transition and positive contest rating deltas.',
        targetProblemsCount: Math.max(14, scale * 6),
        drillType: 'Virtual contests + upsolving',
        completed: false,
        completedAt: null,
      },
    ],
  };

  return {
    aiReport: {
      summary,
      strengths,
      weaknesses,
      priorityTopics,
      recommendations,
      nextContestFocus: {
        readinessSummary: `Before ${upcomingTitle}, concentrate revision on ${primaryWeak}${weaknessesList[1] ? ` and ${secondaryWeak}` : ''} while locking in fast solves on ${primaryStrong}.`,
        topicsToRevise: [primaryWeak, secondaryWeak, primaryStrong].filter((v, i, a) => v && a.indexOf(v) === i),
        targetGoals: [
          `Solve initial Easy/Medium problems cleanly on 1st attempt using ${primaryStrong}.`,
          `Reserve at least 35 minutes for a careful ${primaryWeak} problem with dry-run edge cases.`,
        ],
      },
      studyPlan,
    },
    modelUsed: 'offline-deterministic-analyst',
    isFallback: true,
  };
}

function buildOfflineMentorReply({ analytics, latestReport = null, question = '' }) {
  const q = String(question || '').toLowerCase();
  const overall = analytics?.overall || {};
  const strengths = analytics?.strengths || [];
  const weaknesses = analytics?.weaknesses || [];
  const observed = analytics?.problemSolvingAnalysis?.observedBehavior || [];
  const upcoming = analytics?.upcomingContests?.[0];

  const topWeak = weaknesses[0];
  const topStrong = strengths[0];

  const lines = [];

  if (!analytics?.dataAvailability?.hasAnyData) {
    lines.push(
      'No contest or problem history is loaded yet. Sync a Codeforces/LeetCode/CodeChef handle, import CSV/JSON logs, or click "Load Simulated Offline Data" above so I can ground coaching in real metrics.'
    );
  } else if (q.includes('next contest') || q.includes('before')) {
    lines.push(`Preparation focus${upcoming ? ` before ${upcoming.title} (${upcoming.platform})` : ''}:`);
    if (topWeak) {
      lines.push(
        `1. Immediate priority: ${topWeak.topic} (${topWeak.successRate}% success rate across ${topWeak.attemptedCount} problems; patterns: ${topWeak.repeatedPatterns}). Solve 3 Medium problems with constraint checks before coding.`
      );
    }
    if (topStrong) {
      lines.push(
        `2. Reliable points: Lean on ${topStrong.topic} (${topStrong.successRate}% accuracy) early in the contest to build momentum cleanly.`
      );
    }
    if (observed.length) {
      lines.push(`3. Watch out for: ${observed[0]}`);
    }
  } else if (q.includes('weak') || q.includes('struggl') || q.includes('fail') || q.includes('dp') || q.includes('mistake')) {
    if (weaknesses.length) {
      lines.push('Your lowest-performing topics based on verified attempts are:');
      weaknesses.slice(0, 3).forEach((w, idx) => {
        lines.push(
          `${idx + 1}. ${w.topic}: ${w.successRate}% (${w.unsuccessfulAttempts} unsolved out of ${w.attemptedCount}) — ${w.repeatedPatterns}. Strategy: ${w.practiceStrategy}`
        );
      });
    } else {
      lines.push('No topics currently meet the Weak threshold (<50% with 3+ attempts).');
    }
    if (observed.length) {
      lines.push(`Observed verdict signals: ${observed.slice(0, 2).join(' ')}`);
    }
  } else if (q.includes('strength') || q.includes('strong') || q.includes('hard') || q.includes('ready') || q.includes('difficulty')) {
    lines.push(
      `Comfortable difficulty tier: ${analytics.comfortableDifficulty || 'Needs more Medium/Hard attempts'}.${analytics.difficultyTransition ? ` Bottleneck: ${analytics.difficultyTransition}.` : ''}`
    );
    if (strengths.length) {
      lines.push(
        `Strongest topics: ${strengths.slice(0, 3).map((s) => `${s.topic} (${s.successRate}%, ${s.solvedCount}/${s.attemptedCount})`).join('; ')}.`
      );
      lines.push(`Next step: ${strengths[0].advancementSuggestion}`);
    }
  } else if (q.includes('accuracy') || q.includes('trend') || q.includes('30') || q.includes('improv') || q.includes('rating')) {
    const rvh = overall.recentVsHistorical || {};
    lines.push(
      `Overall stats: ${overall.totalContests} contests, ${overall.totalProblemsSolved}/${overall.totalProblemsAttempted} unique problems solved (${overall.overallSuccessRate ?? 'N/A'}% accuracy).`
    );
    lines.push(
      `30-day accuracy trend: ${rvh.accuracyTrend || 'Insufficient Data'} (Recent: ${rvh.recentSuccessRate ?? 'N/A'}% vs Prior: ${rvh.historicalSuccessRate ?? 'N/A'}%). Consistency: ${overall.consistency?.label || 'Insufficient Data'}.`
    );
  } else if (q.includes('plan') || q.includes('roadmap') || q.includes('study') || q.includes('7-day') || q.includes('14-day') || q.includes('30-day')) {
    const plan7 = latestReport?.aiReport?.studyPlan?.['7Days'] || [];
    if (plan7.length) {
      lines.push(`Your current 7-day sprint (${latestReport.dailyMinutes || 90}m/day):`);
      plan7.forEach((step) => {
        lines.push(`• ${step.dayRange} — ${step.focusTopic} (${step.targetProblemsCount} problems, ${step.completed ? 'Done' : 'Pending'}): ${step.objectives?.[0] || step.drillType}`);
      });
    } else {
      lines.push(
        `Recommended immediate plan: focus Days 1–7 on ${topWeak?.topic || 'your weakest tagged topic'} (${topWeak?.successRate ?? 'N/A'}% accuracy), then mix timed Medium sets with ${topStrong?.topic || 'your strongest topic'}.`
      );
    }
  } else {
    lines.push(
      `Summary from your Contestline metrics (${overall.totalContests} contests, ${overall.overallSuccessRate ?? 'N/A'}% overall success rate):`
    );
    if (topStrong) lines.push(`• Top strength: ${topStrong.topic} (${topStrong.successRate}%).`);
    if (topWeak) lines.push(`• Primary weakness: ${topWeak.topic} (${topWeak.successRate}% — ${topWeak.repeatedPatterns}).`);
    if (latestReport?.aiReport?.nextContestFocus?.readinessSummary) {
      lines.push(`• Next contest focus: ${latestReport.aiReport.nextContestFocus.readinessSummary}`);
    }
  }

  lines.push('\n(Generated via Offline Deterministic Coach fallback)');

  return {
    answer: lines.join('\n'),
    modelUsed: 'offline-deterministic-mentor',
    isFallback: true,
  };
}

module.exports = {
  buildSimulatedSnapshot,
  buildOfflinePerformanceReport,
  buildOfflineMentorReply,
};
