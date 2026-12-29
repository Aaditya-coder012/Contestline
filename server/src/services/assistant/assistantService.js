const { GoogleGenAI } = require('@google/genai');
const env = require('../../config/env');
const logger = require('../../config/logger');
const { isDatabaseConnected } = require('../../config/database');
const memoryStore = require('../fallback/memoryStore');
const AssistantConversation = require('../../models/AssistantConversation');
const analystReportService = require('../analyst/analystReportService');

const MODEL_NAME = 'gemini-4-hydrogen';

const REAL_APP_CAPABILITIES = {
  appName: 'Contestline (formerly DSA Sync)',
  pages: {
    '/': 'Home page showing the next real upcoming coding contest countdown and Google Sign-In.',
    '/dashboard': 'Contests dashboard tracking upcoming, live, and completed Codeforces, LeetCode, CodeChef, and AtCoder contests with platform/status/date/search filters, frequency & difficulty chart, AI Prep Plan modal, and 1-click Add to Calendar.',
    '/analyst': 'AI Performance Analyst for syncing Codeforces/LeetCode/CodeChef handles, CSV/JSON history import, simulated demo mode, 35-topic breakdown across Fundamentals/DS/Algorithms/Advanced, difficulty/trend analysis, trackable 7/14/30-day study plans, verified problem recommendations, and historical report comparison.',
    '/settings': 'Settings page for configuring followed platforms, automatic Google Calendar sync toggle, connecting/reconnecting Google Calendar, and choosing display timezone.',
    '/contests/:id': 'Contest details page with countdown, platform link, AI Prep Plan modal, and Google Calendar event management.',
  },
  importantFacts: [
    'Contest reminders are delivered through Google Calendar (1 hour before contest start when added to your connected Google Calendar). Contestline does not send standalone SMTP emails outside Google Calendar notifications.',
    'Automatic sync adds upcoming contests from your followed platforms to Google Calendar when enabled in Settings and Google Calendar is connected.',
    'Never invent features that are not listed above.',
  ],
};

async function getHistory(userId) {
  if (!isDatabaseConnected()) return memoryStore.getAssistantMessages(userId);
  const doc = await AssistantConversation.findOne({ userId }).lean();
  return doc?.messages || [];
}

async function appendMessages(userId, newMessages) {
  if (!isDatabaseConnected()) return memoryStore.appendAssistantMessages(userId, newMessages);
  const existing = await AssistantConversation.findOne({ userId }).lean();
  const merged = [...(existing?.messages || []), ...newMessages].slice(-40);
  const updated = await AssistantConversation.findOneAndUpdate(
    { userId },
    { $set: { userId, messages: merged } },
    { upsert: true, new: true }
  ).lean();
  return updated.messages;
}

async function clearHistory(userId) {
  if (!isDatabaseConnected()) return memoryStore.clearAssistantMessages(userId);
  await AssistantConversation.findOneAndUpdate(
    { userId },
    { $set: { userId, messages: [] } },
    { upsert: true }
  );
  return [];
}

