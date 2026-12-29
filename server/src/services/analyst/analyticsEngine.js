const { TOPIC_DEFINITIONS, mapTagsToCanonicalTopics } = require('./topicTaxonomy');
const { recommendProblems } = require('./recommendedCatalog');

const RANGE_DAYS = {
  '7d': 7,
  '30d': 30,
  '90d': 90,
  '6m': 180,
  all: null,
};

function roundPct(num, den) {
  if (!den || den <= 0) return null;
  return Math.round((num / den) * 100);
}

function getValidTimestampMs(value) {
  if (!value) return null;
  const ms = new Date(value).getTime();
  return Number.isNaN(ms) ? null : ms;
}

function parsePositiveNumber(value) {
  if (value === null || value === undefined || value === '') return null;
  const num = Number(value);
  return Number.isFinite(num) && num > 0 ? num : null;
}

function getDifficultyRange(dist) {
  const tiers = ['Easy', 'Medium', 'Hard'].filter((t) => (dist[t] || 0) > 0);
  if (!tiers.length) return 'Mixed / Unrated';
  if (tiers.length === 1) return tiers[0];
  return `${tiers[0]} to ${tiers[tiers.length - 1]}`;
}

function classifyTopic({ attempted, successRate, aggregateSolvedCount = 0 }) {
  if (attempted === 0 && aggregateSolvedCount === 0) return 'Not Practiced';
  if (attempted < 3) return 'Insufficient Data';
  if (successRate >= 80 && attempted >= 5) return 'Excellent';
  if (successRate >= 85 && attempted >= 3) return 'Excellent';
  if (successRate >= 68) return 'Strong';
  if (successRate >= 50) return 'Average';
  if (successRate >= 35) return 'Needs Improvement';
  return 'Weak';
}

function assignTopicPriority({ classification, attempted, recentTrend }) {
  if (classification === 'Not Practiced') return 'Explore';
  if (classification === 'Weak' || classification === 'Needs Improvement') return 'High Priority';
  if (classification === 'Average' || (classification === 'Insufficient Data' && attempted > 0)) return 'Medium Priority';
  if (classification === 'Strong' && recentTrend === 'Declining') return 'Medium Priority';
  return 'Maintenance';
}

function getConfidence(attempted, aggregateSolvedCount) {
  if (attempted >= 10) return 'High';
  if (attempted >= 5) return 'Medium';
  if (attempted >= 1) return 'Low';
  if (aggregateSolvedCount > 0) return 'Solved-only';
  return 'None';
}

function computeConsistency(contests) {
  const changes = contests.map((c) => c.ratingChange).filter((v) => typeof v === 'number' && !Number.isNaN(v));
  if (changes.length < 3) {
    return { label: 'Insufficient Data', stdDev: null, positiveRate: null };
  }
  const mean = changes.reduce((a, b) => a + b, 0) / changes.length;
  const variance = changes.reduce((a, b) => a + (b - mean) ** 2, 0) / changes.length;
  const stdDev = Math.round(Math.sqrt(variance));
  const positiveCount = changes.filter((c) => c >= 0).length;
  const positiveRate = Math.round((positiveCount / changes.length) * 100);

  let label = 'Consistent';
  if (stdDev > 85) label = 'High Variance';
  else if (stdDev > 45) label = 'Moderately Volatile';

  return { label, stdDev, positiveRate };
}

