import { useCallback, useEffect, useState } from 'react';
import {
  clearDemoAnalystData,
  fetchAnalystOverview,
  fetchMentorChat,
  fetchReportHistory,
  generateAnalystReport,
  importAnalystHistory,
  loadDemoAnalystData,
  sendMentorQuestion,
  syncAnalystHistory,
  toggleStudyPlanTask,
} from '../services/analystService.js';
import {
  buildClientOfflineMentorReply,
  buildClientOfflineReport,
  buildClientSimulatedOverview,
} from '../utils/offlineFallbackClient.js';

function applyStudyPlanTaskToggle(report, { taskId, completed, updatedPlan }) {
  if (!report) return report;
  if (updatedPlan) {
    return {
      ...report,
      aiReport: {
        ...report.aiReport,
        studyPlan: updatedPlan,
      },
    };
  }
  const studyPlan = report.aiReport?.studyPlan;
  if (!studyPlan) return report;

  const nextPlan = {};
  const nowIso = new Date().toISOString();
  for (const key of ['7Days', '14Days', '30Days']) {
    nextPlan[key] = (studyPlan[key] || []).map((step) =>
      step.taskId === taskId
        ? { ...step, completed: Boolean(completed), completedAt: completed ? nowIso : null }
        : step
    );
  }
  return {
    ...report,
    aiReport: {
      ...report.aiReport,
      studyPlan: nextPlan,
    },
  };
}

