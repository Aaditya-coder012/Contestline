import { api } from './apiClient.js';

export const fetchAssistantHistory = () => api.get('/ai-assistant/history');
export const sendAssistantMessage = ({ message, pageContext }) =>
  api.post('/ai-assistant/chat', { message, pageContext });
export const clearAssistantHistory = () => api.del('/ai-assistant/history');