function getIsoWeekKey(d) {
  const jan1 = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNum = Math.ceil(((d - jan1) / 86400000 + jan1.getUTCDay() + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNum).padStart(2, '0')}`;
}

function getWeekStartKey(d) {
  const day = d.getUTCDay();
  const diff = (day === 0 ? -6 : 1) - day;
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + diff)).toISOString().slice(0, 10);
}

function computePracticeConsistency(problems, now, activityCalendar = [], contests = []) {
  const daySet = new Set();
  const weekSet = new Set();
  const cutoff30 = now.getTime() - 30 * 86400 * 1000;
  const day30Set = new Set();

  const recordDate = (rawDate) => {
    const ms = getValidTimestampMs(rawDate);
    if (ms === null) return;
    const d = new Date(ms);
    const dayKey = d.toISOString().slice(0, 10);
    daySet.add(dayKey);
    weekSet.add(getIsoWeekKey(d));
    if (ms >= cutoff30) day30Set.add(dayKey);
  };

  for (const p of problems) recordDate(p.timestamp);
  for (const item of activityCalendar) {
    if (item?.date && (Number(item.count) || 0) > 0) recordDate(`${item.date}T00:00:00.000Z`);
  }
  for (const c of contests) recordDate(c.date);

  return {
    totalActiveDays: daySet.size,
    totalActiveWeeks: weekSet.size,
    activeDaysLast30d: day30Set.size,
  };
}

function highestDifficultyForProblems(list, platform) {
  const solved = list.filter((p) => p.solved);
  if (!solved.length) return null;

  if (platform === 'codeforces') {
    const numeric = solved.map((p) => Number(p.rawDifficulty)).filter((n) => !Number.isNaN(n) && n > 0);
    if (numeric.length) return String(Math.max(...numeric));
  }
  const rank = { Hard: 3, Medium: 2, Easy: 1, Unknown: 0 };
  let best = null;
  let bestScore = 0;
  for (const p of solved) {
    const s = rank[p.difficultyTier] || 0;
    if (s > bestScore) {
      bestScore = s;
      best = p.difficultyTier;
    }
  }
  return best;
}

function buildTrendForRange({ rangeKey, problems, contests, topics, activityCalendar = [], now }) {
  const days = RANGE_DAYS[rangeKey];
  const cutoffMs = days ? now.getTime() - days * 86400 * 1000 : null;

  const filteredProblems = cutoffMs
    ? problems.filter((p) => {
        const ts = getValidTimestampMs(p.timestamp);
        return ts !== null && ts >= cutoffMs;
      })
    : problems;
  const filteredContests = cutoffMs
    ? contests.filter((c) => {
        const ts = getValidTimestampMs(c.date);
        return ts !== null && ts >= cutoffMs;
      })
    : contests;
  const filteredCalendar = cutoffMs
    ? activityCalendar.filter((item) => {
        const ts = getValidTimestampMs(item?.date ? `${item.date}T00:00:00.000Z` : null);
        return ts !== null && ts >= cutoffMs && (Number(item.count) || 0) > 0;
      })
    : activityCalendar.filter((item) => item?.date && (Number(item.count) || 0) > 0);

  const verified = filteredProblems.filter((p) => p.source !== 'leetcode-recent-ac');
  const attempted = verified.length;
  const solved = filteredProblems.filter((p) => p.solved).length;
  const acceptanceRate = roundPct(verified.filter((p) => p.solved).length, verified.length);

  // Weekly, daily & monthly verified activity buckets
  const monthBuckets = new Map();
  const weekBuckets = new Map();
  const dayBuckets = new Map();

  for (const p of verified) {
    const ms = getValidTimestampMs(p.timestamp);
    if (ms === null) continue;
    const d = new Date(ms);
    const mKey = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
    if (!monthBuckets.has(mKey)) monthBuckets.set(mKey, { period: mKey, attempted: 0, solved: 0 });
    const mb = monthBuckets.get(mKey);
    mb.attempted += 1;
    if (p.solved) mb.solved += 1;

    const wKey = getWeekStartKey(d);
    if (!weekBuckets.has(wKey)) weekBuckets.set(wKey, { period: wKey, attempted: 0, solved: 0 });
    const wb = weekBuckets.get(wKey);
    wb.attempted += 1;
    if (p.solved) wb.solved += 1;

    const dKey = d.toISOString().slice(0, 10);
    if (!dayBuckets.has(dKey)) dayBuckets.set(dKey, { period: dKey, attempted: 0, solved: 0 });
    const db = dayBuckets.get(dKey);
    db.attempted += 1;
    if (p.solved) db.solved += 1;
  }

  const monthlyActivity = [...monthBuckets.values()]
    .sort((a, b) => a.period.localeCompare(b.period))
    .slice(-12)
    .map((b) => ({ ...b, successRate: roundPct(b.solved, b.attempted) }));

  const weeklyActivity = [...weekBuckets.values()]
    .sort((a, b) => a.period.localeCompare(b.period))
    .slice(-12)
    .map((b) => ({ ...b, successRate: roundPct(b.solved, b.attempted) }));

  const dailyActivity = [...dayBuckets.values()]
    .sort((a, b) => a.period.localeCompare(b.period))
    .slice(-12)
    .map((b) => ({ ...b, successRate: roundPct(b.solved, b.attempted) }));

  // Honest fallback activity series for platforms without per-problem error verdicts (LeetCode / CodeChef)
  let activityMode = 'none';
  let activityBuckets = [];
  let activitySummary = null;

  const preferredVerified =
    rangeKey === '7d' && dailyActivity.length > 1
      ? dailyActivity
      : ['7d', '30d'].includes(rangeKey) && weeklyActivity.length > 1
        ? weeklyActivity
        : monthlyActivity;

  if (preferredVerified.length > 0) {
    activityMode = 'verified';
    activityBuckets = preferredVerified;
  } else if (filteredCalendar.length > 0) {
    const calMap = new Map();
    let totalSubs = 0;
    for (const item of filteredCalendar) {
      const count = Number(item.count) || 0;
      totalSubs += count;
      const d = new Date(`${item.date}T00:00:00.000Z`);
      const key =
        rangeKey === '7d'
          ? item.date
          : rangeKey === '30d'
            ? getWeekStartKey(d)
            : item.date.slice(0, 7);
      calMap.set(key, (calMap.get(key) || 0) + count);
    }
    activityMode = 'submissions';
    activityBuckets = [...calMap.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .slice(-12)
      .map(([period, count]) => ({ period, count, attempted: 0, solved: 0, successRate: null }));
    activitySummary = { totalSubmissions: totalSubs, activeDays: filteredCalendar.length };
  } else {
    const contestsWithProblemStats = filteredContests.filter((c) => typeof c.problemsAttempted === 'number' && c.problemsAttempted > 0);
    const acProblems = filteredProblems.filter((p) => p.source === 'leetcode-recent-ac' && getValidTimestampMs(p.timestamp) !== null);

    if (contestsWithProblemStats.length > 0) {
      const cMap = new Map();
      let cSolved = 0;
      let cAttempted = 0;
      for (const c of contestsWithProblemStats) {
        const d = new Date(getValidTimestampMs(c.date));
        const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
        if (!cMap.has(key)) cMap.set(key, { period: key, solved: 0, attempted: 0 });
        const b = cMap.get(key);
        const s = Number(c.problemsSolved) || 0;
        const a = Number(c.problemsAttempted) || 0;
        b.solved += s;
        b.attempted += a;
        cSolved += s;
        cAttempted += a;
      }
      activityMode = 'contest-problems';
      activityBuckets = [...cMap.values()]
        .sort((a, b) => a.period.localeCompare(b.period))
        .slice(-12)
        .map((b) => ({ ...b, successRate: roundPct(b.solved, b.attempted) }));
      activitySummary = { solved: cSolved, attempted: cAttempted, successRate: roundPct(cSolved, cAttempted) };
    } else if (acProblems.length > 0) {
      const acMap = new Map();
      for (const p of acProblems) {
        const d = new Date(getValidTimestampMs(p.timestamp));
        const key =
          rangeKey === '7d'
            ? d.toISOString().slice(0, 10)
            : rangeKey === '30d'
              ? getWeekStartKey(d)
              : `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
        acMap.set(key, (acMap.get(key) || 0) + 1);
      }
      activityMode = 'recent-ac';
      activityBuckets = [...acMap.entries()]
        .sort((a, b) => a[0].localeCompare(b[0]))
        .slice(-12)
        .map(([period, count]) => ({ period, count, attempted: 0, solved: count, successRate: null }));
      activitySummary = { solved: acProblems.length };
    } else if (filteredContests.length > 0) {
      const cMap = new Map();
      for (const c of filteredContests) {
        const ms = getValidTimestampMs(c.date);
        if (ms === null) continue;
        const d = new Date(ms);
        const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
        cMap.set(key, (cMap.get(key) || 0) + 1);
      }
      if (cMap.size > 0) {
        activityMode = 'contests';
        activityBuckets = [...cMap.entries()]
          .sort((a, b) => a[0].localeCompare(b[0]))
          .slice(-12)
          .map(([period, count]) => ({ period, count, attempted: 0, solved: 0, successRate: null }));
        activitySummary = { contestsCount: filteredContests.length };
      }
    }
  }

  const improvingTopics = topics.filter((t) => t.trend === 'Improving').map((t) => t.topic);
  const decliningTopics = topics.filter((t) => t.trend === 'Declining').map((t) => t.topic);
  const stagnantTopics = topics.filter((t) => t.trend === 'Stagnant').map((t) => t.topic);

  return {
    range: rangeKey,
    days,
    problemsSolved: solved,
    problemsAttempted: attempted,
    acceptanceRate,
    contestsCount: filteredContests.length,
    monthlyActivity,
    weeklyActivity,
    activityMode,
    activityBuckets,
    activitySummary,
    improvingTopics,
    decliningTopics,
    stagnantTopics,
  };
}

