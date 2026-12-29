const { isDatabaseConnected } = require('../../config/database');
const memoryStore = require('../fallback/memoryStore');
const PerformanceSnapshot = require('../../models/PerformanceSnapshot');
const AnalystReport = require('../../models/AnalystReport');
const MentorChat = require('../../models/MentorChat');
const userService = require('../user/userService');
const contestService = require('../contest/contestService');
const {
  fetchCodeforcesHistory,
  fetchLeetCodeHistory,
  fetchCodeChefHistory,
  parseImportedHistory,
  mergeSnapshots,
} = require('./platformHistoryService');
const { buildAnalytics } = require('./analyticsEngine');
const { buildSimulatedSnapshot } = require('./offlineAnalystFallback');
const geminiService = require('./geminiService');
const { PLATFORM_IDS } = require('../../constants/platforms');
const { AppError } = require('../../utils/errors');

async function getSnapshot(userId) {
  if (!isDatabaseConnected()) return memoryStore.getPerformanceSnapshot(userId);
  return PerformanceSnapshot.findOne({ userId }).lean();
}

async function saveSnapshot(userId, payload) {
  if (!isDatabaseConnected()) return memoryStore.savePerformanceSnapshot(userId, payload);
  return PerformanceSnapshot.findOneAndUpdate(
    { userId },
    { $set: { ...payload, userId, lastSyncedAt: new Date() } },
    { upsert: true, new: true }
  ).lean();
}

async function listReports(userId, limit = 20) {
  if (!isDatabaseConnected()) return memoryStore.listAnalystReports(userId, limit);
  return AnalystReport.find({ userId }).sort({ createdAt: -1 }).limit(limit).lean();
}

async function getLatestReport(userId) {
  if (!isDatabaseConnected()) return memoryStore.getLatestAnalystReport(userId);
  return AnalystReport.findOne({ userId }).sort({ createdAt: -1 }).lean();
}

async function createReport(userId, reportDoc) {
  if (!isDatabaseConnected()) return memoryStore.saveAnalystReport(userId, reportDoc);
  const created = await AnalystReport.create({ userId, ...reportDoc });
  return created.toObject();
}

async function toggleReportTask(userId, reportId, taskId, completed) {
  if (!isDatabaseConnected()) {
    const updated = memoryStore.updateAnalystReportTask(userId, reportId, taskId, completed);
    if (!updated) throw new AppError(404, 'REPORT_TASK_NOT_FOUND', 'Report or study plan task not found.');
    return updated;
  }

  const report = await AnalystReport.findOne({ _id: reportId, userId });
  if (!report) throw new AppError(404, 'REPORT_NOT_FOUND', 'Report not found.');
  let matched = false;
  for (const bucket of ['7Days', '14Days', '30Days']) {
    const steps = report.aiReport?.studyPlan?.[bucket];
    if (!Array.isArray(steps)) continue;
    for (const step of steps) {
      if (step.taskId === taskId) {
        step.completed = Boolean(completed);
        step.completedAt = completed ? new Date().toISOString() : null;
        matched = true;
      }
    }
  }
  if (!matched) throw new AppError(404, 'REPORT_TASK_NOT_FOUND', 'Study plan task not found.');
  report.markModified('aiReport');
  await report.save();
  return report.toObject();
}

async function getChatMessages(userId) {
  if (!isDatabaseConnected()) return memoryStore.getMentorMessages(userId);
  const doc = await MentorChat.findOne({ userId }).lean();
  return doc?.messages || [];
}

async function appendChatMessages(userId, newMessages) {
  if (!isDatabaseConnected()) return memoryStore.appendMentorMessages(userId, newMessages);
  const existing = await MentorChat.findOne({ userId }).lean();
  const merged = [...(existing?.messages || []), ...newMessages].slice(-30);
  const updated = await MentorChat.findOneAndUpdate(
    { userId },
    { $set: { userId, messages: merged } },
    { upsert: true, new: true }
  ).lean();
  return updated.messages;
}

function summarizeReportForStorage(analytics) {
  return {
    totalContests: analytics.overall.totalContests,
    totalProblemsAttempted: analytics.overall.totalProblemsAttempted,
    totalProblemsSolved: analytics.overall.totalProblemsSolved,
    overallSuccessRate: analytics.overall.overallSuccessRate,
    averageProblemsSolvedPerContest: analytics.overall.averageProblemsSolvedPerContest,
    latestRatings: analytics.overall.latestRatings,
    comfortableDifficulty: analytics.comfortableDifficulty,
    strongTopics: analytics.strengths.map((s) => ({ topic: s.topic, successRate: s.successRate })),
    weakTopics: analytics.weaknesses.map((w) => ({ topic: w.topic, successRate: w.successRate })),
    notPracticedCount: analytics.notPracticedTopics?.length || 0,
  };
}

