// API tests that do not need MongoDB: auth guard, CSRF, validation, sanitization, error shape.
process.env.NODE_ENV = 'test';
const request = require('supertest');
const { createApp } = require('../../src/app');

const app = createApp();
const csrf = { 'X-Requested-With': 'contestline' };

describe('API (no database)', () => {
  test('health reports degraded when DB is down', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(503);
    expect(res.body.status).toBe('degraded');
  });
  test('GET /api/platforms is public', async () => {
    const res = await request(app).get('/api/platforms');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ success: true });
    expect(res.body.data.platforms.map((p) => p.id)).toEqual(['codeforces', 'leetcode', 'codechef', 'atcoder']);
  });
  test('GET /api/auth/me requires a session', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
    expect(res.body).toEqual({ success: false, error: { code: 'UNAUTHENTICATED', message: 'Authentication required' } });
  });
  test.each([
    ['put', '/api/users/platforms'],
    ['post', '/api/calendar/sync/507f1f77bcf86cd799439011'],
    ['delete', '/api/calendar/event/507f1f77bcf86cd799439011'],
    ['delete', '/api/calendar/connection'],
  ])('protected %s %s -> 401', async (m, url) => {
    expect((await request(app)[m](url).set(csrf).send({ platforms: ['codeforces'] })).status).toBe(401);
  });
  test('state-changing requests without CSRF header are rejected', async () => {
    const res = await request(app).post('/api/auth/logout');
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('CSRF_REJECTED');
  });
  test('foreign Origin is rejected', async () => {
    expect((await request(app).post('/api/auth/logout').set(csrf).set('Origin', 'https://evil.example')).status).toBe(403);
  });
  test('logout works with CSRF header even when logged out', async () => {
    expect((await request(app).post('/api/auth/logout').set(csrf)).body).toMatchObject({ success: true });
  });
  test.each([
    ['/api/contests?status=nope'], ['/api/contests?limit=1000'], ['/api/contests?platform=evilsite'], ['/api/contests?from=yesterday'],
    ['/api/contests?q[$ne]=x'], ['/api/contests/not-an-id'],
  ])('invalid input %s -> 400', async (url) => {
    const res = await request(app).get(url);
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });
  test('operator injection in body is rejected', async () => {
    expect((await request(app).post('/api/auth/logout').set(csrf).send({ a: { $gt: '' } })).status).toBe(400);
  });
  test('prototype-pollution keys in body are rejected', async () => {
    const res = await request(app)
      .post('/api/auth/logout')
      .set(csrf)
      .set('Content-Type', 'application/json')
      .send('{"__proto__":{"polluted":true}}');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_INPUT');
  });
  test('malformed JSON -> 400 without leaking internals', async () => {
    const res = await request(app).post('/api/auth/logout').set(csrf).set('Content-Type', 'application/json').send('{bad');
    expect(res.status).toBe(400);
    expect(JSON.stringify(res.body)).not.toMatch(/at .*\.js/);
  });
  test('unknown route -> 404 envelope', async () => {
    const res = await request(app).get('/api/nope');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
  test('Google sign-in without configuration is a clean 503 redirect-free error', async () => {
    const res = await request(app).get('/api/auth/google');
    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe('GOOGLE_NOT_CONFIGURED');
  });
  test('security headers are present', async () => {
    const res = await request(app).get('/api/platforms');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });
  test('importHistorySchema accepts atcoder and reportIdParamsSchema rejects invalid chars', () => {
    const { importHistorySchema, reportIdParamsSchema } = require('../../src/validators/analystValidator');
    expect(() =>
      importHistorySchema.parse({
        format: 'json',
        contests: [{ platform: 'atcoder', name: 'ABC 400' }],
        problems: [{ platform: 'atcoder', name: 'Grid Walk', solved: true }],
      })
    ).not.toThrow();
    expect(reportIdParamsSchema.safeParse({ reportId: 'report_123-abc' }).success).toBe(true);
    expect(reportIdParamsSchema.safeParse({ reportId: '../bad' }).success).toBe(false);
  });
  test('logger redacts auth codes while keeping error codes visible', () => {
    const prevLevel = process.env.LOG_LEVEL;
    process.env.LOG_LEVEL = 'info';
    const chunks = [];
    const spy = jest.spyOn(process.stderr, 'write').mockImplementation((chunk) => { chunks.push(chunk); return true; });
    try {
      const logger = require('../../src/config/logger');
      logger.warn('test', { code: 'AI_RATE_LIMITED', auth_code: 'secret-code', oauthCode: 'secret-oauth' });
      const entry = JSON.parse(chunks.join(''));
      expect(entry.code).toBe('AI_RATE_LIMITED');
      expect(entry.auth_code).toBe('[REDACTED]');
      expect(entry.oauthCode).toBe('[REDACTED]');
    } finally {
      spy.mockRestore();
      if (prevLevel === undefined) delete process.env.LOG_LEVEL;
      else process.env.LOG_LEVEL = prevLevel;
    }
  });
  test('health returns 200 ok in in-memory mode when MONGODB_URI is unset', async () => {
    const prevMongo = process.env.MONGODB_URI;
    process.env.MONGODB_URI = '';
    let inMemApp;
    jest.isolateModules(() => {
      inMemApp = require('../../src/app').createApp();
    });
    try {
      const res = await request(inMemApp).get('/health');
      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({ status: 'ok', db: 'in-memory' });
    } finally {
      if (prevMongo === undefined) delete process.env.MONGODB_URI;
      else process.env.MONGODB_URI = prevMongo;
    }
  });
  test('markConnected rejects invalid Google access token when tokeninfo returns 401', async () => {
    const fetchSpy = jest.spyOn(global, 'fetch').mockResolvedValue({ ok: false, status: 401 });
    try {
      const { markConnected } = require('../../src/controllers/calendarController');
      const next = jest.fn();
      await markConnected({ googleAccessToken: 'bad-token', user: { _id: 'u1' } }, {}, next);
      expect(next).toHaveBeenCalledTimes(1);
      expect(next.mock.calls[0][0].status).toBe(403);
      expect(next.mock.calls[0][0].code).toBe('CALENDAR_SCOPE_MISSING');
    } finally {
      fetchSpy.mockRestore();
    }
  });
  test('connectDatabase logs a warning (not error) on initial unreachable MongoDB', async () => {
    const mongoose = require('mongoose');
    const prevLevel = process.env.LOG_LEVEL;
    process.env.LOG_LEVEL = 'warn';
    const chunks = [];
    const stderrSpy = jest.spyOn(process.stderr, 'write').mockImplementation((c) => { chunks.push(c); return true; });
    const connectSpy = jest.spyOn(mongoose, 'connect').mockImplementationOnce(async () => {
      mongoose.connection.emit('error', new Error('connect ECONNREFUSED 127.0.0.1:27017'));
      throw new Error('connect ECONNREFUSED 127.0.0.1:27017');
    });
    try {
      const { connectDatabase } = require('../../src/config/database');
      const result = await connectDatabase('mongodb://127.0.0.1:27017/test');
      expect(result).toBeNull();
      const logs = chunks.join('').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l));
      expect(logs.some((l) => l.level === 'error')).toBe(false);
      expect(logs.some((l) => l.level === 'warn')).toBe(true);
    } finally {
      connectSpy.mockRestore();
      stderrSpy.mockRestore();
      if (prevLevel === undefined) delete process.env.LOG_LEVEL;
      else process.env.LOG_LEVEL = prevLevel;
    }
  });
});