function buildCompactContext(user, overview, pageContext = {}) {
  const analytics = overview?.analytics || {};
  const overall = analytics.overall || {};
  const practicedTopics = (analytics.topics || [])
    .filter((t) => t.problemsAttempted > 0 || t.aggregateSolvedCount > 0)
    .map((t) => ({
      topic: t.topic,
      category: t.category,
      solved: t.problemsSolved,
      attempted: t.problemsAttempted,
      aggregateSolved: t.aggregateSolvedCount,
      successRate: t.successRate,
      classification: t.classification,
      priority: t.priority,
      trend: t.trend,
    }));

  return {
    appCapabilities: REAL_APP_CAPABILITIES,
    currentPage: pageContext,
    accountPreferences: {
      followedPlatforms: user.followedPlatforms || [],
      autoSyncEnabled: Boolean(user.autoSync),
      googleCalendarConnected: Boolean(user.calendar?.connected),
      savedHandles: overview?.handles || user.handles || {},
    },
    upcomingContests: analytics.upcomingContests || [],
    performanceSummary: {
      hasAnyData: Boolean(analytics.dataAvailability?.hasAnyData),
      isSimulated: Boolean(analytics.isSimulated),
      uniqueSolved: overall.totalProblemsSolved ?? 0,
      uniqueAttempted: overall.totalProblemsAttempted ?? 0,
      overallSuccessRate: overall.overallSuccessRate,
      totalSubmissions: overall.totalSubmissions,
      acceptedSubmissions: overall.acceptedSubmissions,
      overallAcceptanceRate: overall.overallAcceptanceRate,
      totalContests: overall.totalContests ?? 0,
      highestDifficultySolved: overall.highestDifficultySolved,
      mostPracticedTopic: overall.mostPracticedTopic,
      accuracyTrend: overall.recentVsHistorical?.accuracyTrend || 'Insufficient Data',
      comfortableDifficulty: analytics.comfortableDifficulty,
      difficultyTransition: analytics.difficultyTransition,
      platformBreakdown: (analytics.platformBreakdown || []).map((p) => ({
        platform: p.label,
        uniqueSolved: p.uniqueSolved,
        uniqueAttempted: p.uniqueAttempted,
        contestsCount: p.contestsCount,
        currentRating: p.currentRating,
        successRate: p.successRate,
        highestDifficultySolved: p.highestDifficultySolved,
      })),
      strengths: (analytics.strengths || []).map((s) => `${s.topic} (${s.successRate}%, ${s.solvedCount}/${s.attemptedCount})`),
      weaknesses: (analytics.weaknesses || []).map((w) => `${w.topic} (${w.successRate}%, ${w.unsuccessfulAttempts} unsolved)`),
      notPracticedTopics: (analytics.notPracticedTopics || []).slice(0, 10).map((t) => t.topic),
      practicedTopics,
      recommendedProblems: (analytics.recommendedProblems || []).slice(0, 5),
      latestReportSummary: overview?.latestReport?.aiReport?.summary || null,
      activePlan7Days: overview?.latestReport?.aiReport?.studyPlan?.['7Days'] || [],
    },
  };
}

function findMatchingTopic(topics = [], lowerQuery = '') {
  const aliases = [
    ['dp', 'Dynamic Programming'],
    ['dynamic programming', 'Dynamic Programming'],
    ['graph', 'Graphs'],
    ['graphs', 'Graphs'],
    ['binary search', 'Binary Search'],
    ['two pointer', 'Two Pointers'],
    ['sliding window', 'Sliding Window'],
    ['prefix sum', 'Prefix Sum'],
    ['segment tree', 'Segment Tree'],
    ['fenwick', 'Fenwick Tree'],
    ['dsu', 'Disjoint Set Union'],
    ['union find', 'Disjoint Set Union'],
    ['trie', 'Trie'],
    ['bst', 'Binary Search Tree'],
    ['tree', 'Trees'],
    ['array', 'Arrays'],
    ['string matching', 'String Matching (KMP / Z)'],
    ['kmp', 'String Matching (KMP / Z)'],
    ['string', 'Strings'],
    ['greedy', 'Greedy'],
    ['bfs', 'BFS'],
    ['dfs', 'DFS'],
    ['topological', 'Topological Sorting'],
    ['shortest path', 'Shortest Path'],
    ['dijkstra', 'Shortest Path'],
    ['mst', 'Minimum Spanning Tree'],
    ['spanning tree', 'Minimum Spanning Tree'],
    ['recursion', 'Recursion & Backtracking'],
    ['backtrack', 'Recursion & Backtracking'],
    ['bitmask', 'Bitmask DP'],
    ['digit dp', 'Digit DP'],
    ['bit manipulation', 'Bit Manipulation'],
    ['number theory', 'Number Theory'],
    ['combinatorics', 'Combinatorics'],
    ['heap', 'Heap / Priority Queue'],
    ['priority queue', 'Heap / Priority Queue'],
    ['stack', 'Stack'],
    ['queue', 'Queue'],
    ['linked list', 'Linked List'],
    ['hashing', 'Hashing'],
    ['sorting', 'Sorting'],
  ];

  for (const [needle, canonical] of aliases) {
    if (lowerQuery.includes(needle)) {
      const found = topics.find((t) => t.topic === canonical);
      if (found) return found;
    }
  }
  return topics.find((t) => lowerQuery.includes(t.topic.toLowerCase())) || null;
}

