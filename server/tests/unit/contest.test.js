const { normalizeRecord, normalizePlatform } = require('../../src/services/contest/contestNormalizationService');
const { validateContest } = require('../../src/validators/contestValidator');
const { classifyRecords } = require('../../src/services/contest/contestRefreshService');
const { buildFilter, resolvePlatforms, summarizeActiveRows, inferContestDifficulty, summarizeMonthlyAchievement } = require('../../src/services/contest/contestService');
const { deriveStatus } = require('../../src/constants/contestStatus');
const page = require('../fixtures/clistPage.json');
const ClistAdapter = require('../../src/adapters/clist/ClistAdapter');

const raw = (i) => ClistAdapter.extractRecord(page.objects[i]);

describe('normalization', () => {
  test('platform mapping from hosts', () => {
    expect(normalizePlatform('codeforces.com')).toBe('codeforces');
    expect(normalizePlatform('www.codechef.com')).toBe('codechef');
    expect(normalizePlatform('https://leetcode.com/contest')).toBe('leetcode');
    expect(normalizePlatform('atcoder.jp')).toBe('atcoder');
    expect(normalizePlatform('topcoder.com')).toBeNull();
    expect(normalizePlatform('notcodeforces.com')).toBeNull();
  });
  test('canonical contest with derived duration', () => {
    const { contest } = normalizeRecord(raw(0));
    expect(contest).toMatchObject({ externalId: '1001', platform: 'codeforces', duration: 7200 });
    expect(contest.startTime.toISOString()).toBe('2026-12-12T14:35:00.000Z');
    expect(contest.contentHash).toHaveLength(64);
  });
  test('missing end time falls back to duration', () => {
    const { contest } = normalizeRecord(raw(2));
    expect(contest.endTime.toISOString()).toBe('2026-12-16T17:00:00.000Z');
    expect(contest.duration).toBe(9000);
  });
  test('AtCoder record normalizes cleanly, unknown platform is skipped, malformed is an error', () => {
    expect(normalizeRecord(raw(3)).contest).toMatchObject({ platform: 'atcoder', externalId: '1004', duration: 6000 });
    expect(normalizeRecord({ ...raw(3), resourceHost: 'topcoder.com' })).toEqual({ skipped: true, reason: 'unsupported_platform' });
    expect(normalizeRecord(raw(4)).error).toMatch(/invalid start/);
  });
  test('hash changes when time changes, not when unrelated', () => {
    const a = normalizeRecord(raw(0)).contest;
    const moved = normalizeRecord({ ...raw(0), start: '2026-12-12T15:35:00', end: '2026-12-12T17:35:00' }).contest;
    expect(moved.contentHash).not.toBe(a.contentHash);
    expect(normalizeRecord({ ...raw(0), duration: 1 }).contest.contentHash).toBe(a.contentHash);
  });
});

describe('validation', () => {
  const good = () => normalizeRecord(raw(0)).contest;
  test('accepts valid', () => expect(validateContest(good()).valid).toBe(true));
  test.each([
    ['bad url', { url: 'not a url' }], ['non-http url', { url: 'javascript:alert(1)' }], ['empty title', { title: '' }],
    ['end before start', { endTime: new Date('2020-01-01') }], ['bad platform', { platform: 'x' }], ['no id', { externalId: '' }],
  ])('rejects %s', (_, patch) => expect(validateContest({ ...good(), ...patch }).valid).toBe(false));
  test('broken fixture record never reaches validation', () => expect(normalizeRecord(raw(4)).contest).toBeUndefined());
});

