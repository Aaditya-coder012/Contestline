process.env.NODE_ENV = 'test';
const request = require('supertest');
const { createApp } = require('../../src/app');
const { buildPrepContext, buildDeterministicPrepPlan, mapGeminiError } = require('../../src/services/contest/contestPrepService');

const app = createApp();
const csrf = { 'X-Requested-With': 'contestline' };

describe('AI Contest Prep route guards & helpers', () => {
  test('POST /api/contests/:id/prep enforces CSRF and authentication', async () => {
    const id = '507f1f77bcf86cd799439011';
    expect((await request(app).post(`/api/contests/${id}/prep`).send({})).status).toBe(403);
    expect((await request(app).post(`/api/contests/${id}/prep`).set(csrf).send({})).status).toBe(401);
  });

  test('buildPrepContext grounds difficulty tier, duration, tags, and weak topics', () => {
    const contest = {
      title: 'Codeforces Round 999 (Div. 2)',
      platform: 'codeforces',
      duration: 7200,
      startTime: new Date('2026-12-30T14:35:00Z'),
    };
    const ctx = buildPrepContext({
      contest,
      focusTags: ['Dynamic Programming', 'Graphs'],
      experienceLevel: 'intermediate',
      timeAvailable: '2h',
      weakTopics: ['Segment Trees'],
    });
    expect(ctx.contest).toMatchObject({
      title: 'Codeforces Round 999 (Div. 2)',
      platform: 'Codeforces',
      difficultyTier: 'Intermediate',
      durationMinutes: 120,
    });
    expect(ctx.learner).toMatchObject({
      experienceLevel: 'intermediate',
      timeAvailable: '2h',
      requestedTags: ['Dynamic Programming', 'Graphs'],
      weakTopicsFromHistory: ['Segment Trees'],
    });

    const plan = buildDeterministicPrepPlan(ctx);
    expect(plan.recommendedTopics.length).toBeGreaterThanOrEqual(3);
    expect(plan.recommendedTopics[0].topic).toBe('Segment Trees');
    expect(plan.recommendedTopics[0].priority).toBe('High');
    expect(plan.timePlan.length).toBeGreaterThanOrEqual(3);
    expect(plan.contestStrategy.length).toBeGreaterThanOrEqual(3);
  });

  test('mapGeminiError propagates actionable status codes without masking errors', () => {
    expect(mapGeminiError({ status: 403, message: 'PERMISSION_DENIED' }).status).toBe(403);
    expect(mapGeminiError({ status: 400, message: 'API_KEY_INVALID' }).status).toBe(400);
    expect(mapGeminiError({ status: 429, message: 'RESOURCE_EXHAUSTED' }).status).toBe(429);
    expect(mapGeminiError({ status: 500, message: 'boom' }).status).toBe(502);
  });
});
