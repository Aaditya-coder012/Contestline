const { GoogleGenAI } = require('@google/genai');
const env = require('../../config/env');
const logger = require('../../config/logger');
const { AppError, notFound } = require('../../utils/errors');
const { getPlatform } = require('../../constants/platforms');
const contestService = require('./contestService');
const analystReportService = require('../analyst/analystReportService');

const MODEL_NAME = 'gemini-4-hydrogen';

const PREP_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    overview: { type: 'string', description: 'Concise 2-sentence overview of how to prepare for this specific contest.' },
    difficultyAssessment: { type: 'string', description: 'Brief analysis of the contest difficulty tier and pacing expectations.' },
    recommendedTopics: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          topic: { type: 'string' },
          priority: { type: 'string', enum: ['High', 'Core', 'Medium'] },
          whyItMatters: { type: 'string' },
          keyPatterns: { type: 'array', items: { type: 'string' } },
        },
        required: ['topic', 'priority', 'whyItMatters', 'keyPatterns'],
      },
    },
    timePlan: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          phase: { type: 'string' },
          duration: { type: 'string' },
          action: { type: 'string' },
        },
        required: ['phase', 'duration', 'action'],
      },
    },
    contestStrategy: {
      type: 'array',
      items: { type: 'string' },
    },
  },
  required: ['overview', 'difficultyAssessment', 'recommendedTopics', 'timePlan', 'contestStrategy'],
};

function buildPrepContext({ contest, focusTags = [], experienceLevel = 'intermediate', timeAvailable = '2h', weakTopics = [] }) {
  const platform = getPlatform(contest.platform);
  const difficultyTier = contestService.inferContestDifficulty(contest.title);
  const durationMinutes = Math.max(1, Math.round((contest.duration || 7200) / 60));

  return {
    contest: {
      title: contest.title,
      platform: platform?.name || contest.platform,
      difficultyTier,
      durationMinutes,
      startTime: contest.startTime instanceof Date ? contest.startTime.toISOString() : contest.startTime,
    },
    learner: {
      experienceLevel,
      timeAvailable,
      requestedTags: focusTags.slice(0, 8),
      weakTopicsFromHistory: weakTopics.slice(0, 5),
    },
  };
}

function mapGeminiError(err) {
  const status = Number(err?.status || err?.statusCode || 0);
  const raw = String(err?.message || '');
  if (status === 403 || /PERMISSION_DENIED/i.test(raw)) {
    return new AppError(403, 'AI_PERMISSION_DENIED', 'The Gemini API key was rejected. Please verify it in Settings > Secrets.');
  }
  if (status === 400 || /API_KEY_INVALID/i.test(raw)) {
    return new AppError(400, 'AI_KEY_INVALID', 'The Gemini API key appears invalid. Please check it in Settings > Secrets.');
  }
  if (status === 429 || /RESOURCE_EXHAUSTED/i.test(raw)) {
    return new AppError(429, 'AI_RATE_LIMITED', 'Gemini API quota was reached. Please wait a moment and try again.');
  }
  return new AppError(502, 'AI_UPSTREAM_ERROR', 'Could not generate a study plan right now. Please try again shortly.');
}

const TOPIC_PATTERNS = {
  'dynamic programming': {
    why: 'Frequently separates mid-tier and high-tier solves when greedy approaches break down.',
    patterns: ['1D/2D state transition', 'Prefix-optimized DP', 'Memoization vs tabulation'],
  },
  graphs: {
    why: 'Common in mid-to-late contest problems involving connectivity, shortest paths, or DAG ordering.',
    patterns: ['BFS/DFS traversal', 'Dijkstra priority queue', 'DSU / Topological sort'],
  },
  greedy: {
    why: 'Appears heavily in opening and middle problems where sorting or invariants unlock fast O(n log n) solutions.',
    patterns: ['Sort + exchange argument', 'Two-pointer pairing', 'Min/max heap selection'],
  },
  'binary search': {
    why: 'Reliable technique for turning optimization problems into simple monotonic feasibility checks.',
    patterns: ['Binary search on answer', 'Lower/upper bound checks', 'Off-by-one invariants'],
  },
  'segment trees': {
    why: 'Enables fast range queries and point/range updates under tight contest time limits.',
    patterns: ['Point update / range query', 'Lazy propagation', 'Coordinate compression'],
  },
  'number theory': {
    why: 'Shows up often in Codeforces and CodeChef math problems with modular arithmetic constraints.',
    patterns: ['GCD/LCM & sieve', 'Fast modular exponentiation', 'Prime factorization'],
  },
  strings: {
    why: 'Tests careful indexing, frequency counting, and avoiding O(n^2) concatenation traps.',
    patterns: ['Sliding window frequencies', 'Prefix hashes / KMP', 'Two-pointer palindrome checks'],
  },
  bitmasks: {
    why: 'Ideal for small-N subset enumeration and XOR/parity invariant tricks.',
    patterns: ['XOR prefix properties', 'Bitmask subset iteration', 'Popcount parity checks'],
  },
  combinatorics: {
    why: 'Frequent in counting problems requiring exact modular arithmetic without overflow.',
    patterns: ['nCr with precomputed factorials', 'Inclusion-exclusion', 'Contribution technique'],
  },
  implementation: {
    why: 'Clean simulation and edge-case discipline secure fast early points with zero WA penalties.',
    patterns: ['Boundary & empty-input checks', 'Integer overflow guards', 'Helper decomposition'],
  },
  'two pointers': {
    why: 'Eliminates nested loops on sorted or monotonic array/string problems.',
    patterns: ['Fast/slow window', 'Opposite-end sweep', 'Shrink-while-invalid loop'],
  },
  trie: {
    why: 'Speeds up prefix matching and maximum-XOR bit queries in tight time constraints.',
    patterns: ['Prefix frequency count', 'Binary XOR trie', 'Memory-safe node arrays'],
  },
};