function buildAnalytics(snapshot, upcomingContests = [], now = new Date(), opts = {}) {
  const rawContests = Array.isArray(snapshot?.contests) ? snapshot.contests : [];
  const rawProblems = Array.isArray(snapshot?.problems) ? snapshot.problems : [];
  const rawAggregates = Array.isArray(snapshot?.topicAggregates) ? snapshot.topicAggregates : [];
  const platformStatus = snapshot?.platformStatus || {};
  const selectedRange = RANGE_DAYS[opts.range] !== undefined ? opts.range : 'all';

  // Deduplicate unique problems globally by platform-scoped problemKey (never double-counting)
  const uniqueProblemsMap = new Map();
  for (const p of rawProblems) {
    if (!p?.problemKey) continue;
    if (!uniqueProblemsMap.has(p.problemKey)) {
      const normalizedTopics = mapTagsToCanonicalTopics(
        Array.isArray(p.topics) && p.topics.length ? p.topics : p.rawTags || []
      );
      uniqueProblemsMap.set(p.problemKey, {
        ...p,
        topics: normalizedTopics,
      });
    } else {
      const prev = uniqueProblemsMap.get(p.problemKey);
      prev.solved = Boolean(prev.solved || p.solved);
      prev.attempts = Math.max(prev.attempts || 1, p.attempts || 1);
      const nextTopics = mapTagsToCanonicalTopics(p.topics || p.rawTags || []);
      prev.topics = [...new Set([...(prev.topics || []), ...nextTopics])];
      prev.verdicts = [...new Set([...(prev.verdicts || []), ...(p.verdicts || [])])];
      if (p.timestamp && (!prev.timestamp || new Date(p.timestamp) > new Date(prev.timestamp))) {
        prev.timestamp = p.timestamp;
      }
    }
  }

  const problems = [...uniqueProblemsMap.values()];
  const attemptVerifiedProblems = problems.filter((p) => p.source !== 'leetcode-recent-ac');
  const contests = [...rawContests].sort((a, b) => new Date(a.date) - new Date(b.date));

  // Submission-level totals will be finalized after platformBreakdown incorporates profile-level stats.
  const totalContests = contests.length;

  const contestsWithProblemCounts = contests.filter((c) => typeof c.problemsSolved === 'number');
  const averageProblemsSolvedPerContest = contestsWithProblemCounts.length
    ? Number(
        (
          contestsWithProblemCounts.reduce((sum, c) => sum + c.problemsSolved, 0) /
          contestsWithProblemCounts.length
        ).toFixed(2)
      )
    : null;

  const ratingProgression = contests.map((c) => ({
    platform: c.platform,
    externalId: c.externalId,
    contestName: c.name,
    date: new Date(c.date).toISOString(),
    rank: c.rank ?? null,
    oldRating: c.oldRating ?? null,
    newRating: c.newRating ?? null,
    ratingChange: c.ratingChange ?? null,
    problemsAttempted: c.problemsAttempted ?? null,
    problemsSolved: c.problemsSolved ?? null,
  }));

  const consistency = computeConsistency(contests);
  const activityCalendar = Array.isArray(platformStatus?.leetcode?.activityCalendar)
    ? platformStatus.leetcode.activityCalendar
    : [];
  const practiceConsistency = computePracticeConsistency(problems, now, activityCalendar, contests);

  // Recent vs Historical Comparison
  const splitIdx = contests.length >= 6 ? Math.max(1, contests.length - 5) : Math.floor(contests.length / 2);
  const olderContests = contests.slice(0, splitIdx);
  const recentContests = contests.slice(splitIdx);
  const avgSolved = (arr) => {
    const valid = arr.filter((c) => typeof c.problemsSolved === 'number');
    return valid.length ? Number((valid.reduce((s, c) => s + c.problemsSolved, 0) / valid.length).toFixed(2)) : null;
  };
  const avgRatingDelta = (arr) => {
    const valid = arr.filter((c) => typeof c.ratingChange === 'number');
    return valid.length ? Math.round(valid.reduce((s, c) => s + c.ratingChange, 0) / valid.length) : null;
  };

  const recentCutoffMs = now.getTime() - 30 * 86400 * 1000;
  const recentProblems = attemptVerifiedProblems.filter((p) => {
    const ts = getValidTimestampMs(p.timestamp);
    return ts !== null && ts >= recentCutoffMs;
  });
  const historicalProblems = attemptVerifiedProblems.filter((p) => {
    const ts = getValidTimestampMs(p.timestamp);
    return ts !== null && ts < recentCutoffMs;
  });
  const recentSuccessRate = roundPct(recentProblems.filter((p) => p.solved).length, recentProblems.length);
  const historicalSuccessRate = roundPct(historicalProblems.filter((p) => p.solved).length, historicalProblems.length);

  const recentVsHistorical = {
    recentContestCount: recentContests.length,
    historicalContestCount: olderContests.length,
    recentAvgSolved: avgSolved(recentContests),
    historicalAvgSolved: avgSolved(olderContests),
    recentAvgRatingChange: avgRatingDelta(recentContests),
    historicalAvgRatingChange: avgRatingDelta(olderContests),
    recentSuccessRate,
    historicalSuccessRate,
    accuracyTrend:
      recentSuccessRate !== null && historicalSuccessRate !== null
        ? recentSuccessRate - historicalSuccessRate >= 5
          ? 'Improving'
          : recentSuccessRate - historicalSuccessRate <= -5
            ? 'Declining'
            : 'Steady'
        : 'Insufficient Data',
  };

  // Aggregate counts per canonical topic (e.g. LeetCode tag totals)
  const aggregateByTopic = new Map();
  for (const agg of rawAggregates) {
    const canonicals = mapTagsToCanonicalTopics([agg?.topic || '']);
    for (const cTopic of canonicals.length ? canonicals : agg?.topic ? [agg.topic] : []) {
      aggregateByTopic.set(cTopic, (aggregateByTopic.get(cTopic) || 0) + (Number(agg.solvedCount) || 0));
    }
  }

  // Topic-Wise Analysis across ALL Canonical Topics (grouped across Fundamentals, DS, Algorithms, Advanced)
  const topicAnalysis = TOPIC_DEFINITIONS.map(({ name: topic, category }) => {
    const matchedMap = new Map();
    for (const p of problems) {
      if ((p.topics || []).includes(topic) && !matchedMap.has(p.problemKey)) {
        matchedMap.set(p.problemKey, p);
      }
    }
    const matched = [...matchedMap.values()];
    const verifiedMatched = matched.filter((p) => p.source !== 'leetcode-recent-ac');
    const attempted = verifiedMatched.length;
    const solved = verifiedMatched.filter((p) => p.solved).length;
    const aggregateSolvedCount =
      (aggregateByTopic.get(topic) || 0) + matched.filter((p) => p.source === 'leetcode-recent-ac' && p.solved).length;
    const successRate = roundPct(solved, attempted);

    const difficultyDistribution = { Easy: 0, Medium: 0, Hard: 0, Unknown: 0 };
    let failureFrequency = 0;
    const verdictCounts = {};
    const numericRatings = [];

    for (const p of matched) {
      const tier = ['Easy', 'Medium', 'Hard'].includes(p.difficultyTier) ? p.difficultyTier : 'Unknown';
      difficultyDistribution[tier] += 1;
      const rawNum = Number(p.rawDifficulty);
      if (!Number.isNaN(rawNum) && rawNum > 0) numericRatings.push(rawNum);
      const fails = Math.max(0, (p.attempts || 1) - (p.solved ? 1 : 0));
      failureFrequency += fails;
      for (const v of p.verdicts || []) {
        if (v && v !== 'OK' && v !== 'AC') {
          verdictCounts[v] = (verdictCounts[v] || 0) + 1;
        }
      }
    }

    const recentInTopic = verifiedMatched.filter((p) => {
      const ts = getValidTimestampMs(p.timestamp);
      return ts !== null && ts >= recentCutoffMs;
    });
    const priorInTopic = verifiedMatched.filter((p) => {
      const ts = getValidTimestampMs(p.timestamp);
      return ts !== null && ts < recentCutoffMs;
    });
    const recentTopicRate = roundPct(recentInTopic.filter((p) => p.solved).length, recentInTopic.length);
    const priorTopicRate = roundPct(priorInTopic.filter((p) => p.solved).length, priorInTopic.length);

    let trend = 'Insufficient Data';
    if (recentTopicRate !== null && priorTopicRate !== null) {
      if (recentTopicRate - priorTopicRate >= 10) trend = 'Improving';
      else if (recentTopicRate - priorTopicRate <= -10) trend = 'Declining';
      else trend = 'Stagnant';
    } else if (recentTopicRate !== null && recentInTopic.length >= 2) {
      trend = recentTopicRate >= 68 ? 'Improving' : 'Stagnant';
    }

    const classification = classifyTopic({ attempted, solved, successRate, aggregateSolvedCount });
    const priority = assignTopicPriority({ classification, attempted, recentTrend: trend });
    const confidence = getConfidence(attempted, aggregateSolvedCount);

    return {
      topic,
      category,
      problemsAttempted: attempted,
      problemsSolved: solved,
      aggregateSolvedCount,
      unsuccessfulAttempts: attempted - solved,
      successRate,
      difficultyDistribution,
      difficultyRange: getDifficultyRange(difficultyDistribution),
      averageRating: numericRatings.length
        ? Math.round(numericRatings.reduce((a, b) => a + b, 0) / numericRatings.length)
        : null,
      recentPerformance: {
        attempted: recentInTopic.length,
        solved: recentInTopic.filter((p) => p.solved).length,
        successRate: recentTopicRate,
      },
      trend,
      failureFrequency,
      topVerdicts: Object.entries(verdictCounts)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([verdict, count]) => ({ verdict, count })),
      classification,
      priority,
      confidence,
      sampleProblems: matched.slice(0, 5).map((p) => ({
        name: p.name,
        platform: p.platform,
        difficultyTier: p.difficultyTier,
        solved: p.solved,
        attempts: p.attempts,
      })),
    };
  });

  // Most practiced topic (excluding zero attempts)
  const practicedSorted = [...topicAnalysis]
    .filter((t) => t.problemsAttempted > 0 || t.aggregateSolvedCount > 0)
    .sort(
      (a, b) =>
        b.problemsAttempted + b.aggregateSolvedCount - (a.problemsAttempted + a.aggregateSolvedCount) ||
        b.problemsSolved - a.problemsSolved
    );
  const mostPracticedTopic = practicedSorted[0]
    ? {
        topic: practicedSorted[0].topic,
        problemsAttempted: practicedSorted[0].problemsAttempted,
        problemsSolved: practicedSorted[0].problemsSolved || practicedSorted[0].aggregateSolvedCount,
      }
    : null;

  // Separate Strengths, Weaknesses & Not Practiced Topics
  const strengths = topicAnalysis
    .filter((t) => ['Excellent', 'Strong'].includes(t.classification))
    .sort((a, b) => b.successRate - a.successRate || b.problemsSolved - a.problemsSolved)
    .slice(0, 6)
    .map((t) => ({
      topic: t.topic,
      category: t.category,
      classification: t.classification,
      successRate: t.successRate,
      solvedCount: t.problemsSolved,
      attemptedCount: t.problemsAttempted,
      difficultyRange: t.difficultyRange,
      difficultyDistribution: t.difficultyDistribution,
      recentPerformance: t.recentPerformance,
      trend: t.trend,
      confidence: t.confidence,
      reason: `Solved ${t.problemsSolved} of ${t.problemsAttempted} attempted problems (${t.successRate}% success rate across ${t.difficultyRange}).`,
      advancementSuggestion: `Push into ${t.difficultyRange.includes('Hard') ? 'time-constrained Hard' : 'Medium-to-Hard'} problems combining ${t.topic} with other tags.`,
    }));

  const weaknesses = topicAnalysis
    .filter((t) => ['Weak', 'Needs Improvement'].includes(t.classification))
    .sort((a, b) => a.successRate - b.successRate || b.failureFrequency - a.failureFrequency)
    .slice(0, 6)
    .map((t) => {
      const verdictSummary = t.topVerdicts.map((v) => `${v.verdict} (${v.count})`).join(', ');
      return {
        topic: t.topic,
        category: t.category,
        classification: t.classification,
        successRate: t.successRate,
        solvedCount: t.problemsSolved,
        unsuccessfulAttempts: t.unsuccessfulAttempts,
        attemptedCount: t.problemsAttempted,
        failureFrequency: t.failureFrequency,
        difficultyRange: t.difficultyRange,
        difficultyDistribution: t.difficultyDistribution,
        recentPerformance: t.recentPerformance,
        trend: t.trend,
        confidence: t.confidence,
        repeatedPatterns:
          verdictSummary || `${t.failureFrequency} failed submission attempts across ${t.problemsAttempted} problems`,
        subtopics: t.sampleProblems.filter((p) => !p.solved).map((p) => p.name).slice(0, 3),
        practiceStrategy: `Rebuild core invariants for ${t.topic} on Easy/Medium problems until achieving >=75% accuracy before attempting timed contest sets.`,
      };
    });

  const notPracticedTopics = topicAnalysis
    .filter((t) => t.classification === 'Not Practiced')
    .map((t) => ({
      topic: t.topic,
      category: t.category,
      label: 'Not Practiced Yet',
    }));

  // Platform-Wise Breakdown (strictly separated; never blending ratings or scales)
  const platformLabels = {
    leetcode: 'LeetCode',
    codeforces: 'Codeforces',
    codechef: 'CodeChef',
    atcoder: 'AtCoder',
    manual: 'Manual Import',
  };
  const breakdownPlatforms = ['leetcode', 'codeforces', 'codechef'];
  for (const extra of ['atcoder', 'manual']) {
    if (
      problems.some((p) => p.platform === extra) ||
      contests.some((c) => c.platform === extra) ||
      platformStatus?.[extra]?.connected
    ) {
      breakdownPlatforms.push(extra);
    }
  }
  const solvedWithAttemptsByPlatform = {};
  const platformBreakdown = breakdownPlatforms.map((pid) => {
    const pProblems = problems.filter((p) => p.platform === pid);
    const pVerified = pProblems.filter((p) => p.source !== 'leetcode-recent-ac');
    const pContests = contests.filter((c) => c.platform === pid);
    const latestRated = [...pContests].reverse().find((c) => typeof c.newRating === 'number') || null;
    const ps = platformStatus?.[pid] || {};
    const profileStats = ps.profileStats || null;
    const diffTotals = ps.difficultyTotals || null;

    const pSolvedFromLogs = pProblems.filter((p) => p.solved).length;
    const pUniqueSolved = Math.max(pSolvedFromLogs, Number(ps.solvedCount) || 0);
    const pUniqueAttempted = Math.max(pVerified.length, Number(ps.attemptedCount) || 0);
    const hasProfileAttempted = Number(ps.attemptedCount) > 0 && typeof ps.solvedCount === 'number' && ps.solvedCount >= 0;
    const pSolvedWithAttempts = hasProfileAttempted
      ? Math.max(pVerified.filter((p) => p.solved).length, Math.min(Number(ps.solvedCount), pUniqueAttempted))
      : pVerified.filter((p) => p.solved).length;
    solvedWithAttemptsByPlatform[pid] = pUniqueAttempted > 0 ? pSolvedWithAttempts : 0;
    const pSuccessRate = pUniqueAttempted > 0 ? roundPct(pSolvedWithAttempts, pUniqueAttempted) : null;

    const pSubsFromLogs = pVerified.length ? pVerified.reduce((s, p) => s + Math.max(1, Number(p.attempts) || 1), 0) : 0;
    const pAcceptedFromLogs = pVerified.length ? pVerified.filter((p) => p.solved).length : 0;
    const pSubs = Math.max(pSubsFromLogs, Number(ps.totalSubmissions) || 0) || null;
    const pAcceptedSubs = Math.max(pAcceptedFromLogs, Number(ps.acceptedSubmissions) || 0) || null;

    const currentRating = latestRated
      ? latestRated.newRating
      : typeof profileStats?.currentRating === 'number'
        ? profileStats.currentRating
        : null;

    const difficultyDistribution = ['Easy', 'Medium', 'Hard', 'Unknown'].reduce((acc, tier) => {
      const list = pProblems.filter((p) => (p.difficultyTier || 'Unknown') === tier);
      acc[tier] = {
        attempted: list.filter((p) => p.source !== 'leetcode-recent-ac').length,
        solved: list.filter((p) => p.solved).length,
      };
      return acc;
    }, {});

    // Codeforces native rating band breakdown
    const ratingBands =
      pid === 'codeforces'
        ? [
            { label: '800–1199', min: 0, max: 1199 },
            { label: '1200–1599', min: 1200, max: 1599 },
            { label: '1600–1899', min: 1600, max: 1899 },
            { label: '1900+', min: 1900, max: 9999 },
          ].map((band) => {
            const matched = pProblems.filter((p) => {
              const r = parsePositiveNumber(p.rawDifficulty);
              return r !== null && r >= band.min && r <= band.max;
            });
            return {
              band: band.label,
              attempted: matched.length,
              solved: matched.filter((p) => p.solved).length,
              successRate: roundPct(matched.filter((p) => p.solved).length, matched.length),
            };
          })
        : null;

    return {
      platform: pid,
      label: platformLabels[pid],
      connected: Boolean(ps.connected || pContests.length || pProblems.length || pUniqueSolved > 0),
      handle: ps.handle || '',
      uniqueSolved: pUniqueSolved,
      uniqueAttempted: pUniqueAttempted,
      totalSubmissions: pSubs,
      acceptedSubmissions: pAcceptedSubs,
      contestsCount: pContests.length,
      currentRating,
      maxRating: typeof profileStats?.maxRating === 'number' ? profileStats.maxRating : null,
      globalRanking: typeof profileStats?.globalRanking === 'number' ? profileStats.globalRanking : null,
      topPercentage: typeof profileStats?.topPercentage === 'number' ? profileStats.topPercentage : null,
      rankTitle: profileStats?.rankTitle || null,
      latestRatingChange: latestRated ? latestRated.ratingChange : null,
      latestContestName: latestRated ? latestRated.name : null,
      successRate: pSuccessRate,
      highestDifficultySolved: highestDifficultyForProblems(pProblems, pid),
      difficultyDistribution,
      difficultyTotals: diffTotals,
      ratingBands,
    };
  });

  // Global totals strictly guard solve-rate denominators so solved-only platforms (e.g. CodeChef) never push rates >100%.
  const totalProblemsSolved = platformBreakdown.reduce((sum, p) => sum + p.uniqueSolved, 0);
  const totalProblemsAttempted = platformBreakdown.reduce((sum, p) => sum + p.uniqueAttempted, 0);
  const totalSolvedWithAttempts = platformBreakdown.reduce(
    (sum, p) => (p.uniqueAttempted > 0 ? sum + (solvedWithAttemptsByPlatform[p.platform] || 0) : sum),
    0
  );
  const overallSuccessRate = totalProblemsAttempted > 0 ? roundPct(totalSolvedWithAttempts, totalProblemsAttempted) : null;

  const platformsWithSubs = platformBreakdown.filter((p) => p.totalSubmissions !== null && p.totalSubmissions > 0);
  const totalSubmissions = platformsWithSubs.length
    ? platformsWithSubs.reduce((sum, p) => sum + p.totalSubmissions, 0)
    : null;
  const acceptedSubmissions = platformsWithSubs.length
    ? platformsWithSubs.reduce((sum, p) => sum + (p.acceptedSubmissions || 0), 0)
    : null;
  const unsuccessfulSubmissions =
    totalSubmissions !== null && acceptedSubmissions !== null ? Math.max(0, totalSubmissions - acceptedSubmissions) : null;
  const overallAcceptanceRate =
    totalSubmissions !== null ? roundPct(acceptedSubmissions, totalSubmissions) : null;

  const hasProfileTotals = platformBreakdown.some((p) => (Number(platformStatus?.[p.platform]?.solvedCount) || 0) > 0);
  const lcDiffTotals = platformStatus?.leetcode?.difficultyTotals || null;

  // Difficulty Analysis & Transition Bottleneck
  const difficultyAnalysis = ['Easy', 'Medium', 'Hard', 'Unknown'].map((tier) => {
    const tierProblems = problems.filter((p) => (p.difficultyTier || 'Unknown') === tier);
    const verifiedTier = tierProblems.filter((p) => p.source !== 'leetcode-recent-ac');
    const hasLcTierTotals = Boolean(lcDiffTotals && ['Easy', 'Medium', 'Hard'].includes(tier) && lcDiffTotals[tier]);
    if (hasLcTierTotals) {
      const otherSolved = tierProblems.filter((p) => p.platform !== 'leetcode' && p.solved).length;
      const otherVerifiedSolved = verifiedTier.filter((p) => p.platform !== 'leetcode' && p.solved).length;
      const otherAttempted = verifiedTier.filter((p) => p.platform !== 'leetcode').length;
      const lcLogSolved = tierProblems.filter((p) => p.platform === 'leetcode' && p.solved).length;
      const lcLogAttempted = verifiedTier.filter((p) => p.platform === 'leetcode').length;
      const lcSolved = Math.max(lcLogSolved, Number(lcDiffTotals[tier].count) || 0);
      const lcAttempted = Math.max(lcLogAttempted, Number(lcDiffTotals[tier].attempted) || 0);
      const solved = otherSolved + lcSolved;
      const attempted = otherAttempted + lcAttempted;
      const verifiedSolved = otherVerifiedSolved + Math.min(lcSolved, lcAttempted);
      return {
        tier,
        attempted,
        solved,
        successRate: roundPct(verifiedSolved, attempted),
      };
    }
    const attempted = verifiedTier.length;
    const solved = tierProblems.filter((p) => p.solved).length;
    return {
      tier,
      attempted,
      solved,
      successRate: roundPct(verifiedTier.filter((p) => p.solved).length, verifiedTier.length),
    };
  });

  const comfortableTier =
    ['Hard', 'Medium', 'Easy'].find((tier) => {
      const row = difficultyAnalysis.find((d) => d.tier === tier);
      return row && row.attempted >= 3 && row.successRate !== null && row.successRate >= 65;
    }) || null;

  const easyRow = difficultyAnalysis.find((d) => d.tier === 'Easy');
  const medRow = difficultyAnalysis.find((d) => d.tier === 'Medium');
  const hardRow = difficultyAnalysis.find((d) => d.tier === 'Hard');

  let transitionBottleneck = null;
  if (easyRow?.successRate !== null && medRow?.successRate !== null && easyRow.attempted >= 2 && medRow.attempted >= 3) {
    if (easyRow.successRate - medRow.successRate >= 20 && medRow.successRate < 65) {
      transitionBottleneck = `Easy → Medium transition (${easyRow.successRate}% Easy vs ${medRow.successRate}% Medium)`;
    }
  }
  if (!transitionBottleneck && medRow?.successRate !== null && hardRow?.successRate !== null && medRow.attempted >= 3 && hardRow.attempted >= 3) {
    if (medRow.successRate - hardRow.successRate >= 22 && hardRow.successRate < 50) {
      transitionBottleneck = `Medium → Hard transition (${medRow.successRate}% Medium vs ${hardRow.successRate}% Hard)`;
    }
  }

  const cfHighest = highestDifficultyForProblems(problems.filter((p) => p.platform === 'codeforces'), 'codeforces');
  const lcHighest = highestDifficultyForProblems(problems.filter((p) => p.platform === 'leetcode'), 'leetcode');
  const ccHighest = highestDifficultyForProblems(problems.filter((p) => p.platform === 'codechef'), 'codechef');
  const acHighest = highestDifficultyForProblems(problems.filter((p) => p.platform === 'atcoder'), 'atcoder');
  const peakParts = [
    cfHighest ? `CF ${cfHighest}` : null,
    lcHighest && lcHighest !== 'Unknown' ? `LC ${lcHighest}` : null,
    !cfHighest && ccHighest && ccHighest !== 'Unknown' ? `CC ${ccHighest}` : null,
    !cfHighest && acHighest && acHighest !== 'Unknown' ? `AC ${acHighest}` : null,
  ].filter(Boolean);
  const highestDifficultySolved = {
    codeforces: cfHighest,
    leetcode: lcHighest,
    codechef: ccHighest,
    ...(acHighest ? { atcoder: acHighest } : {}),
    summary: peakParts.length ? peakParts.join(' / ') : highestDifficultyForProblems(problems, 'all') || null,
  };

  // Multi-range Trends (7d, 30d, 90d, 6m, all)
  const trendsByRange = Object.keys(RANGE_DAYS).reduce((acc, rk) => {
    acc[rk] = buildTrendForRange({
      rangeKey: rk,
      problems,
      contests,
      topics: topicAnalysis,
      activityCalendar,
      now,
    });
    return acc;
  }, {});

  const acceptanceOverTime = trendsByRange[selectedRange]?.monthlyActivity || [];

  // Problem-Solving Bottlenecks (Observed vs Inferred)
  const verdictTotals = {};
  let multiAttemptProblems = 0;
  let slowSolveCount = 0;
  for (const p of problems) {
    if ((p.attempts || 1) >= 3) multiAttemptProblems += 1;
    if (p.solved && typeof p.timeTakenSec === 'number' && p.timeTakenSec >= 2400) slowSolveCount += 1;
    for (const v of p.verdicts || []) {
      if (v && v !== 'OK' && v !== 'AC') {
        verdictTotals[v] = (verdictTotals[v] || 0) + 1;
      }
    }
  }

  const observedBehavior = [];
  const possibleExplanations = [];

  const waCount = verdictTotals.WRONG_ANSWER || 0;
  const tleCount = verdictTotals.TIME_LIMIT_EXCEEDED || 0;
  const reCount = verdictTotals.RUNTIME_ERROR || 0;

  if (waCount > 0) {
    observedBehavior.push(`Observed ${waCount} problem(s) with Wrong Answer verdicts.`);
    possibleExplanations.push('Inferred: edge-case handling or invariant verification before coding may need stronger dry-run checks.');
  }
  if (tleCount > 0) {
    observedBehavior.push(`Observed ${tleCount} problem(s) hitting Time Limit Exceeded.`);
    possibleExplanations.push('Inferred: algorithm time-complexity selection or constraint analysis before implementation could be tightened.');
  }
  if (reCount > 0) {
    observedBehavior.push(`Observed ${reCount} problem(s) with Runtime Error verdicts.`);
    possibleExplanations.push('Inferred: boundary checks (array bounds, recursion depth, integer overflow) need defensive guards.');
  }
  if (multiAttemptProblems > 0) {
    observedBehavior.push(`Observed ${multiAttemptProblems} problem(s) requiring 3+ submission attempts.`);
    possibleExplanations.push('Inferred: submitting early without custom corner-case tests is increasing penalty attempts.');
  }
  if (slowSolveCount > 0) {
    observedBehavior.push(`Observed ${slowSolveCount} contest problem(s) taking 40+ minutes to solve.`);
  }
  if (transitionBottleneck) {
    observedBehavior.push(`Difficulty step-down detected at ${transitionBottleneck}.`);
    possibleExplanations.push('Inferred: bridging multi-concept problem patterns with timed upsolving will stabilize higher-tier solves.');
  }

  // Verified problem recommendations excluding already-solved problems
  const solvedNames = new Set(problems.filter((p) => p.solved).map((p) => String(p.name || '').toLowerCase()));
  const recommendedProblems = recommendProblems({
    topics: topicAnalysis,
    solvedProblemNames: solvedNames,
    comfortableDifficulty: comfortableTier,
    limit: 6,
  });

  const hasAttemptVerdictData = attemptVerifiedProblems.length > 0 || (totalSubmissions !== null && totalSubmissions > 0);
  const hasAnyData = totalContests > 0 || problems.length > 0 || rawAggregates.length > 0 || totalProblemsSolved > 0;

  return {
    generatedAt: now.toISOString(),
    isSimulated: Boolean(snapshot?.isSimulated),
    dataAvailability: {
      hasAnyData,
      hasContestData: totalContests > 0,
      hasProblemData: problems.length > 0 || totalProblemsSolved > 0,
      hasAttemptVerdictData,
      hasProfileTotals,
      hasActivityTrendData: Object.values(trendsByRange).some((t) => (t.activityBuckets || []).length > 0),
      hasLeetCodeTagAggregates: rawAggregates.length > 0,
    },
    platformStatus,
    platformBreakdown,
    overall: {
      totalContests,
      totalProblemsAttempted,
      totalProblemsSolved,
      totalSubmissions,
      acceptedSubmissions,
      unsuccessfulSubmissions,
      overallAcceptanceRate,
      overallSuccessRate,
      averageProblemsSolvedPerContest,
      consistency,
      practiceConsistency,
      highestDifficultySolved,
      mostPracticedTopic,
      recentVsHistorical,
      latestRatings: breakdownPlatforms.filter((p) => p !== 'manual').reduce((acc, p) => {
        const latest = [...contests].reverse().find((c) => c.platform === p && typeof c.newRating === 'number');
        const profileRating = platformStatus?.[p]?.profileStats?.currentRating;
        acc[p] = latest
          ? { rating: latest.newRating, contestName: latest.name, date: latest.date }
          : typeof profileRating === 'number'
            ? { rating: profileRating, contestName: 'Current Profile Rating', date: null }
            : null;
        return acc;
      }, {}),
    },
    ratingProgression,
    acceptanceOverTime,
    trendsByRange,
    topics: topicAnalysis,
    strengths,
    weaknesses,
    notPracticedTopics,
    difficultyAnalysis,
    difficultyTransition: transitionBottleneck,
    comfortableDifficulty: comfortableTier,
    recommendedProblems,
    problemSolvingAnalysis: {
      verdictTotals,
      multiAttemptProblems,
      slowSolveCount,
      observedBehavior,
      possibleExplanations,
    },
    upcomingContests: (upcomingContests || []).slice(0, 5).map((c) => ({
      platform: c.platform,
      title: c.title,
      startTime: c.startTime instanceof Date ? c.startTime.toISOString() : c.startTime,
    })),
  };
}

module.exports = {
  buildAnalytics,
  classifyTopic,
  roundPct,
};
