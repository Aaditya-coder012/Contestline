import { api, apiUrl } from './apiClient.js';
import { getCalendarAccessToken } from './firebaseAuth.js';

const tokenBody = (explicitToken) => {
  const token = explicitToken || getCalendarAccessToken();
  return token ? { googleAccessToken: token } : undefined;
};

export const calendarConnectUrl = () => apiUrl('/calendar/connect');
export const markCalendarConnected = async (accessToken) =>
  (await api.post('/calendar/connected', tokenBody(accessToken))).data.user;
export const disconnectCalendar = async () =>
  (await api.del('/calendar/connection')).data.user;
export const autoSyncCalendar = async () =>
  (await api.post('/calendar/auto-sync', tokenBody())).data;
export const syncContest = async (contestId) =>
  (await api.post(`/calendar/sync/${contestId}`, tokenBody())).data;
export const removeEvent = async (contestId) =>
  (await api.del(`/calendar/event/${contestId}`, { body: tokenBody() })).data;