const TIME_SCHEDULES = {
  '1h': [
    { phase: 'Quick warmup', duration: '15m', action: 'Solve 1 easy implementation or greedy problem to get hands warm.' },
    { phase: 'Targeted drills', duration: '30m', action: 'Review core templates and dry-run 1–2 medium problems from your priority topics.' },
    { phase: 'Checklist & rest', duration: '15m', action: 'Verify I/O template, edge-case checklist, and take a 5-minute break before start.' },
  ],
  '2h': [
    { phase: 'Warmup & speed', duration: '25m', action: 'Complete 2 quick problems matching early-round platform style without hints.' },
    { phase: 'Priority topic block', duration: '55m', action: 'Work through 2–3 focused problems covering your highest-priority and weak tags.' },
    { phase: 'Edge-case review', duration: '25m', action: 'Analyze failed submissions, write complexity bounds, and review key patterns.' },
    { phase: 'Pre-contest reset', duration: '15m', action: 'Set up your coding environment, test fast I/O, and step away briefly.' },
  ],
  '3h': [
    { phase: 'Warmup round', duration: '30m', action: 'Knock out 2 opening-tier problems targeting first-attempt AC.' },
    { phase: 'Deep topic block', duration: '75m', action: 'Drill 3–4 medium problems across your selected tags and weak areas.' },
    { phase: 'Mini-virtual set', duration: '50m', action: 'Simulate contest pacing with 2 mixed problems under a strict timer.' },
    { phase: 'Upsolve & reset', duration: '25m', action: 'Write down 1 takeaway per mistake, verify template snippets, and rest.' },
  ],
  'full-day': [
    { phase: 'Morning warmup', duration: '45m', action: 'Solve 2–3 comfortable problems to build rhythm and review platform constraints.' },
    { phase: 'Concept rebuild', duration: '2h', action: 'Study core invariants and solve progressive problems on your weakest 2 topics.' },
    { phase: 'Timed simulation', duration: '2h', action: 'Run a full-length virtual contest matching this round’s duration and difficulty.' },
    { phase: 'Post-round upsolve', duration: '1h', action: 'Upsolve the first unsolved problem and summarize key patterns in notes.' },
  ],
};