function buildOfflineAssistantReply({ message, context }) {
  const q = String(message || '').toLowerCase();
  const perf = context.performanceSummary || {};
  const prefs = context.accountPreferences || {};
  const upcoming = context.upcomingContests || [];
  const pagePath = context.currentPage?.path || '/';

  // 1. Personal topic count query (e.g. "How many DP problems have I solved?")
  const matchedTopic = findMatchingTopic(perf.practicedTopics || [], q);
  if (
    matchedTopic &&
    (q.includes('how many') || q.includes('my ') || q.includes('solved') || q.includes('attempt') || q.includes('rate'))
  ) {
    const aggNote =
      matchedTopic.aggregateSolved > 0 ? ` (+ ${matchedTopic.aggregateSolved} LeetCode tag-summary solves)` : '';
    return {
      answer: `In ${matchedTopic.topic} (${matchedTopic.category}): you have solved ${matchedTopic.solved} out of ${matchedTopic.attempted} attempted verified problems (${matchedTopic.successRate !== null ? `${matchedTopic.successRate}% success rate` : 'rate unavailable'})${aggNote}. Classification: ${matchedTopic.classification} · Priority: ${matchedTopic.priority}.`,
      modelUsed: 'offline-deterministic-assistant',
      isFallback: true,
    };
  }

  // 2. Onboarding / App support queries
  if (q.includes('email') || q.includes('notification')) {
    return {
      answer:
        'Contestline does not send standalone SMTP emails. Instead, reminders work through Google Calendar: click "Add to Calendar" on any contest (or connect Google Calendar in Settings for automatic sync) to get a 60-minute-before reminder directly from Google Calendar.',
      modelUsed: 'offline-deterministic-assistant',
      isFallback: true,
    };
  }
  if (q.includes('calendar') || q.includes('reminder') || q.includes('auto sync') || q.includes('schedule')) {
    const calState = prefs.googleCalendarConnected ? 'connected for auto-sync' : 'not connected yet';
    return {
      answer: `Your Google Calendar is ${calState}. To set up reminders:\n1. On the Contests page, click "Add to Calendar" on any contest to add it directly to Google Calendar.\n2. Or open Settings and click "Connect Google Calendar" to enable automatic syncing with 1-hour reminders for supported accounts.`,
      modelUsed: 'offline-deterministic-assistant',
      isFallback: true,
    };
  }
  if (q.includes('connect') || q.includes('profile') || q.includes('handle') || q.includes('coding profile') || q.includes('import')) {
    return {
      answer:
        'To connect your coding profiles:\n1. Go to AI Performance Analyst from the top navigation bar.\n2. Enter your Codeforces, LeetCode, or CodeChef usernames and click "Sync Platform History".\n3. You can also upload CSV/JSON logs via "Manual CSV / JSON import" or click "Load Simulated Offline Data" to explore charts right away.',
      modelUsed: 'offline-deterministic-assistant',
      isFallback: true,
    };
  }
  if (q.includes('how does') || q.includes('get started') || q.includes('what can') || q.includes('use ')) {
    return {
      answer:
        `Contestline (DSA Sync) brings together two workflows:\n1. Contest Tracker & Calendar Sync (Contests + Settings): tracks upcoming Codeforces, LeetCode, CodeChef, and AtCoder contests in your timezone, provides an AI Prep Plan modal per contest, and adds 1-hour reminder events to Google Calendar.\n2. AI Performance Analyst: analyzes your unique solved problems, topic accuracy across 35 DSA topics, difficulty progression, and generates personalized 7/14/30-day study plans.${pagePath === '/analyst' ? '\n\nSince you are on the Analyst page right now, try clicking any topic in the table or hitting "Generate AI Report"!' : ''}`,
      modelUsed: 'offline-deterministic-assistant',
      isFallback: true,
    };
  }
  if (q.includes('setting') || q.includes('timezone') || q.includes('update my profile')) {
    return {
      answer: `In Settings you can:\n• Choose followed platforms (currently: ${prefs.followedPlatforms?.join(', ') || 'all'})\n• Toggle automatic Google Calendar synchronization (${prefs.autoSyncEnabled ? 'ON' : 'OFF'})\n• Connect/disconnect Google Calendar\n• Pick your display timezone\nTo update your Codeforces/LeetCode/CodeChef handles, open the AI Performance Analyst page.`,
      modelUsed: 'offline-deterministic-assistant',
      isFallback: true,
    };
  }
  if (q.includes('upcoming') || q.includes('track') || q.includes('next contest')) {
    if (q.includes('revise') || q.includes('study before') || q.includes('prepare for')) {
      const topW = perf.weaknesses?.[0];
      const nextC = upcoming[0];
      return {
        answer: perf.hasAnyData
          ? `Before ${nextC ? `${nextC.title} (${nextC.platform})` : 'your next contest'}, focus on ${topW || 'Dynamic Programming'} and review edge cases cleanly.${perf.latestReportSummary ? ` Report insight: ${perf.latestReportSummary}` : ''}`
          : 'Sync your handles or load simulated stats on AI Performance Analyst so I can tell you exactly which topics to revise before your next contest.',
        modelUsed: 'offline-deterministic-assistant',
        isFallback: true,
      };
    }
    const list = upcoming.slice(0, 3).map((c) => `• ${c.title} (${c.platform})`).join('\n');
    return {
      answer: upcoming.length
        ? `Your next upcoming contests across followed platforms:\n${list}\n\nOpen the Contests dashboard to filter by platform, generate an AI Prep Plan, or add them to Google Calendar.`
        : 'Open the Contests page to filter upcoming Codeforces, LeetCode, CodeChef, and AtCoder rounds in your chosen timezone.',
      modelUsed: 'offline-deterministic-assistant',
      isFallback: true,
    };
  }

  // 3. Personalized problem & study plan recommendations (check before general weak/strong keyword checks)
  if (q.includes('recommend') || q.includes('five problem') || q.includes('practice today') || q.includes('prioritize')) {
    const recs = perf.recommendedProblems || [];
    if (recs.length) {
      const list = recs
        .slice(0, 5)
        .map((p, i) => `${i + 1}. ${p.name} (${p.platform} · ${p.difficulty}) — ${p.reason}\n   ${p.url}`)
        .join('\n');
      return {
        answer: `Here are verified practice problems targeting your current gaps:\n${list}`,
        modelUsed: 'offline-deterministic-assistant',
        isFallback: true,
      };
    }
  }
  if (q.includes('study plan') || q.includes('roadmap')) {
    const steps = perf.activePlan7Days || [];
    if (steps.length) {
      return {
        answer: `Your active 7-day sprint:\n${steps.map((s) => `• ${s.dayRange}: ${s.focusTopic} (${s.targetProblemsCount} problems, ${s.recommendedDifficulty}) — ${s.objectives?.[0] || s.drillType}`).join('\n')}\n\nYou can mark tasks complete on the AI Performance Analyst page.`,
        modelUsed: 'offline-deterministic-assistant',
        isFallback: true,
      };
    }
    return {
      answer:
        'Open the AI Performance Analyst page and click "Generate AI Report" to build a personalized 7-day, 14-day, and 30-day preparation plan with trackable tasks.',
      modelUsed: 'offline-deterministic-assistant',
      isFallback: true,
    };
  }

  // 4. Personal performance queries
  if (q.includes('how many problem') || q.includes('solved so far') || q.includes('attempted') || q.includes('my stats')) {
    if (!perf.hasAnyData) {
      return {
        answer:
          'You have 0 synced problems yet. Visit AI Performance Analyst to enter your Codeforces/LeetCode/CodeChef handles, import CSV/JSON history, or click "Load Simulated Offline Data".',
        modelUsed: 'offline-deterministic-assistant',
        isFallback: true,
      };
    }
    const pSummary = (perf.platformBreakdown || [])
      .filter((p) => p.uniqueAttempted > 0 || p.uniqueSolved > 0 || p.contestsCount > 0)
      .map((p) => `${p.platform}: ${p.uniqueSolved} solved / ${p.contestsCount} contests${p.currentRating ? ` (rating ${p.currentRating})` : ''}`)
      .join('; ');
    return {
      answer: `You have solved ${perf.uniqueSolved} unique problems out of ${perf.uniqueAttempted} verified attempts (${perf.overallSuccessRate ?? 'N/A'}% solve rate) across ${perf.totalContests} contests.${pSummary ? `\nPlatform breakdown: ${pSummary}.` : ''}${perf.mostPracticedTopic ? `\nMost practiced topic: ${perf.mostPracticedTopic.topic}.` : ''}`,
      modelUsed: 'offline-deterministic-assistant',
      isFallback: true,
    };
  }
  if (q.includes('weak')) {
    if (!perf.hasAnyData) {
      return { answer: 'Sync handles or load demo data in AI Performance Analyst first so we can identify your weakest topics.', modelUsed: 'offline-deterministic-assistant', isFallback: true };
    }
    return {
      answer: perf.weaknesses?.length
        ? `Your weakest topics right now:\n${perf.weaknesses.map((w, i) => `${i + 1}. ${w}`).join('\n')}\n\nNote: ${perf.notPracticedTopics?.length || 0} unpracticed topics are tracked separately under "Not Practiced Yet" so they don't skew your weakness list.`
        : 'No topics currently fall below the Weak threshold based on verified attempts.',
      modelUsed: 'offline-deterministic-assistant',
      isFallback: true,
    };
  }
  if (q.includes('strong')) {
    if (!perf.hasAnyData) {
      return { answer: 'Sync handles or load demo data in AI Performance Analyst first so we can identify your strongest topics.', modelUsed: 'offline-deterministic-assistant', isFallback: true };
    }
    return {
      answer: perf.strengths?.length
        ? `Your strongest DSA topics:\n${perf.strengths.map((s, i) => `${i + 1}. ${s}`).join('\n')}\nComfortable difficulty: ${perf.comfortableDifficulty || 'Evaluating'}.`
        : 'Solve 3+ problems in a topic with >=68% accuracy to qualify as a Strong topic.',
      modelUsed: 'offline-deterministic-assistant',
      isFallback: true,
    };
  }
  if (q.includes('improv') || q.includes('trend') || q.includes('progress')) {
    return {
      answer: perf.hasAnyData
        ? `Your recent vs historical accuracy trend is: ${perf.accuracyTrend}. Overall success rate: ${perf.overallSuccessRate ?? 'N/A'}% across ${perf.totalContests} contests.${perf.difficultyTransition ? ` Bottleneck detected at: ${perf.difficultyTransition}.` : ''}`
        : 'Sync contest and timestamped problem history in AI Performance Analyst to track improvement trends over 7d, 30d, 90d, and 6m.',
      modelUsed: 'offline-deterministic-assistant',
      isFallback: true,
    };
  }

  // 5. General CP advice grounded in real analytics when present
  if (q.includes('dynamic programming') || q.includes('dp')) {
    return {
      answer: `Dynamic Programming solves problems by caching overlapping subproblems using a clear state definition and transition recurrence. Start with 1D states (climbing stairs, house robber), then grid/2D DP and knapsack.\n${perf.hasAnyData ? `\nTip: Check your exact DP solve rate and recommended DP problems on the AI Performance Analyst page.` : ''}`,
      modelUsed: 'offline-deterministic-assistant',
      isFallback: true,
    };
  }
  if (q.includes('speed') || q.includes('codeforces') || q.includes('interview')) {
    return {
      answer: `To build speed for contests and interviews:\n1. Identify constraints first to lock in O(N) or O(N log N) complexity before writing code.\n2. Always dry-run 2–3 edge cases before submitting to avoid 3+ attempt WA/TLE penalties.\n3. After every contest, upsolve the first problem you could not finish.${perf.weaknesses?.length ? `\n\nRight now your highest-impact weakness to fix is ${perf.weaknesses[0]}.` : ''}`,
      modelUsed: 'offline-deterministic-assistant',
      isFallback: true,
    };
  }

  // Default contextual response
  return {
    answer: perf.hasAnyData
      ? `I'm looking at your Contestline profile (${perf.uniqueSolved}/${perf.uniqueAttempted} problems solved, ${perf.overallSuccessRate ?? 'N/A'}% accuracy, ${perf.totalContests} contests).\n• Top strength: ${perf.strengths?.[0] || 'Keep logging problems to unlock'}\n• Immediate focus: ${perf.weaknesses?.[0] || 'None flagged'}\n\nAsk me for a 5-problem set, how to use Google Calendar reminders, or details about any topic!`
      : `Welcome to Contestline (DSA Sync)! I can help you track upcoming Codeforces/LeetCode/CodeChef/AtCoder contests, generate AI Prep Plans, enable 1-hour Google Calendar reminders in Settings, or analyze your DSA performance on the AI Performance Analyst page. Ask me anything!`,
    modelUsed: 'offline-deterministic-assistant',
    isFallback: true,
  };
}

