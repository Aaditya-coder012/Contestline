import { api } from './apiClient.js';

export const fetchAnalystOverview = (range = 'all') =>
  api.get('/ai-analyst/overview', { params: { range } });
export const fetchPlatformStats = () => api.get('/ai-analyst/platforms');
export const fetchTopicAnalysis = () => api.get('/ai-analyst/topics');
export const fetchStrengthsWeaknesses = () => api.get('/ai-analyst/strengths-weaknesses');
export const fetchDifficultyStats = () => api.get('/ai-analyst/difficulty');
export const fetchTrends = (range = 'all') => api.get('/ai-analyst/trends', { params: { range } });
export const fetchRecommendations = () => api.get('/ai-analyst/recommendations');
export const fetchRoadmap = () => api.get('/ai-analyst/roadmap');
export const fetchReportHistory = () => api.get('/ai-analyst/report-history');
export const fetchMentorChat = () => api.get('/ai-analyst/chat');

export const syncAnalystHistory = (handles) =>
  api.post('/ai-analyst/sync-history', { allowOfflineFallback: true, ...handles });
export const importAnalystHistory = (payload) => api.post('/ai-analyst/import', payload);
export const loadDemoAnalystData = () => api.post('/ai-analyst/load-demo', {});
export const clearDemoAnalystData = () => api.post('/ai-analyst/clear-demo', {});
export const generateAnalystReport = ({ dailyMinutes = 90, force = false } = {}) =>
  api.post('/ai-analyst/generate-report', { dailyMinutes, force });
export const toggleStudyPlanTask = (reportId, taskId, completed) =>
  api.patch(`/ai-analyst/reports/${reportId}/tasks`, { taskId, completed });
export const sendMentorQuestion = (question) => api.post('/ai-analyst/chat', { question });