export function useAnalyst() {
  const [overview, setOverview] = useState(null);
  const [reports, setReports] = useState([]);
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [syncing, setSyncing] = useState(false);
  const [importing, setImporting] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [chatBusy, setChatBusy] = useState(false);
  const [offlineMode, setOfflineMode] = useState(false);
  const [timeRange, setTimeRange] = useState('all');
  const [actionError, setActionError] = useState(null);
  const [actionNotice, setActionNotice] = useState(null);

  const loadAll = useCallback(async (signal) => {
    setLoading(true);
    setError(null);
    try {
      const [ovRes, repRes, chatRes] = await Promise.all([
        fetchAnalystOverview(),
        fetchReportHistory().catch(() => ({ data: { reports: [] } })),
        fetchMentorChat().catch(() => ({ data: { messages: [] } })),
      ]);
      if (signal?.aborted) return;
      setOfflineMode(false);
      setOverview(ovRes.data);
      setReports(repRes.data?.reports || []);
      setMessages(chatRes.data?.messages || []);
    } catch (err) {
      if (err.name === 'AbortError') return;
      if (err.code === 'NETWORK_ERROR') {
        const simOverview = buildClientSimulatedOverview();
        setOfflineMode(true);
        setOverview(simOverview);
        setReports([]);
        setMessages([]);
        setActionNotice('Server unreachable — running in Offline Simulation Mode with sample multi-platform stats.');
      } else {
        setError(err.message || 'Could not load AI Performance Analyst.');
      }
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const ctrl = new AbortController();
    loadAll(ctrl.signal);
    return () => ctrl.abort();
  }, [loadAll]);

  const syncHandles = useCallback(async (handles) => {
    setSyncing(true);
    setActionError(null);
    setActionNotice(null);
    try {
      const res = await syncAnalystHistory(handles);
      setOfflineMode(false);
      setOverview(res.data);
      if (res.data?.analytics?.isSimulated) {
        setActionNotice('Live platform endpoints returned no reachable history — loaded simulated offline stats.');
      } else {
        setActionNotice('Synced competitive programming history and recalculated analytics.');
      }
      return res.data;
    } catch (err) {
      if (err.code === 'NETWORK_ERROR') {
        const simOverview = buildClientSimulatedOverview();
        setOfflineMode(true);
        setOverview(simOverview);
        setActionNotice('Offline connection detected — loaded simulated competitive programming stats.');
        return simOverview;
      }
      setActionError(err.message || 'Failed to sync platform handles.');
      throw err;
    } finally {
      setSyncing(false);
    }
  }, []);

  const loadDemo = useCallback(async () => {
    setSyncing(true);
    setActionError(null);
    setActionNotice(null);
    try {
      const res = await loadDemoAnalystData();
      setOfflineMode(false);
      setOverview(res.data);
      setActionNotice('Loaded simulated offline multi-platform dataset across 35 DSA topics.');
      return res.data;
    } catch (err) {
      if (err.code === 'NETWORK_ERROR') {
        const simOverview = buildClientSimulatedOverview();
        setOfflineMode(true);
        setOverview(simOverview);
        setActionNotice('Loaded local offline simulated dataset.');
        return simOverview;
      }
      setActionError(err.message || 'Could not load simulated dataset.');
      throw err;
    } finally {
      setSyncing(false);
    }
  }, []);

  const clearDemo = useCallback(async () => {
    setSyncing(true);
    setActionError(null);
    setActionNotice(null);
    try {
      const res = await clearDemoAnalystData();
      setOfflineMode(false);
      setOverview(res.data);
      setReports([]);
      setActionNotice('Cleared simulated dataset. Enter live handles or import CSV/JSON anytime.');
      return res.data;
    } catch (err) {
      if (err.code === 'NETWORK_ERROR') {
        setReports([]);
        setMessages([]);
        setOverview((prev) =>
          prev
            ? {
                ...prev,
                handles: { codeforces: '', leetcode: '', codechef: '' },
                latestReport: null,
                reportStale: false,
                comparison: null,
                reportCount: 0,
                analytics: {
                  ...prev.analytics,
                  isSimulated: false,
                  dataAvailability: {
                    hasAnyData: false,
                    hasContestData: false,
                    hasProblemData: false,
                    hasAttemptVerdictData: false,
                    hasLeetCodeTagAggregates: false,
                    hasProfileTotals: false,
                    hasActivityTrendData: false,
                  },
                  overall: {
                    totalContests: 0,
                    totalProblemsAttempted: 0,
                    totalProblemsSolved: 0,
                    totalSubmissions: null,
                    acceptedSubmissions: null,
                    unsuccessfulSubmissions: null,
                    overallAcceptanceRate: null,
                    overallSuccessRate: null,
                    averageProblemsSolvedPerContest: null,
                    consistency: { label: 'Insufficient Data', stdDev: null, positiveRate: null },
                    practiceConsistency: { totalActiveDays: 0, totalActiveWeeks: 0, activeDaysLast30d: 0 },
                    highestDifficultySolved: { summary: null },
                    mostPracticedTopic: null,
                    recentVsHistorical: { accuracyTrend: 'Insufficient Data' },
                    latestRatings: {},
                  },
                  platformStatus: {},
                  platformBreakdown: [],
                  ratingProgression: [],
                  acceptanceOverTime: [],
                  trendsByRange: {},
                  difficultyAnalysis: [],
                  difficultyTransition: null,
                  comfortableDifficulty: null,
                  topics: [],
                  strengths: [],
                  weaknesses: [],
                  notPracticedTopics: [],
                  recommendedProblems: [],
                  problemSolvingAnalysis: {
                    verdictTotals: {},
                    multiAttemptProblems: 0,
                    slowSolveCount: 0,
                    observedBehavior: [],
                    possibleExplanations: [],
                  },
                },
              }
            : prev
        );
        setActionNotice('Cleared local simulated dataset.');
        return null;
      }
      setActionError(err.message || 'Could not clear simulated dataset.');
      throw err;
    } finally {
      setSyncing(false);
    }
  }, []);

  const importHistory = useCallback(async (payload) => {
    setImporting(true);
    setActionError(null);
    setActionNotice(null);
    try {
      const res = await importAnalystHistory(payload);
      setOfflineMode(false);
      setOverview(res.data);
      setActionNotice('Imported manual contest/problem history and updated metrics.');
      return res.data;
    } catch (err) {
      setActionError(err.message || 'Failed to import history.');
      throw err;
    } finally {
      setImporting(false);
    }
  }, []);

  const generateReport = useCallback(
    async ({ dailyMinutes = 90, force = false } = {}) => {
      setGenerating(true);
      setActionError(null);
      setActionNotice(null);
      try {
        if (offlineMode) {
          const report = buildClientOfflineReport({ analytics: overview?.analytics, dailyMinutes });
          setOverview((prev) => (prev ? { ...prev, latestReport: report, reportStale: false } : prev));
          setReports((prev) => [report, ...prev]);
          setActionNotice('Generated offline performance report & roadmap.');
          return { report, cached: false };
        }
        const res = await generateAnalystReport({ dailyMinutes, force });
        const { report, cached, comparison } = res.data;
        setOverview((prev) =>
          prev ? { ...prev, latestReport: report, reportStale: false, comparison: comparison || prev.comparison } : prev
        );
        const repRes = await fetchReportHistory().catch(() => null);
        if (repRes?.data?.reports) setReports(repRes.data.reports);
        if (report?.isFallback) {
          setActionNotice('Generated a deterministic offline performance report & roadmap from your metrics.');
        } else {
          setActionNotice(
            cached
              ? 'Loaded existing up-to-date AI report for your current data.'
              : 'Generated and saved a new AI Performance Report.'
          );
        }
        return res.data;
      } catch (err) {
        if (err.code === 'NETWORK_ERROR' && overview?.analytics?.dataAvailability?.hasAnyData) {
          const report = buildClientOfflineReport({ analytics: overview.analytics, dailyMinutes });
          setOfflineMode(true);
          setOverview((prev) => (prev ? { ...prev, latestReport: report, reportStale: false } : prev));
          setReports((prev) => [report, ...prev]);
          setActionNotice('Network offline — generated deterministic client-side report.');
          return { report, cached: false };
        }
        setActionError(err.message || 'Could not generate AI report.');
        throw err;
      } finally {
        setGenerating(false);
      }
    },
    [offlineMode, overview?.analytics]
  );

  const toggleTask = useCallback(
    async (reportId, taskId, completed) => {
      setActionError(null);
      if (offlineMode || !reportId || String(reportId).startsWith('offline-report-')) {
        setOverview((prev) =>
          prev ? { ...prev, latestReport: applyStudyPlanTaskToggle(prev.latestReport, { taskId, completed }) } : prev
        );
        setReports((prev) =>
          prev.map((r) => (r._id === reportId ? applyStudyPlanTaskToggle(r, { taskId, completed }) : r))
        );
        return;
      }
      try {
        const res = await toggleStudyPlanTask(reportId, { taskId, completed });
        const updatedPlan = res.data?.report?.aiReport?.studyPlan || res.data?.studyPlan;
        setOverview((prev) =>
          prev
            ? { ...prev, latestReport: applyStudyPlanTaskToggle(prev.latestReport, { taskId, completed, updatedPlan }) }
            : prev
        );
        setReports((prev) =>
          prev.map((r) => (r._id === reportId ? applyStudyPlanTaskToggle(r, { taskId, completed, updatedPlan }) : r))
        );
      } catch (err) {
        if (err.code === 'NETWORK_ERROR') {
          setOverview((prev) =>
            prev ? { ...prev, latestReport: applyStudyPlanTaskToggle(prev.latestReport, { taskId, completed }) } : prev
          );
          return;
        }
        setActionError(err.message || 'Could not update study task status.');
      }
    },
    [offlineMode]
  );

  const askMentor = useCallback(
    async (question) => {
      setChatBusy(true);
      setActionError(null);
      try {
        if (offlineMode) {
          const answer = buildClientOfflineMentorReply({
            analytics: overview?.analytics,
            latestReport: overview?.latestReport,
            question,
          });
          const next = [
            ...messages,
            { role: 'user', content: question, createdAt: new Date().toISOString() },
            { role: 'assistant', content: answer, isFallback: true, createdAt: new Date().toISOString() },
          ];
          setMessages(next);
          return { answer, isFallback: true, messages: next };
        }
        const res = await sendMentorQuestion(question);
        setMessages(res.data?.messages || []);
        return res.data;
      } catch (err) {
        if (err.code === 'NETWORK_ERROR') {
          const answer = buildClientOfflineMentorReply({
            analytics: overview?.analytics,
            latestReport: overview?.latestReport,
            question,
          });
          setOfflineMode(true);
          const next = [
            ...messages,
            { role: 'user', content: question, createdAt: new Date().toISOString() },
            { role: 'assistant', content: answer, isFallback: true, createdAt: new Date().toISOString() },
          ];
          setMessages(next);
          return { answer, isFallback: true, messages: next };
        }
        setActionError(err.message || 'Contestline AI Mentor could not reply right now.');
        throw err;
      } finally {
        setChatBusy(false);
      }
    },
    [offlineMode, overview?.analytics, overview?.latestReport, messages]
  );

  return {
    overview,
    reports,
    messages,
    loading,
    error,
    syncing,
    importing,
    generating,
    chatBusy,
    offlineMode,
    timeRange,
    setTimeRange,
    actionError,
    actionNotice,
    reload: () => loadAll(),
    syncHandles,
    loadDemo,
    clearDemo,
    importHistory,
    generateReport,
    toggleTask,
    askMentor,
  };
}
