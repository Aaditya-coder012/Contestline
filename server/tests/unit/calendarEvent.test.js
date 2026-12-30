const { buildEventBody } = require('../../src/services/calendar/calendarEventService');
const { toCalendarError, createCalendarClient } = require('../../src/services/calendar/calendarService');
const { encrypt } = require('../../src/utils/crypto');

const contest = { _id: 'abc', platform: 'codeforces', title: 'Round 1', url: 'https://codeforces.com/contests/1', startTime: new Date('2026-12-12T14:35:00Z'), endTime: new Date('2026-12-12T16:35:00Z'), status: 'scheduled' };

describe('calendar event body', () => {
  test('contains title, platform, url, exact UTC instants and a one-hour reminder', () => {
    const b = buildEventBody(contest);
    expect(b.summary).toBe('Codeforces: Round 1');
    expect(b.description).toContain('https://codeforces.com/contests/1');
    expect(b.description).toContain('Contestline');
    expect(b.start).toEqual({ dateTime: '2026-12-12T14:35:00.000Z', timeZone: 'UTC' });
    expect(b.end.dateTime).toBe('2026-12-12T16:35:00.000Z');
    expect(b.reminders).toEqual({ useDefault: false, overrides: [{ method: 'popup', minutes: 60 }] });
    expect(b.status).toBe('confirmed');
  });
  test('cancelled contests are clearly marked but kept', () => {
    const b = buildEventBody({ ...contest, status: 'cancelled' });
    expect(b.summary).toMatch(/^\[Cancelled\]/);
    expect(b.description).toMatch(/CANCELLED/);
  });
  test('omits source when contest url is invalid or missing', () => {
    const b = buildEventBody({ ...contest, url: 'not-a-valid-url' });
    expect(b.source).toBeUndefined();
    expect(b.description).not.toContain('Contest page:');
  });
});

describe('google error classification', () => {
  test.each([
    [{ message: 'invalid_grant' }, 'auth'], [{ code: 401 }, 'auth'], [{ code: 404 }, 'not_found'], [{ code: 410 }, 'not_found'],
    [{ code: 409 }, 'conflict'], [{ code: 429 }, 'rate_limit'], [{ code: 503 }, 'transient'], [{ code: 400 }, 'other'],
  ])('%j -> %s', (err, kind) => expect(toCalendarError(err).kind).toBe(kind));
  test('auth errors tell the user to reconnect', () => {
    const e = toCalendarError({ response: { data: { error: 'invalid_grant' } } });
    expect(e.code).toBe('CALENDAR_REAUTH_REQUIRED');
    expect(e.status).toBe(403);
  });
  test('recognizes disabled Calendar API and insufficient scope errors', () => {
    const disabled = toCalendarError({
      response: { status: 403, data: { error: { message: 'Google Calendar API has not been used in project 123 before or it is disabled.', errors: [{ reason: 'accessNotConfigured' }] } } },
    });
    expect(disabled.code).toBe('CALENDAR_API_DISABLED');
    expect(disabled.kind).toBe('other');

    const badScope = toCalendarError({
      response: { status: 403, data: { error: { message: 'Request had insufficient authentication scopes.', status: 'PERMISSION_DENIED', errors: [{ reason: 'ACCESS_TOKEN_SCOPE_INSUFFICIENT' }] } } },
    });
    expect(badScope.code).toBe('CALENDAR_REAUTH_REQUIRED');
    expect(badScope.kind).toBe('auth');
  });
});