async function chatWithAssistant({ user, message, pageContext }) {
  const [overview, history] = await Promise.all([
    analystReportService.getOverview(user._id, user),
    getHistory(user._id),
  ]);

  const context = buildCompactContext(user, overview, pageContext);
  const apiKey = (process.env.GEMINI_API_KEY || env.GEMINI_API_KEY || '').trim();

  let result;
  if (!apiKey) {
    result = buildOfflineAssistantReply({ message, context });
  } else {
    const systemInstruction = [
      'You are the Contestline AI Assistant (DSA Sync guide, onboarding helper, CP coach, and analytics interpreter).',
      'Explain ONLY features listed in <app_context_json>. Never invent features such as custom SMTP email reminders when only Google Calendar notifications exist.',
      'Ground every personal statistic strictly in <app_context_json>. Never disclose raw credentials, tokens, emails, or internal IDs.',
      'When recommending practice problems, ONLY share verified URLs listed inside recommendedProblems or direct the user to the AI Performance Analyst tab.',
      'Keep answers crisp, helpful, and step-by-step when guiding users.',
    ].join(' ');

    const recentTurns = (history || [])
      .slice(-8)
      .map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${String(m.content || '').slice(0, 500)}`)
      .join('\n');

    const prompt = [
      `<app_context_json>\n${JSON.stringify(context)}\n</app_context_json>`,
      recentTurns ? `Recent conversation:\n${recentTurns}` : '',
      `User question: ${String(message).slice(0, 1500)}`,
    ]
      .filter(Boolean)
      .join('\n\n');

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });
      const interaction = await ai.interactions.create({
        model: MODEL_NAME,
        system_instruction: systemInstruction,
        input: prompt,
        store: false,
      });
      const answer = String(interaction?.output_text || '').trim();
      if (!answer) throw new Error('Empty assistant response.');
      result = { answer, modelUsed: MODEL_NAME, isFallback: false };
    } catch (err) {
      logger.warn('Gemini floating assistant call failed; using offline fallback', { message: err.message });
      result = buildOfflineAssistantReply({ message, context });
    }
  }

  const now = new Date();
  const messages = await appendMessages(user._id, [
    { role: 'user', content: message, pagePath: pageContext?.path || '/', createdAt: now },
    {
      role: 'assistant',
      content: result.answer,
      pagePath: pageContext?.path || '/',
      modelUsed: result.modelUsed,
      isFallback: Boolean(result.isFallback),
      createdAt: new Date(now.getTime() + 1),
    },
  ]);

  return {
    reply: result.answer,
    modelUsed: result.modelUsed,
    isFallback: Boolean(result.isFallback),
    messages,
  };
}

module.exports = {
  getHistory,
  clearHistory,
  chatWithAssistant,
  buildCompactContext,
  buildOfflineAssistantReply,
};
