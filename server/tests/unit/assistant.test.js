process.env.NODE_ENV = 'test';
const request = require('supertest');
const { createApp } = require('../../src/app');
const assistantService = require('../../src/services/assistant/assistantService');
const analystReportService = require('../../src/services/analyst/analystReportService');
const memoryStore = require('../../src/services/fallback/memoryStore');

const app = createApp();
const csrf = { 'X-Requested-With': 'contestline' };

describe('Floating AI Assistant Routes & Security', () => {
  test('unauthenticated endpoints return 401 and missing CSRF on POST/DELETE returns 403', async () => {
    expect((await request(app).get('/api/ai-assistant/history')).status).toBe(401);
    expect((await request(app).post('/api/ai-assistant/chat').set(csrf).send({ message: 'Hi' })).status).toBe(401);
    expect((await request(app).delete('/api/ai-assistant/history').set(csrf)).status).toBe(401);

    // Without CSRF header, mutation is rejected cleanly with 403 before auth handler
    expect((await request(app).post('/api/ai-assistant/chat').send({ message: 'Hi' })).status).toBe(403);
    expect((await request(app).delete('/api/ai-assistant/history')).status).toBe(403);
  });
});

describe('Floating AI Assistant Service & Grounded Offline Answers', () => {
  test('answers exact topic stats, never invents email reminders, strips secrets from context, and isolates user history', async () => {
    const userA = memoryStore.findOrCreateUser({
      sub: 'assistant-sub-a',
      email: 'private-a@example.com',
      name: 'Alice',
    });
    userA.calendar = { connected: true, refreshTokenEnc: 'super-secret-enc-token' };

    const userB = memoryStore.findOrCreateUser({
      sub: 'assistant-sub-b',
      email: 'private-b@example.com',
      name: 'Bob',
    });

    await analystReportService.loadSimulatedDemo(userA);
    const overviewA = await analystReportService.getOverview(userA._id, userA);

    const compact = assistantService.buildCompactContext(userA, overviewA, { path: '/analyst' });
    const serialized = JSON.stringify(compact);
    expect(serialized).not.toContain('super-secret-enc-token');
    expect(serialized).not.toContain('private-a@example.com');
    expect(compact.accountPreferences.googleCalendarConnected).toBe(true);

    // 1. Personal topic count query
    const dpRes = await assistantService.chatWithAssistant({
      user: userA,
      message: 'How many Dynamic Programming problems have I solved?',
      pageContext: { path: '/analyst' },
    });
    expect(dpRes.reply).toMatch(/Dynamic Programming/i);
    expect(dpRes.reply).toMatch(/1 out of 5/);

    // 2. App support query (never invents SMTP email reminders)
    const emailRes = await assistantService.chatWithAssistant({
      user: userA,
      message: 'Why am I not receiving email notifications?',
      pageContext: { path: '/settings' },
    });
    expect(emailRes.reply).toMatch(/Google Calendar/i);
    expect(emailRes.reply).toMatch(/does not send standalone SMTP emails/i);

    // 3. Verified recommendations query
    const recRes = await assistantService.chatWithAssistant({
      user: userA,
      message: 'Recommend five problems based on my weaknesses.',
      pageContext: { path: '/analyst' },
    });
    expect(recRes.reply).toMatch(/https:\/\/(leetcode\.com|codeforces\.com)\//);

    // History persistence and multi-user isolation
    const histA = await assistantService.getHistory(userA._id);
    const histB = await assistantService.getHistory(userB._id);
    expect(histA).toHaveLength(6);
    expect(histB).toHaveLength(0);

    await assistantService.clearHistory(userA._id);
    expect(await assistantService.getHistory(userA._id)).toHaveLength(0);
  });
});