describe('persistent calendar credentials', () => {
  test('uses unexpired stored encryptedAccessToken without requiring a fresh request token', async () => {
    const user = {
      calendar: {
        connected: true,
        encryptedAccessToken: encrypt('saved-access-token'),
        accessTokenExpiresAt: new Date(Date.now() + 30 * 60 * 1000),
      },
    };
    const client = await createCalendarClient(user, null);
    expect(client).toMatchObject({
      insert: expect.any(Function),
      update: expect.any(Function),
      get: expect.any(Function),
      remove: expect.any(Function),
    });
  });

  test('rejects expired stored encryptedAccessToken with CALENDAR_REAUTH_REQUIRED', async () => {
    const user = {
      calendar: {
        connected: true,
        encryptedAccessToken: encrypt('stale-access-token'),
        accessTokenExpiresAt: new Date(Date.now() - 60 * 1000),
      },
    };
    await expect(createCalendarClient(user, null)).rejects.toMatchObject({
      status: 403,
      code: 'CALENDAR_REAUTH_REQUIRED',
    });
  });

  test('converts undecryptable stored access token into CALENDAR_REAUTH_REQUIRED', async () => {
    const user = {
      calendar: {
        connected: true,
        encryptedAccessToken: 'corrupted-ciphertext',
        accessTokenExpiresAt: new Date(Date.now() + 30 * 60 * 1000),
      },
    };
    await expect(createCalendarClient(user, null)).rejects.toMatchObject({
      status: 403,
      code: 'CALENDAR_REAUTH_REQUIRED',
    });
  });

  test('converts undecryptable stored refresh token into CALENDAR_REAUTH_REQUIRED with clearRefreshToken flag', async () => {
    const prevId = process.env.GOOGLE_CLIENT_ID;
    const prevSecret = process.env.GOOGLE_CLIENT_SECRET;
    process.env.GOOGLE_CLIENT_ID = 'test-client-id';
    process.env.GOOGLE_CLIENT_SECRET = 'test-client-secret';
    try {
      let isolatedCreate;
      jest.isolateModules(() => {
        isolatedCreate = require('../../src/services/calendar/calendarService').createCalendarClient;
      });
      const user = {
        calendar: {
          connected: true,
          encryptedRefreshToken: 'corrupted-refresh-ciphertext',
        },
      };
      await expect(isolatedCreate(user, null)).rejects.toMatchObject({
        status: 403,
        code: 'CALENDAR_REAUTH_REQUIRED',
        clearRefreshToken: true,
      });
    } finally {
      if (prevId === undefined) delete process.env.GOOGLE_CLIENT_ID;
      else process.env.GOOGLE_CLIENT_ID = prevId;
      if (prevSecret === undefined) delete process.env.GOOGLE_CLIENT_SECRET;
      else process.env.GOOGLE_CLIENT_SECRET = prevSecret;
    }
  });

  test('prefers valid stored refresh token even if a request access token is passed', async () => {
    const prevId = process.env.GOOGLE_CLIENT_ID;
    const prevSecret = process.env.GOOGLE_CLIENT_SECRET;
    process.env.GOOGLE_CLIENT_ID = 'test-client-id';
    process.env.GOOGLE_CLIENT_SECRET = 'test-client-secret';
    try {
      let isolatedCreate;
      let isolatedEncrypt;
      let setCredentialsSpy;
      jest.isolateModules(() => {
        const calendarPkg = require('@googleapis/calendar');
        const origOAuth2 = calendarPkg.auth.OAuth2;
        setCredentialsSpy = jest.fn();
        jest.spyOn(calendarPkg.auth, 'OAuth2').mockImplementation((...args) => {
          const instance = new origOAuth2(...args);
          instance.setCredentials = setCredentialsSpy;
          return instance;
        });
        isolatedEncrypt = require('../../src/utils/crypto').encrypt;
        isolatedCreate = require('../../src/services/calendar/calendarService').createCalendarClient;
      });
      const user = {
        calendar: {
          connected: true,
          encryptedRefreshToken: isolatedEncrypt('saved-refresh-token'),
        },
      };
      const client = await isolatedCreate(user, 'possibly-stale-browser-token');
      expect(client).toMatchObject({
        insert: expect.any(Function),
        update: expect.any(Function),
        get: expect.any(Function),
        remove: expect.any(Function),
      });
      expect(setCredentialsSpy).toHaveBeenCalledWith({ refresh_token: 'saved-refresh-token' });
    } finally {
      jest.restoreAllMocks();
      if (prevId === undefined) delete process.env.GOOGLE_CLIENT_ID;
      else process.env.GOOGLE_CLIENT_ID = prevId;
      if (prevSecret === undefined) delete process.env.GOOGLE_CLIENT_SECRET;
      else process.env.GOOGLE_CLIENT_SECRET = prevSecret;
    }
  });
});