function buildReportComparison(current, previous) {
  if (!current || !previous) return null;
  const cur = current.analyticsSummary || {};
  const prev = previous.analyticsSummary || {};

  const numDelta = (a, b) => (typeof a === 'number' && typeof b === 'number' ? Number((a - b).toFixed(2)) : null);
  const curWeakSet = new Set((cur.weakTopics || []).map((w) => w.topic));
  const prevWeakSet = new Set((prev.weakTopics || []).map((w) => w.topic));

  const resolvedWeaknesses = [...prevWeakSet].filter((t) => !curWeakSet.has(t));
  const persistentWeaknesses = [...curWeakSet].filter((t) => prevWeakSet.has(t));

  return {
    previousReportId: String(previous._id),
    previousCreatedAt: previous.createdAt,
    contestsDelta: numDelta(cur.totalContests, prev.totalContests),
    solvedDelta: numDelta(cur.totalProblemsSolved, prev.totalProblemsSolved),
    successRateDelta: numDelta(cur.overallSuccessRate, prev.overallSuccessRate),
    resolvedWeaknesses,
    persistentWeaknesses,
  };
}

async function syncHandlesAndHistory(user, handlesInput) {
  const handles = {
    codeforces: handlesInput?.codeforces !== undefined ? String(handlesInput.codeforces).trim() : (user.handles?.codeforces || ''),
    leetcode: handlesInput?.leetcode !== undefined ? String(handlesInput.leetcode).trim() : (user.handles?.leetcode || ''),
    codechef: handlesInput?.codechef !== undefined ? String(handlesInput.codechef).trim() : (user.handles?.codechef || ''),
  };

  if (!handles.codeforces && !handles.leetcode && !handles.codechef) {
    throw new AppError(400, 'NO_HANDLES_PROVIDED', 'Enter at least one Codeforces, LeetCode, or CodeChef handle to sync.');
  }

  await userService.updateHandles(user._id, handles);
  const existing = await getSnapshot(user._id);

  const [cfRes, lcRes, ccRes] = await Promise.allSettled([
    fetchCodeforcesHistory(handles.codeforces),
    fetchLeetCodeHistory(handles.leetcode),
    fetchCodeChefHistory(handles.codechef),
  ]);

  const pick = (res, handle) => {
    if (res.status === 'fulfilled') return res.value;
    return {
      connected: false,
      handle,
      contests: [],
      problems: [],
      topicAggregates: [],
      error: res.reason?.message || 'Sync failed',
      limitations: [res.reason?.message || 'Platform sync failed.'],
    };
  };

  const cf = pick(cfRes, handles.codeforces);
  const lc = pick(lcRes, handles.leetcode);
  const cc = pick(ccRes, handles.codechef);

  // If a platform's handle is unchanged and its live fetch failed, keep its previously
  // synced real records instead of silently wiping out the user's history.
  const canPreserve = (platform, result) => {
    const newHandle = handles[platform];
    const oldHandle = existing?.handles?.[platform] || '';
    return Boolean(
      !existing?.isSimulated &&
      newHandle &&
      oldHandle &&
      newHandle.toLowerCase() === oldHandle.toLowerCase() &&
      result.error &&
      !result.connected
    );
  };

  const keepPrevRecords = (platform, result, field) => {
    if (!canPreserve(platform, result)) return result[field] || [];
    return (existing?.[field] || []).filter(
      (item) => item.platform === platform && !String(item.source || '').startsWith('manual') && item.source !== 'simulated-demo'
    );
  };

  const cfContests = keepPrevRecords('codeforces', cf, 'contests');
  const cfProblems = keepPrevRecords('codeforces', cf, 'problems');
  const lcContests = keepPrevRecords('leetcode', lc, 'contests');
  const lcProblems = keepPrevRecords('leetcode', lc, 'problems');
  const ccContests = keepPrevRecords('codechef', cc, 'contests');
  const ccProblems = keepPrevRecords('codechef', cc, 'problems');
  const lcTopicAggregates =
    lc.connected && Array.isArray(lc.topicAggregates)
      ? lc.topicAggregates
      : canPreserve('leetcode', lc)
        ? (existing?.topicAggregates || []).filter((t) => t.platform === 'leetcode')
        : [];
  const lcDifficultyTotals =
    lc.connected && lc.difficultyTotals
      ? lc.difficultyTotals
      : canPreserve('leetcode', lc)
        ? existing?.platformStatus?.leetcode?.difficultyTotals || null
        : null;

  const merged = mergeSnapshots(existing, {
    contests: [...cfContests, ...lcContests, ...ccContests],
    problems: [...cfProblems, ...lcProblems, ...ccProblems],
    topicAggregates: [...lcTopicAggregates],
  });

  const prevStatus = existing?.platformStatus || {};
  const keepStat = (platform, result, key) => {
    if (result[key] !== undefined && result[key] !== null) return result[key];
    return canPreserve(platform, result) ? prevStatus?.[platform]?.[key] ?? null : null;
  };

  const platformStatus = {
    codeforces: {
      connected: cf.connected || (canPreserve('codeforces', cf) && (cfContests.length > 0 || cfProblems.length > 0)),
      handle: handles.codeforces,
      fetchedAt: new Date().toISOString(),
      contestCount: cfContests.length,
      problemCount: cfProblems.length,
      solvedCount: keepStat('codeforces', cf, 'solvedCount'),
      attemptedCount: keepStat('codeforces', cf, 'attemptedCount'),
      profileStats: keepStat('codeforces', cf, 'profileStats'),
      error: cf.error || null,
      limitations: cf.limitations || [],
    },
    leetcode: {
      connected: lc.connected || (canPreserve('leetcode', lc) && (lcContests.length > 0 || lcProblems.length > 0 || lcTopicAggregates.length > 0)),
      handle: handles.leetcode,
      fetchedAt: new Date().toISOString(),
      contestCount: lcContests.length,
      problemCount: lcProblems.length,
      difficultyTotals: lcDifficultyTotals,
      activityCalendar: keepStat('leetcode', lc, 'activityCalendar'),
      solvedCount: keepStat('leetcode', lc, 'solvedCount'),
      attemptedCount: keepStat('leetcode', lc, 'attemptedCount'),
      acceptedSubmissions: keepStat('leetcode', lc, 'acceptedSubmissions'),
      totalSubmissions: keepStat('leetcode', lc, 'totalSubmissions'),
      profileStats: keepStat('leetcode', lc, 'profileStats'),
      error: lc.error || null,
      limitations: lc.limitations || [],
    },
    codechef: {
      connected: cc.connected || (canPreserve('codechef', cc) && (ccContests.length > 0 || ccProblems.length > 0)),
      handle: handles.codechef,
      fetchedAt: new Date().toISOString(),
      contestCount: ccContests.length,
      problemCount: ccProblems.length,
      solvedCount: keepStat('codechef', cc, 'solvedCount'),
      profileStats: keepStat('codechef', cc, 'profileStats'),
      error: cc.error || null,
      limitations: cc.limitations || [],
    },
    manual: existing?.platformStatus?.manual || { contestCount: 0, problemCount: 0, importedAt: null },
  };

  const hasLiveSyncedData =
    cf.contests.length > 0 || cf.problems.length > 0 || (cf.solvedCount || 0) > 0 ||
    lc.contests.length > 0 || lc.problems.length > 0 || (lc.topicAggregates?.length || 0) > 0 || (lc.solvedCount || 0) > 0 ||
    cc.contests.length > 0 || cc.problems.length > 0 || (cc.solvedCount || 0) > 0;

  if (!hasLiveSyncedData && !merged.contests.length && !merged.problems.length && handlesInput?.allowOfflineFallback) {
    const simulated = buildSimulatedSnapshot();
    const savedDemo = await saveSnapshot(user._id, {
      ...simulated,
      handles,
      platformStatus: {
        ...simulated.platformStatus,
        note: 'Live platform endpoints were unreachable; loaded simulated offline dataset.',
      },
    });
    return getOverview(user._id, user, savedDemo);
  }

  const saved = await saveSnapshot(user._id, {
    handles,
    contests: merged.contests,
    problems: merged.problems,
    topicAggregates: merged.topicAggregates,
    platformStatus,
    isSimulated: false,
    dataHash: merged.dataHash,
  });

  return getOverview(user._id, user, saved);
}

