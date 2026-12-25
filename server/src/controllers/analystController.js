const analystReportService = require('../services/analyst/analystReportService');
const { sendSuccess } = require('../utils/apiResponse');

exports.overview = async (req, res, next) => {
  try {
    const range = typeof req.query.range === 'string' ? req.query.range : 'all';
    const data = await analystReportService.getOverview(req.user._id, req.user, null, { range });
    return sendSuccess(res, data);
  } catch (err) {
    next(err);
  }
};

exports.platforms = async (req, res, next) => {
  try {
    const data = await analystReportService.getOverview(req.user._id, req.user);
    return sendSuccess(res, {
      platformBreakdown: data.analytics.platformBreakdown,
      platformStatus: data.analytics.platformStatus,
      latestRatings: data.analytics.overall.latestRatings,
    });
  } catch (err) {
    next(err);
  }
};

exports.topics = async (req, res, next) => {
  try {
    const data = await analystReportService.getOverview(req.user._id, req.user);
    return sendSuccess(res, {
      topics: data.analytics.topics,
      notPracticedTopics: data.analytics.notPracticedTopics,
      dataAvailability: data.analytics.dataAvailability,
      platformStatus: data.analytics.platformStatus,
    });
  } catch (err) {
    next(err);
  }
};

exports.strengthsWeaknesses = async (req, res, next) => {
  try {
    const data = await analystReportService.getOverview(req.user._id, req.user);
    return sendSuccess(res, {
      strengths: data.analytics.strengths,
      weaknesses: data.analytics.weaknesses,
      notPracticedTopics: data.analytics.notPracticedTopics,
      problemSolvingAnalysis: data.analytics.problemSolvingAnalysis,
      difficultyAnalysis: data.analytics.difficultyAnalysis,
      comfortableDifficulty: data.analytics.comfortableDifficulty,
    });
  } catch (err) {
    next(err);
  }
};

exports.difficulty = async (req, res, next) => {
  try {
    const data = await analystReportService.getOverview(req.user._id, req.user);
    return sendSuccess(res, {
      difficultyAnalysis: data.analytics.difficultyAnalysis,
      difficultyTransition: data.analytics.difficultyTransition,
      comfortableDifficulty: data.analytics.comfortableDifficulty,
      highestDifficultySolved: data.analytics.overall.highestDifficultySolved,
      platformBreakdown: data.analytics.platformBreakdown,
    });
  } catch (err) {
    next(err);
  }
};

exports.trends = async (req, res, next) => {
  try {
    const range = typeof req.query.range === 'string' ? req.query.range : 'all';
    const data = await analystReportService.getOverview(req.user._id, req.user, null, { range });
    return sendSuccess(res, {
      range,
      trendsByRange: data.analytics.trendsByRange,
      ratingProgression: data.analytics.ratingProgression,
      acceptanceOverTime: data.analytics.acceptanceOverTime,
      practiceConsistency: data.analytics.overall.practiceConsistency,
      recentVsHistorical: data.analytics.overall.recentVsHistorical,
    });
  } catch (err) {
    next(err);
  }
};

exports.recommendations = async (req, res, next) => {
  try {
    const data = await analystReportService.getOverview(req.user._id, req.user);
    return sendSuccess(res, {
      recommendations: data.latestReport?.aiReport?.recommendations || [],
      priorityTopics: data.latestReport?.aiReport?.priorityTopics || [],
      recommendedProblems: data.analytics.recommendedProblems || [],
      nextContestFocus: data.latestReport?.aiReport?.nextContestFocus || null,
      upcomingContests: data.analytics.upcomingContests,
    });
  } catch (err) {
    next(err);
  }
};

exports.roadmap = async (req, res, next) => {
  try {
    const data = await analystReportService.getOverview(req.user._id, req.user);
    return sendSuccess(res, {
      studyPlan: data.latestReport?.aiReport?.studyPlan || null,
      dailyMinutes: data.latestReport?.dailyMinutes || 90,
      reportId: data.latestReport?._id || null,
      reportCreatedAt: data.latestReport?.createdAt || null,
    });
  } catch (err) {
    next(err);
  }
};

exports.toggleTask = async (req, res, next) => {
  try {
    const report = await analystReportService.toggleReportTask(
      req.user._id,
      req.params.reportId,
      req.validated.body.taskId,
      req.validated.body.completed
    );
    return sendSuccess(res, { report });
  } catch (err) {
    next(err);
  }
};

exports.syncHistory = async (req, res, next) => {
  try {
    const data = await analystReportService.syncHandlesAndHistory(req.user, req.validated.body);
    return sendSuccess(res, data);
  } catch (err) {
    next(err);
  }
};

exports.importHistory = async (req, res, next) => {
  try {
    const data = await analystReportService.importManualHistory(req.user, req.validated.body);
    return sendSuccess(res, data);
  } catch (err) {
    next(err);
  }
};

exports.loadDemo = async (req, res, next) => {
  try {
    const data = await analystReportService.loadSimulatedDemo(req.user);
    return sendSuccess(res, data);
  } catch (err) {
    next(err);
  }
};

exports.clearDemo = async (req, res, next) => {
  try {
    const data = await analystReportService.clearSimulatedDemo(req.user);
    return sendSuccess(res, data);
  } catch (err) {
    next(err);
  }
};

exports.generateReport = async (req, res, next) => {
  try {
    const data = await analystReportService.generateAndStoreReport(req.user, req.validated.body);
    return sendSuccess(res, data);
  } catch (err) {
    next(err);
  }
};

exports.reportHistory = async (req, res, next) => {
  try {
    const reports = await analystReportService.listReports(req.user._id, 20);
    return sendSuccess(res, {
      reports,
      latestComparison: reports.length >= 2 ? analystReportService.buildReportComparison(reports[0], reports[1]) : null,
    });
  } catch (err) {
    next(err);
  }
};

exports.getChat = async (req, res, next) => {
  try {
    const messages = await analystReportService.getChatMessages(req.user._id);
    return sendSuccess(res, { messages });
  } catch (err) {
    next(err);
  }
};

exports.chat = async (req, res, next) => {
  try {
    const result = await analystReportService.askMentor(req.user, req.validated.body.question);
    return sendSuccess(res, result);
  } catch (err) {
    next(err);
  }
};