describe('change detection', () => {
  const inc = normalizeRecord(raw(0)).contest;
  const key = `${inc.platform}:${inc.externalId}`;
  test('new', () => expect(classifyRecords(new Map(), [inc]).toInsert).toHaveLength(1));
  test('unchanged', () => expect(classifyRecords(new Map([[key, { ...inc, status: 'scheduled' }]]), [inc]).unchanged).toHaveLength(1));
  test('changed time -> update', () => {
    const r = classifyRecords(new Map([[key, { ...inc, contentHash: 'old', status: 'scheduled' }]]), [inc]);
    expect(r.toUpdate).toHaveLength(1);
  });
  test('reappearing cancelled contest is restored', () => {
    expect(classifyRecords(new Map([[key, { ...inc, status: 'cancelled' }]]), [inc]).toUpdate).toHaveLength(1);
  });
});

describe('contest query building', () => {
  const now = new Date('2026-12-12T00:00:00Z');
  test('status filters', () => {
    expect(buildFilter({ status: 'upcoming' }, now).startTime.$gt).toEqual(now);
    expect(buildFilter({ status: 'cancelled' }, now).status).toBe('cancelled');
    expect(buildFilter({ status: 'all' }, now)).toEqual({});
  });
  test('date range merges with status', () => {
    const f = buildFilter({ status: 'upcoming', from: '2026-12-13T00:00:00Z', to: '2026-12-14T00:00:00Z' }, now);
    expect(f.startTime).toMatchObject({ $gt: now, $gte: new Date('2026-12-13T00:00:00Z'), $lt: new Date('2026-12-14T00:00:00Z') });
  });
  test('search is regex-escaped (no injection)', () => {
    expect(buildFilter({ status: 'all', q: 'a.*(b' }, now).title.$regex).toBe('a\\.\\*\\(b');
  });
  test('platform resolution', () => {
    expect(resolvePlatforms(undefined, null)).toBeNull();
    expect(resolvePlatforms(undefined, { followedPlatforms: ['leetcode'] })).toEqual(['leetcode']);
    expect(resolvePlatforms('all', { followedPlatforms: ['leetcode'] })).toBeNull();
    expect(resolvePlatforms('codeforces,codechef,atcoder', null)).toEqual(['codeforces', 'codechef', 'atcoder']);
  });
  test('derived status', () => {
    const c = { status: 'scheduled', startTime: new Date('2026-12-12T01:00:00Z'), endTime: new Date('2026-12-12T03:00:00Z') };
    expect(deriveStatus(c, new Date('2026-12-12T00:00:00Z'))).toBe('upcoming');
    expect(deriveStatus(c, new Date('2026-12-12T02:00:00Z'))).toBe('live');
    expect(deriveStatus(c, new Date('2026-12-12T04:00:00Z'))).toBe('completed');
    expect(deriveStatus({ ...c, status: 'cancelled' }, now)).toBe('cancelled');
  });
  test('dashboard summary aggregates upcoming, live, synced, thisWeek, and nextContest accurately', () => {
    const baseNow = new Date('2026-12-29T12:00:00Z');
    const rows = [
      { _id: 'past', title: 'Old', platform: 'codeforces', startTime: new Date('2026-12-29T08:00:00Z'), endTime: new Date('2026-12-29T10:00:00Z') },
      { _id: 'live1', title: 'Live Round', platform: 'leetcode', startTime: new Date('2026-12-29T11:30:00Z'), endTime: new Date('2026-12-29T13:30:00Z') },
      { _id: 'up1', title: 'Round 101', platform: 'codeforces', startTime: new Date('2026-12-29T16:00:00Z'), endTime: new Date('2026-12-29T18:00:00Z') },
      { _id: 'up2', title: 'Starters 200', platform: 'codechef', startTime: new Date('2027-01-10T14:30:00Z'), endTime: new Date('2027-01-10T16:30:00Z') },
    ];
    const syncMap = new Map([
      ['live1', { status: 'synced' }],
      ['up1', { status: 'synced' }],
      ['up2', { status: 'error' }],
    ]);
    const summary = summarizeActiveRows(rows, syncMap, baseNow);
    expect(summary).toMatchObject({
      upcoming: 2,
      live: 1,
      active: 3,
      syncedUpcoming: 2,
      thisWeek: 2,
    });
    expect(summary.nextContest).toMatchObject({
      id: 'up1',
      title: 'Round 101',
      platform: 'codeforces',
      platformName: 'Codeforces',
    });
    expect(summary.forecast.totalInMonth).toBe(3);
    expect(summary.forecast.weekly[0]).toMatchObject({ leetcode: 1, codeforces: 1, total: 2 });
    expect(summary.forecast.weekly[1]).toMatchObject({ codechef: 1, total: 1 });
    expect(inferContestDifficulty('Codeforces Round 999 (Div. 3)')).toBe('Beginner');
    expect(inferContestDifficulty('Codeforces Round 999 (Div. 2)')).toBe('Intermediate');
    expect(inferContestDifficulty('AtCoder Heuristic Contest 077')).toBe('Advanced');
    expect(inferContestDifficulty('Special Invitational')).toBe('Open');
  });

  test('summarizeMonthlyAchievement buckets last 4 months, dedupes entries, and computes achievement and performance stats', () => {
    const baseNow = new Date('2026-12-20T12:00:00Z');
    const entries = [
      { platform: 'codeforces', name: 'Round 100', date: '2026-12-10T14:00:00Z', rank: 520, newRating: 1460, ratingChange: 22, problemsSolved: 3 },
      { platform: 'codeforces', name: 'Round 100', date: '2026-12-10T14:00:00Z', rank: 520, newRating: 1460, ratingChange: 22, problemsSolved: 3 }, // duplicate should be deduped
      { platform: 'codeforces', name: 'Round 101', date: '2026-12-15T14:00:00Z', rank: 310, newRating: 1495, ratingChange: 35, problemsSolved: 4 },
      { platform: 'codeforces', name: 'Round 99', date: '2026-11-20T14:00:00Z', rank: 980, newRating: 1438, ratingChange: -12, problemsSolved: 2 },
      { platform: 'codeforces', name: 'Round 90', date: '2026-08-01T14:00:00Z', rank: 1200, newRating: 1450, ratingChange: 10, problemsSolved: 2 }, // older than 4-month window, still counts toward total
      { platform: 'leetcode', name: 'Weekly 450', date: '2026-12-18T02:30:00Z', rank: 740, problemsSolved: 3 },
    ];
    const result = summarizeMonthlyAchievement(entries, baseNow, { hasSnapshot: true, isSimulated: false });
    expect(result.hasData).toBe(true);
    expect(result.isSimulated).toBe(false);
    expect(result.thisMonthContests).toBe(3);
    expect(result.lastMonthContests).toBe(1);
    expect(result.totalContests).toBe(5);
    expect(result.tier).toBe('Consistent');
    expect(result.nextTierLabel).toBe('Dedicated');
    expect(result.contestsToNextTier).toBe(1);
    expect(result.activeStreakMonths).toBe(2);
    expect(result.bestMonth).toMatchObject({ label: 'Dec', total: 3 });
    expect(result.platformTotals).toEqual([
      { platform: 'codeforces', label: 'Codeforces', count: 4 },
      { platform: 'leetcode', label: 'LeetCode', count: 1 },
    ]);
    expect(result.performance).toMatchObject({
      avgProblemsSolved: 2.8,
      totalProblemsSolved: 14,
      bestRank: 310,
      totalRatedContests: 4,
      positiveRounds: 3,
      monthRatingDelta: 57,
      latestRating: {
        platform: 'codeforces',
        label: 'Codeforces',
        rating: 1495,
        change: 35,
      },
    });
    expect(result.monthly).toHaveLength(4);
    expect(result.monthly[3]).toMatchObject({ label: 'Dec', codeforces: 2, leetcode: 1, total: 3, solvedProblems: 10, ratingDelta: 57 });
    expect(result.monthly[2]).toMatchObject({ label: 'Nov', codeforces: 1, total: 1, solvedProblems: 2, ratingDelta: -12 });
  });
});