async function loadSimulatedDemo(user) {
  const simulated = buildSimulatedSnapshot();
  await userService.updateHandles(user._id, simulated.handles);
  const saved = await saveSnapshot(user._id, simulated);
  return getOverview(user._id, user, saved);
}

async function clearSimulatedDemo(user) {
  const empty = {
    handles: { codeforces: '', leetcode: '', codechef: '' },
    contests: [],
    problems: [],
    topicAggregates: [],
    platformStatus: {},
    isSimulated: false,
    dataHash: 'empty',
  };
  await userService.updateHandles(user._id, empty.handles);
  const saved = await saveSnapshot(user._id, empty);
  return getOverview(user._id, user, saved);
}

async function importManualHistory(user, payload) {
  const existing = await getSnapshot(user._id);
  const imported = parseImportedHistory(payload);
  if (!imported.contests.length && !imported.problems.length) {
    throw new AppError(400, 'EMPTY_IMPORT', 'No valid contests or problems were found in the imported payload.');
  }

  const nonManualContests = (existing?.contests || []).filter((c) => !String(c.source || '').startsWith('manual'));
  const nonManualProblems = (existing?.problems || []).filter((p) => !String(p.source || '').startsWith('manual'));

  const merged = mergeSnapshots(
    existing,
    {
      contests: nonManualContests,
      problems: nonManualProblems,
      topicAggregates: existing?.topicAggregates || [],
    },
    imported
  );

  const platformStatus = {
    ...(existing?.platformStatus || {}),
    manual: {
      importedAt: new Date().toISOString(),
      contestCount: imported.contests.length,
      problemCount: imported.problems.length,
    },
  };

  const saved = await saveSnapshot(user._id, {
    handles: existing?.handles || user.handles || { codeforces: '', leetcode: '', codechef: '' },
    contests: merged.contests,
    problems: merged.problems,
    topicAggregates: merged.topicAggregates,
    platformStatus,
    isSimulated: false,
    dataHash: merged.dataHash,
  });

  return getOverview(user._id, user, saved);
}