function buildDeterministicPrepPlan(context) {
  const { contest, learner } = context;
  const rawTopics = [
    ...(learner.weakTopicsFromHistory || []),
    ...(learner.requestedTags || []),
  ];
  const deduped = [];
  const seen = new Set();
  for (const t of rawTopics) {
    const clean = String(t || '').trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    deduped.push(clean);
  }
  const fallbackDefaults =
    contest.difficultyTier === 'Beginner'
      ? ['Implementation', 'Greedy', 'Binary Search', 'Strings']
      : contest.difficultyTier === 'Advanced'
        ? ['Dynamic Programming', 'Graphs', 'Segment Trees', 'Combinatorics']
        : ['Greedy', 'Dynamic Programming', 'Binary Search', 'Graphs'];
  for (const d of fallbackDefaults) {
    if (deduped.length >= 4) break;
    if (!seen.has(d.toLowerCase())) {
      seen.add(d.toLowerCase());
      deduped.push(d);
    }
  }

  const weakSet = new Set((learner.weakTopicsFromHistory || []).map((t) => String(t).toLowerCase()));
  const recommendedTopics = deduped.slice(0, 5).map((topic, idx) => {
    const key = topic.toLowerCase();
    const meta = TOPIC_PATTERNS[key] || {
      why: `Targeted drill based on your selected focus tags and ${contest.platform} ${contest.difficultyTier.toLowerCase()} round style.`,
      patterns: ['Core invariant proof', 'Constraint & complexity check', 'Boundary-case dry run'],
    };
    const priority = weakSet.has(key) || idx === 0 ? 'High' : idx <= 2 ? 'Core' : 'Medium';
    return {
      topic,
      priority,
      whyItMatters: weakSet.has(key)
        ? `Flagged as a weak area in your Analyst history. ${meta.why}`
        : meta.why,
      keyPatterns: meta.patterns,
    };
  });

  const levelNote =
    learner.experienceLevel === 'beginner'
      ? 'Lock in clean, bug-free solutions on the opening problems before stretching into harder tags.'
      : learner.experienceLevel === 'advanced'
        ? 'Push for fast first-attempt solves early to preserve maximum time for upper-tier transitions.'
        : 'Secure reliable points on early/middle problems on your first submission, then commit thoughtfully to one stretch problem.';

  const timePlan = TIME_SCHEDULES[learner.timeAvailable] || TIME_SCHEDULES['2h'];

  return {
    overview: `Focus your ${learner.timeAvailable} prep for ${contest.title} (${contest.platform}) on ${recommendedTopics.slice(0, 2).map((t) => t.topic).join(' and ')}. ${levelNote}`,
    difficultyAssessment: `${contest.difficultyTier} tier pacing across ${contest.durationMinutes} minutes on ${contest.platform}. Keep complexity checks explicit before coding to avoid WA/TLE penalties.`,
    recommendedTopics,
    timePlan,
    contestStrategy: [
      'Skim the first two problems immediately and start with the one with the clearest invariant.',
      'Check constraints for 64-bit integer overflow, n = 0/1 edge cases, and off-by-one bounds before submitting.',
      `Spend at most ${contest.durationMinutes <= 90 ? 15 : 25} minutes stuck on a single approach before switching or re-reading the statement.`,
      'Save 5 minutes after solving an easy problem to test tricky samples locally so you avoid unnecessary penalty attempts.',
    ],
  };
}

async function generatePrepPlan({ contestId, user, focusTags = [], experienceLevel = 'intermediate', timeAvailable = '2h' }) {
  const contest = await contestService.findContestRawById(contestId);
  if (!contest) throw notFound('Contest not found');

  let weakTopics = [];
  if (user?._id) {
    try {
      const overview = await analystReportService.getOverview(user._id, user);
      const candidates =
        overview?.analytics?.weaknesses ||
        overview?.strengthsWeaknesses?.weaknesses ||
        overview?.weakTopics ||
        [];
      weakTopics = candidates
        .map((t) => (typeof t === 'string' ? t : t?.topic || t?.name))
        .filter(Boolean)
        .slice(0, 5);
    } catch {
      weakTopics = [];
    }
  }

  const context = buildPrepContext({ contest, focusTags, experienceLevel, timeAvailable, weakTopics });
  const apiKey = (process.env.GEMINI_API_KEY || env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    return {
      contest: context.contest,
      modelUsed: 'contestline-local-planner',
      isFallback: true,
      plan: buildDeterministicPrepPlan(context),
    };
  }

  const systemInstruction = [
    'You are an experienced competitive programming coach preparing a contestant for an upcoming rated coding contest.',
    'Suggest realistic, high-ROI study topics tailored specifically to the contest platform, title, estimated difficulty tier, requested focus tags, experience level, and available prep time.',
    'Return 4 to 6 recommendedTopics, 3 to 4 concise timePlan phases whose durations fit inside timeAvailable, and 3 to 5 practical contestStrategy bullets.',
    'Do not invent contest problem statements or claim knowledge of leaked problems.',
    'Keep each field crisp, specific, and immediately actionable.',
  ].join(' ');

  const prompt = `Generate a structured contest preparation plan for the following JSON context:\n${JSON.stringify(context)}`;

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
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: PREP_RESPONSE_SCHEMA,
      },
    });
    const rawText = String(interaction?.output_text || '').trim();
    if (!rawText) throw new Error('Empty response from Gemini.');
    const plan = JSON.parse(rawText);
    return {
      contest: context.contest,
      modelUsed: MODEL_NAME,
      isFallback: false,
      plan,
    };
  } catch (err) {
    if (err instanceof AppError) throw err;
    logger.warn('Gemini contest prep generation failed', { message: err?.message, status: err?.status });
    throw mapGeminiError(err);
  }
}

module.exports = { generatePrepPlan, buildPrepContext, buildDeterministicPrepPlan, mapGeminiError };