async function getOverview(userId, user = null, preloadedSnapshot = null, opts = {}) {
  const [snapshot, reports, upcomingContests] = await Promise.all([
    preloadedSnapshot ? Promise.resolve(preloadedSnapshot) : getSnapshot(userId),
    listReports(userId, 10),
    contestService.findRawContestsForPlatforms(user?.followedPlatforms || PLATFORM_IDS, new Date(), 5),
  ]);

  const analytics = buildAnalytics(snapshot, upcomingContests, new Date(), opts);
  const latestReport = reports[0] || null;
  const previousReport = reports[1] || null;
  const isClearedEmpty = !analytics.dataAvailability.hasAnyData && (!snapshot?.dataHash || snapshot.dataHash === 'empty');

  return {
    handles: snapshot?.handles || user?.handles || { codeforces: '', leetcode: '', codechef: '' },
    lastSyncedAt: snapshot?.lastSyncedAt || null,
    dataHash: snapshot?.dataHash || null,
    analytics,
    latestReport,
    reportStale: Boolean(!isClearedEmpty && latestReport && snapshot?.dataHash && latestReport.dataHash !== snapshot.dataHash),
    comparison: buildReportComparison(latestReport, previousReport),
    reportCount: reports.length,
  };
}

async function generateAndStoreReport(user, { dailyMinutes = 90, force = false } = {}) {
  const snapshot = await getSnapshot(user._id);
  const upcomingContests = await contestService.findRawContestsForPlatforms(
    user?.followedPlatforms || PLATFORM_IDS,
    new Date(),
    5
  );
  const analytics = buildAnalytics(snapshot, upcomingContests);

  if (!analytics.dataAvailability.hasAnyData) {
    throw new AppError(
      400,
      'NO_PERFORMANCE_DATA',
      'Sync at least one competitive programming handle or import contest/problem history before generating an AI report.'
    );
  }

  const reports = await listReports(user._id, 5);
  const latest = reports[0] || null;

  if (!force && latest && latest.dataHash === snapshot.dataHash && latest.dailyMinutes === dailyMinutes) {
    return {
      report: latest,
      cached: true,
      comparison: buildReportComparison(latest, reports[1] || null),
    };
  }

  const { aiReport, modelUsed, isFallback } = await geminiService.generatePerformanceReport({
    analytics,
    dailyMinutes,
    previousReport: latest,
  });

  const saved = await createReport(user._id, {
    dataHash: snapshot.dataHash,
    dailyMinutes,
    analyticsSummary: summarizeReportForStorage(analytics),
    aiReport,
    modelUsed,
    isFallback: Boolean(isFallback),
  });

  return {
    report: saved,
    cached: false,
    comparison: buildReportComparison(saved, latest),
  };
}

async function askMentor(user, question) {
  const [snapshot, latestReport, history, upcomingContests] = await Promise.all([
    getSnapshot(user._id),
    getLatestReport(user._id),
    getChatMessages(user._id),
    contestService.findRawContestsForPlatforms(user?.followedPlatforms || PLATFORM_IDS, new Date(), 5),
  ]);

  const analytics = buildAnalytics(snapshot, upcomingContests);
  const { answer, modelUsed, isFallback } = await geminiService.chatWithMentor({
    analytics,
    latestReport,
    history,
    question,
  });

  const messages = await appendChatMessages(user._id, [
    { role: 'user', content: question, createdAt: new Date() },
    { role: 'assistant', content: answer, createdAt: new Date() },
  ]);

  return { answer, modelUsed, isFallback: Boolean(isFallback), messages };
}

module.exports = {
  getOverview,
  syncHandlesAndHistory,
  importManualHistory,
  loadSimulatedDemo,
  clearSimulatedDemo,
  generateAndStoreReport,
  toggleReportTask,
  listReports,
  getChatMessages,
  askMentor,
  buildReportComparison,
};
