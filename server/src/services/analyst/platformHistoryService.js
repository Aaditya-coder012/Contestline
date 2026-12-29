const { mapTagsToCanonicalTopics } = require('./topicTaxonomy');
const { sha256 } = require('../../utils/crypto');
const { AppError } = require('../../utils/errors');

const MAX_IMPORT_ROWS = 500;
const FETCH_TIMEOUT_MS = 9000;

function sanitizeLabel(str, maxLen = 220) {
  if (typeof str !== 'string') return '';
  return str.replace(/[\u0000-\u001F\u007F<>`]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

function classifyDifficultyTier(platform, raw) {
  if (raw === null || raw === undefined || raw === '') return 'Unknown';
  const s = String(raw).trim().toLowerCase();
  if (s === 'easy' || s === 'cakewalk' || s === 'simple') return 'Easy';
  if (s === 'medium' || s === 'easy-medium') return 'Medium';
  if (s === 'hard' || s === 'medium-hard' || s === 'challenge') return 'Hard';
  const num = Number(raw);
  if (!Number.isNaN(num) && num > 0) {
    if (platform === 'codeforces') {
      if (num < 1200) return 'Easy';
      if (num < 1800) return 'Medium';
      return 'Hard';
    }
    if (num < 1400) return 'Easy';
    if (num < 2000) return 'Medium';
    return 'Hard';
  }
  return 'Unknown';
}

async function fetchCodeforcesHistory(handle) {
  const cleanHandle = sanitizeLabel(handle, 80);
  if (!cleanHandle) {
    return { connected: false, handle: '', contests: [], problems: [], topicAggregates: [], limitations: ['No Codeforces handle saved.'] };
  }

  const encoded = encodeURIComponent(cleanHandle);
  const [infoRes, ratingRes, statusRes] = await Promise.all([
    fetch(`https://codeforces.com/api/user.info?handles=${encoded}`, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) }),
    fetch(`https://codeforces.com/api/user.rating?handle=${encoded}`, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) }),
    fetch(`https://codeforces.com/api/user.status?handle=${encoded}&from=1&count=5000`, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) }),
  ]);

  if (!infoRes.ok) {
    const body = await infoRes.json().catch(() => ({}));
    throw new AppError(400, 'CODEFORCES_FETCH_FAILED', body?.comment || `Codeforces user "${cleanHandle}" could not be fetched.`);
  }
  const infoJson = await infoRes.json();
  if (infoJson?.status !== 'OK') throw new AppError(400, 'CODEFORCES_FETCH_FAILED', infoJson?.comment || 'Codeforces profile not found.');

  const userInfo = Array.isArray(infoJson?.result) ? infoJson.result[0] : null;
  const ratingJson = ratingRes.ok ? await ratingRes.json().catch(() => ({ result: [] })) : { result: [] };
  const statusJson = statusRes.ok ? await statusRes.json().catch(() => ({ result: [] })) : { result: [] };

  const ratings = Array.isArray(ratingJson?.result) ? ratingJson.result : [];
  const submissions = Array.isArray(statusJson?.result) ? statusJson.result : [];

  // Sort submissions oldest-first so verdicts and earliest AC contest time are accurate.
  const orderedSubmissions = [...submissions].sort(
    (a, b) => (Number(a?.creationTimeSeconds) || 0) - (Number(b?.creationTimeSeconds) || 0)
  );

  // Aggregate submissions by unique problemKey (contestId + index)
  const problemMap = new Map();
  const contestProblemStats = new Map(); // contestId -> { attempted: Set, solved: Set }

  for (const sub of orderedSubmissions) {
    const p = sub?.problem;
    if (!p?.name) continue;
    const contestId = p.contestId || sub.contestId || 'gym';
    const externalId = `${contestId}-${p.index || p.name}`;
    const problemKey = `codeforces:${externalId}`;
    const verdict = String(sub.verdict || 'UNKNOWN');
    const isOk = verdict === 'OK';
    const ts = sub.creationTimeSeconds ? new Date(sub.creationTimeSeconds * 1000) : null;
    const validRelTime =
      typeof sub.relativeTimeSeconds === 'number' &&
      sub.relativeTimeSeconds >= 0 &&
      sub.relativeTimeSeconds < 86400
        ? sub.relativeTimeSeconds
        : null;
    const isContestant = sub.author?.participantType === 'CONTESTANT';

    if (!problemMap.has(problemKey)) {
      const canonicalTopics = mapTagsToCanonicalTopics(p.tags || []);
      problemMap.set(problemKey, {
        platform: 'codeforces',
        problemKey,
        externalId,
        name: sanitizeLabel(p.name, 200),
        difficultyTier: classifyDifficultyTier('codeforces', p.rating),
        rawDifficulty: typeof p.rating === 'number' && p.rating > 0 ? p.rating : null,
        topics: canonicalTopics,
        solved: isOk,
        attempts: 1,
        verdicts: [verdict],
        timeTakenSec: isOk && isContestant ? validRelTime : null,
        contestExternalId: p.contestId ? String(p.contestId) : null,
        timestamp: ts,
        source: 'codeforces-api',
      });
    } else {
      const entry = problemMap.get(problemKey);
      entry.attempts += 1;
      if (!entry.verdicts.includes(verdict)) entry.verdicts.push(verdict);
      if (isOk) {
        entry.solved = true;
        if (isContestant && validRelTime !== null && entry.timeTakenSec === null) {
          entry.timeTakenSec = validRelTime;
        }
      }
      if (entry.rawDifficulty === null && typeof p.rating === 'number' && p.rating > 0) {
        entry.rawDifficulty = p.rating;
        entry.difficultyTier = classifyDifficultyTier('codeforces', p.rating);
      }
      if (ts && (!entry.timestamp || ts > entry.timestamp)) entry.timestamp = ts;
    }

    if (sub.contestId && isContestant) {
      const cid = String(sub.contestId);
      if (!contestProblemStats.has(cid)) contestProblemStats.set(cid, { attempted: new Set(), solved: new Set() });
      const cs = contestProblemStats.get(cid);
      cs.attempted.add(problemKey);
      if (isOk) cs.solved.add(problemKey);
    }
  }

  const contests = ratings.map((r) => {
    const cid = String(r.contestId);
    const stats = contestProblemStats.get(cid);
    return {
      platform: 'codeforces',
      externalId: cid,
      name: sanitizeLabel(r.contestName || `Codeforces Round ${cid}`, 200),
      date: new Date((r.ratingUpdateTimeSeconds || 0) * 1000),
      rank: typeof r.rank === 'number' ? r.rank : null,
      oldRating: typeof r.oldRating === 'number' ? r.oldRating : null,
      newRating: typeof r.newRating === 'number' ? r.newRating : null,
      ratingChange: typeof r.newRating === 'number' && typeof r.oldRating === 'number' ? r.newRating - r.oldRating : null,
      problemsAttempted: stats ? stats.attempted.size : null,
      problemsSolved: stats ? stats.solved.size : null,
      score: null,
      source: 'codeforces-api',
    };
  });

  const problems = [...problemMap.values()];
  const solvedCount = problems.filter((p) => p.solved).length;
  const limitations = [];
  if (submissions.length >= 5000) {
    limitations.push('Codeforces sync captures up to your latest 5,000 submissions.');
  }

  return {
    connected: true,
    handle: cleanHandle,
    contests,
    problems,
    topicAggregates: [],
    solvedCount,
    attemptedCount: problems.length,
    profileStats: {
      currentRating: typeof userInfo?.rating === 'number' ? userInfo.rating : null,
      maxRating: typeof userInfo?.maxRating === 'number' ? userInfo.maxRating : null,
      rankTitle: userInfo?.rank || null,
      maxRankTitle: userInfo?.maxRank || null,
    },
    limitations,
  };
}

async function fetchLeetCodeHistory(handle) {
  const cleanHandle = sanitizeLabel(handle, 80);
  if (!cleanHandle) {
    return { connected: false, handle: '', contests: [], problems: [], topicAggregates: [], limitations: ['No LeetCode handle saved.'] };
  }

  const query = `
    query userPerformance($username: String!) {
      matchedUser(username: $username) {
        username
        submissionCalendar
        userCalendar {
          streak
          totalActiveDays
        }
        submitStatsGlobal {
          acSubmissionNum { difficulty count submissions }
          totalSubmissionNum { difficulty count submissions }
        }
        tagProblemCounts {
          advanced { tagName problemsSolved }
          intermediate { tagName problemsSolved }
          fundamental { tagName problemsSolved }
        }
      }
      userContestRanking(username: $username) {
        attendedContestsCount
        rating
        globalRanking
        topPercentage
      }
      userContestRankingHistory(username: $username) {
        attended
        rating
        ranking
        problemsSolved
        totalProblems
        finishTimeInSeconds
        contest { title startTime }
      }
      recentAcSubmissionList(username: $username, limit: 35) {
        id
        title
        titleSlug
        timestamp
      }
    }
  `;

  const res = await fetch('https://leetcode.com/graphql', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'User-Agent': 'Contestline/1.0' },
    body: JSON.stringify({ query, variables: { username: cleanHandle } }),
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });

  if (!res.ok) {
    throw new AppError(502, 'LEETCODE_FETCH_FAILED', `LeetCode responded with HTTP ${res.status}.`);
  }
  const json = await res.json();
  const matchedUser = json?.data?.matchedUser;
  if (!matchedUser) {
    throw new AppError(404, 'LEETCODE_USER_NOT_FOUND', `LeetCode user "${cleanHandle}" was not found.`);
  }

  const history = Array.isArray(json?.data?.userContestRankingHistory) ? json.data.userContestRankingHistory : [];
  const attended = history
    .filter((c) => c.attended)
    .sort((a, b) => (Number(a.contest?.startTime) || 0) - (Number(b.contest?.startTime) || 0));
  let prevRating = null;
  const contests = attended.map((c, idx) => {
    const newRating = typeof c.rating === 'number' && Number.isFinite(c.rating) ? Math.round(c.rating) : null;
    const oldRating = idx === 0 ? null : prevRating;
    const ratingChange = newRating !== null && oldRating !== null ? newRating - oldRating : null;
    if (newRating !== null) prevRating = newRating;
    const title = sanitizeLabel(c.contest?.title || `LeetCode Contest ${idx + 1}`, 200);
    return {
      platform: 'leetcode',
      externalId: `${c.contest?.startTime || idx}-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`.slice(0, 120),
      name: title,
      date: new Date((c.contest?.startTime || 0) * 1000),
      rank: typeof c.ranking === 'number' ? c.ranking : null,
      oldRating,
      newRating,
      ratingChange,
      problemsAttempted: typeof c.totalProblems === 'number' ? c.totalProblems : null,
      problemsSolved: typeof c.problemsSolved === 'number' ? c.problemsSolved : null,
      score: null,
      source: 'leetcode-graphql',
    };
  });

  const recentAc = Array.isArray(json?.data?.recentAcSubmissionList) ? json.data.recentAcSubmissionList : [];
  const problems = recentAc.map((s) => ({
    platform: 'leetcode',
    problemKey: `leetcode:${s.titleSlug || s.id}`,
    externalId: String(s.titleSlug || s.id),
    name: sanitizeLabel(s.title, 200),
    difficultyTier: 'Unknown',
    rawDifficulty: null,
    topics: [],
    solved: true,
    attempts: 1,
    verdicts: ['AC'],
    timeTakenSec: null,
    contestExternalId: null,
    timestamp: s.timestamp ? new Date(Number(s.timestamp) * 1000) : null,
    source: 'leetcode-recent-ac',
  }));

  const tagCountsRaw = [
    ...(matchedUser.tagProblemCounts?.fundamental || []),
    ...(matchedUser.tagProblemCounts?.intermediate || []),
    ...(matchedUser.tagProblemCounts?.advanced || []),
  ];
  const topicAggregatesMap = new Map();
  for (const item of tagCountsRaw) {
    const mapped = mapTagsToCanonicalTopics([item.tagName]);
    for (const topic of mapped) {
      topicAggregatesMap.set(topic, (topicAggregatesMap.get(topic) || 0) + (Number(item.problemsSolved) || 0));
    }
  }
  const topicAggregates = [...topicAggregatesMap.entries()].map(([topic, solvedCount]) => ({
    platform: 'leetcode',
    topic,
    solvedCount,
  }));

  const acRows = matchedUser.submitStatsGlobal?.acSubmissionNum || [];
  const totalRows = matchedUser.submitStatsGlobal?.totalSubmissionNum || [];
  const acAll = acRows.find((r) => r.difficulty === 'All') || null;
  const totalAll = totalRows.find((r) => r.difficulty === 'All') || null;

  const difficultyTotals = acRows.reduce((acc, row) => {
    if (row.difficulty && row.difficulty !== 'All') {
      const totalRow = totalRows.find((t) => t.difficulty === row.difficulty);
      acc[row.difficulty] = {
        count: Number(row.count) || 0,
        submissions: Number(row.submissions) || 0,
        attempted: Number(totalRow?.count) || Number(row.count) || 0,
        totalSubmissions: Number(totalRow?.submissions) || Number(row.submissions) || 0,
      };
    }
    return acc;
  }, {});

  const sumAcCounts = Object.values(difficultyTotals).reduce((s, r) => s + r.count, 0);
  const sumAttemptedCounts = Object.values(difficultyTotals).reduce((s, r) => s + r.attempted, 0);
  const solvedCount = acAll ? Number(acAll.count) || 0 : sumAcCounts;
  const attemptedCount = totalAll ? Number(totalAll.count) || 0 : sumAttemptedCounts;
  const acceptedSubmissions = acAll ? Number(acAll.submissions) || 0 : null;
  const totalSubmissions = totalAll ? Number(totalAll.submissions) || 0 : null;
  const ranking = json?.data?.userContestRanking || null;
  let activityCalendar = [];
  if (typeof matchedUser.submissionCalendar === 'string' && matchedUser.submissionCalendar.trim()) {
    try {
      const parsedCal = JSON.parse(matchedUser.submissionCalendar);
      if (parsedCal && typeof parsedCal === 'object') {
        activityCalendar = Object.entries(parsedCal)
          .map(([sec, count]) => {
            const ms = Number(sec) * 1000;
            const n = Number(count) || 0;
            if (!Number.isFinite(ms) || ms <= 0 || n <= 0) return null;
            return { date: new Date(ms).toISOString().slice(0, 10), count: n };
          })
          .filter(Boolean)
          .sort((a, b) => a.date.localeCompare(b.date));
      }
    } catch {
      activityCalendar = [];
    }
  }
  const userCal = matchedUser.userCalendar || null;

  const limitations = [
    'LeetCode totals, difficulty counts, submissions, activity calendar, and tag counts come from your public profile. Per-problem error verdicts are not exposed by LeetCode public GraphQL.',
  ];

  return {
    connected: true,
    handle: cleanHandle,
    contests,
    problems,
    topicAggregates,
    difficultyTotals,
    activityCalendar,
    solvedCount,
    attemptedCount,
    acceptedSubmissions,
    totalSubmissions,
    profileStats: {
      currentRating: typeof ranking?.rating === 'number' && Number.isFinite(ranking.rating) ? Math.round(ranking.rating) : null,
      globalRanking: typeof ranking?.globalRanking === 'number' ? ranking.globalRanking : null,
      topPercentage: typeof ranking?.topPercentage === 'number' ? Number(ranking.topPercentage.toFixed(2)) : null,
      streak: typeof userCal?.streak === 'number' ? userCal.streak : null,
      totalActiveDays: typeof userCal?.totalActiveDays === 'number' ? userCal.totalActiveDays : null,
    },
    limitations,
  };
}

async function fetchCodeChefHistory(handle) {
  const cleanHandle = sanitizeLabel(handle, 80);
  if (!cleanHandle) {
    return { connected: false, handle: '', contests: [], problems: [], topicAggregates: [], limitations: ['No CodeChef handle saved.'] };
  }

  const limitations = [
    'CodeChef public pages do not provide an unauthenticated JSON API for per-problem tags or failed submission verdicts. Contest ratings are parsed when publicly reachable; use manual JSON/CSV import for problem-level CodeChef analysis.',
  ];

  try {
    const res = await fetch(`https://www.codechef.com/users/${encodeURIComponent(cleanHandle)}`, {
      headers: { Accept: 'text/html', 'User-Agent': 'Contestline/1.0' },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
    if (!res.ok) {
      return {
        connected: false,
        handle: cleanHandle,
        contests: [],
        problems: [],
        topicAggregates: [],
        error: `CodeChef profile unavailable (HTTP ${res.status}).`,
        limitations,
      };
    }
    const html = await res.text();
    const solvedMatch =
      html.match(/Total Problems Solved:\s*(?:<[^>]*>\s*)*(\d+)/i) ||
      html.match(/Fully Solved\s*\(?(\d+)\)?/i);
    const parsedSolved = solvedMatch ? Number(solvedMatch[1]) : null;
    const solvedCount = Number.isFinite(parsedSolved) && parsedSolved >= 0 ? parsedSolved : null;
    const ratingNumberMatch = html.match(/class="rating-number"[^>]*>\s*(\d+)/i);
    const highestRatingMatch = html.match(/Highest Rating\s*(\d+)/i);
    const currentRating = ratingNumberMatch ? Number(ratingNumberMatch[1]) : null;
    const maxRating = highestRatingMatch ? Number(highestRatingMatch[1]) : null;

    const ratingMatch = html.match(/var\s+all_rating\s*=\s*(\[[\s\S]*?\]);/);
    let contests = [];
    if (ratingMatch) {
      const parsed = JSON.parse(ratingMatch[1]);
      if (Array.isArray(parsed)) {
        const sorted = [...parsed]
          .map((c) => {
            const y = Number(c.getyear) || 2025;
            const m = (Number(c.getmonth) || 1) - 1;
            const d = Number(c.getday) || 1;
            return { raw: c, date: new Date(Date.UTC(y, m, d)) };
          })
          .sort((a, b) => a.date - b.date);

        let prev = null;
        contests = sorted.map(({ raw: c, date }) => {
          const parsedRating = Number(c.rating);
          const newRating = Number.isFinite(parsedRating) && parsedRating > 0 ? Math.round(parsedRating) : null;
          const oldRating = prev;
          const ratingChange = newRating !== null && oldRating !== null ? newRating - oldRating : null;
          if (newRating !== null) prev = newRating;
          const parsedRank = Number(c.rank);
          return {
            platform: 'codechef',
            externalId: sanitizeLabel(c.code || c.name || date.toISOString().slice(0, 10), 120),
            name: sanitizeLabel(c.name || c.code || 'CodeChef Contest', 200),
            date,
            rank: Number.isFinite(parsedRank) && parsedRank > 0 ? parsedRank : null,
            oldRating,
            newRating,
            ratingChange,
            problemsAttempted: null,
            problemsSolved: null,
            score: null,
            source: 'codechef-profile',
          };
        });
      }
    }
    const isConnected = contests.length > 0 || (solvedCount !== null && solvedCount >= 0);
    return {
      connected: isConnected,
      handle: cleanHandle,
      contests,
      problems: [],
      topicAggregates: [],
      solvedCount,
      profileStats: {
        currentRating: Number.isFinite(currentRating) && currentRating > 0 ? currentRating : null,
        maxRating: Number.isFinite(maxRating) && maxRating > 0 ? maxRating : null,
      },
      error: !isConnected ? 'No public contest history or solved count found on CodeChef profile (anti-bot protection or invalid username).' : null,
      limitations,
    };
  } catch (err) {
    return {
      connected: false,
      handle: cleanHandle,
      contests: [],
      problems: [],
      topicAggregates: [],
      error: `Could not reach CodeChef (${err.message}).`,
      limitations,
    };
  }
}

function parseCsvLines(csvText) {
  const lines = csvText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length < 2) throw new AppError(400, 'INVALID_IMPORT', 'CSV must include a header row and at least one data row.');
  if (lines.length > MAX_IMPORT_ROWS + 1) throw new AppError(400, 'IMPORT_TOO_LARGE', `Maximum ${MAX_IMPORT_ROWS} rows per import.`);

  const splitCsvRow = (line) => {
    const out = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i += 1) {
      const ch = line[i];
      if (ch === '"') {
        inQuotes = !inQuotes;
      } else if (ch === ',' && !inQuotes) {
        out.push(cur.trim());
        cur = '';
      } else {
        cur += ch;
      }
    }
    out.push(cur.trim());
    return out;
  };

  const headers = splitCsvRow(lines[0]).map((h) => h.toLowerCase().replace(/\s+/g, ''));
  const problems = [];
  const contests = [];

  for (let i = 1; i < lines.length; i += 1) {
    const cols = splitCsvRow(lines[i]);
    const row = {};
    headers.forEach((h, idx) => { row[h] = cols[idx] ?? ''; });

    const type = (row.type || 'problem').toLowerCase();
    const rawPlatform = (row.platform || 'manual').toLowerCase();
    const platform = ['codeforces', 'leetcode', 'codechef', 'atcoder', 'manual'].includes(rawPlatform) ? rawPlatform : 'manual';

    if (type === 'contest') {
      const name = sanitizeLabel(row.name || row.contestname || `Imported Contest ${i}`, 200);
      const date = row.date ? new Date(row.date) : new Date();
      if (Number.isNaN(date.getTime())) continue;
      contests.push({
        platform,
        externalId: sanitizeLabel(row.id || row.externalid || `import-${sha256(`${platform}:${name}:${date.toISOString()}`).slice(0, 12)}`, 120),
        name,
        date,
        rank: row.rank ? Number(row.rank) : null,
        oldRating: row.oldrating ? Number(row.oldrating) : null,
        newRating: row.newrating ? Number(row.newrating) : null,
        ratingChange: row.ratingchange ? Number(row.ratingchange) : null,
        problemsAttempted: row.attempted || row.attempts ? Number(row.attempted || row.attempts) : null,
        problemsSolved: row.solvedcount || row.solved ? Number(row.solvedcount || row.solved) : null,
        score: row.score ? Number(row.score) : null,
        source: 'manual-csv',
      });
    } else {
      const name = sanitizeLabel(row.name || row.problemname || `Imported Problem ${i}`, 200);
      const externalId = sanitizeLabel(row.id || row.externalid || name.toLowerCase().replace(/[^a-z0-9]+/g, '-'), 120);
      const rawTags = (row.topics || row.tags || '').split(/[;|/]/).map((t) => t.trim()).filter(Boolean);
      const topics = mapTagsToCanonicalTopics(rawTags);
      const solvedVal = String(row.solved ?? 'true').toLowerCase();
      const solved = ['true', '1', 'yes', 'ac', 'ok', 'solved'].includes(solvedVal);
      const attempts = Math.max(1, Number(row.attempts) || 1);
      const verdicts = (row.verdicts || row.verdict || (solved ? 'OK' : 'WRONG_ANSWER'))
        .split(/[;|]/)
        .map((v) => sanitizeLabel(v, 40).toUpperCase())
        .filter(Boolean);
      problems.push({
        platform,
        problemKey: `${platform}:import:${externalId}`,
        externalId: `import:${externalId}`,
        name,
        difficultyTier: classifyDifficultyTier(platform, row.difficulty),
        rawDifficulty: row.difficulty || null,
        topics,
        solved,
        attempts,
        verdicts,
        timeTakenSec: row.timetakensec ? Number(row.timetakensec) : null,
        contestExternalId: row.contestid || null,
        timestamp: row.date ? new Date(row.date) : new Date(),
        source: 'manual-csv',
      });
    }
  }
  return { contests, problems };
}

function parseImportedHistory({ format, csv, contests = [], problems = [] }) {
  if (format === 'csv') {
    if (typeof csv !== 'string' || !csv.trim()) throw new AppError(400, 'INVALID_IMPORT', 'CSV content cannot be empty.');
    return parseCsvLines(csv);
  }

  const normalizedContests = (contests || []).slice(0, MAX_IMPORT_ROWS).map((c, idx) => {
    const platform = ['codeforces', 'leetcode', 'codechef', 'atcoder', 'manual'].includes(c.platform) ? c.platform : 'manual';
    const name = sanitizeLabel(c.name || `Imported Contest ${idx + 1}`, 200);
    const date = c.date ? new Date(c.date) : new Date();
    return {
      platform,
      externalId: sanitizeLabel(c.externalId || `import-${sha256(`${platform}:${name}:${idx}`).slice(0, 12)}`, 120),
      name,
      date: Number.isNaN(date.getTime()) ? new Date() : date,
      rank: typeof c.rank === 'number' ? c.rank : null,
      oldRating: typeof c.oldRating === 'number' ? c.oldRating : null,
      newRating: typeof c.newRating === 'number' ? c.newRating : null,
      ratingChange: typeof c.ratingChange === 'number' ? c.ratingChange : null,
      problemsAttempted: typeof c.problemsAttempted === 'number' ? c.problemsAttempted : null,
      problemsSolved: typeof c.problemsSolved === 'number' ? c.problemsSolved : null,
      score: typeof c.score === 'number' ? c.score : null,
      source: 'manual-json',
    };
  });

  const normalizedProblems = (problems || []).slice(0, MAX_IMPORT_ROWS).map((p, idx) => {
    const platform = ['codeforces', 'leetcode', 'codechef', 'atcoder', 'manual'].includes(p.platform) ? p.platform : 'manual';
    const name = sanitizeLabel(p.name || `Imported Problem ${idx + 1}`, 200);
    const externalId = sanitizeLabel(p.externalId || name.toLowerCase().replace(/[^a-z0-9]+/g, '-'), 120);
    const topics = mapTagsToCanonicalTopics(Array.isArray(p.topics) ? p.topics : []);
    return {
      platform,
      problemKey: `${platform}:import:${externalId}`,
      externalId: `import:${externalId}`,
      name,
      difficultyTier: classifyDifficultyTier(platform, p.difficulty),
      rawDifficulty: p.difficulty ?? null,
      topics,
      solved: Boolean(p.solved),
      attempts: Math.max(1, Number(p.attempts) || 1),
      verdicts: Array.isArray(p.verdicts) && p.verdicts.length ? p.verdicts.map((v) => sanitizeLabel(v, 40).toUpperCase()) : [p.solved ? 'OK' : 'WRONG_ANSWER'],
      timeTakenSec: typeof p.timeTakenSec === 'number' ? p.timeTakenSec : null,
      contestExternalId: p.contestExternalId ? sanitizeLabel(p.contestExternalId, 120) : null,
      timestamp: p.timestamp ? new Date(p.timestamp) : new Date(),
      source: 'manual-json',
    };
  });

  return { contests: normalizedContests, problems: normalizedProblems };
}

function mergeSnapshots(existingSnapshot, syncedResults, imported = null) {
  const manualContests = imported
    ? imported.contests
    : (existingSnapshot?.contests || []).filter((c) => String(c.source || '').startsWith('manual'));
  const manualProblems = imported
    ? imported.problems
    : (existingSnapshot?.problems || []).filter((p) => String(p.source || '').startsWith('manual'));

  const realSyncedContests = (syncedResults?.contests || []).filter((c) => c.source !== 'simulated-demo');
  const realSyncedProblems = (syncedResults?.problems || []).filter((p) => p.source !== 'simulated-demo');

  const contestMap = new Map();
  for (const c of [...realSyncedContests, ...manualContests]) {
    contestMap.set(`${c.platform}:${c.externalId}`, c);
  }
  const problemMap = new Map();
  for (const p of [...realSyncedProblems, ...manualProblems]) {
    problemMap.set(p.problemKey, p);
  }

  const contests = [...contestMap.values()].sort((a, b) => new Date(a.date) - new Date(b.date));
  const problems = [...problemMap.values()];
  const hasExplicitAggregates = Array.isArray(syncedResults?.topicAggregates);
  const topicAggregates = hasExplicitAggregates
    ? syncedResults.topicAggregates.length > 0
      ? syncedResults.topicAggregates
      : existingSnapshot?.topicAggregates && syncedResults?.preserveExistingAggregates
        ? existingSnapshot.topicAggregates
        : []
    : existingSnapshot?.topicAggregates || [];

  const canonical = JSON.stringify({
    contests: contests.map((c) => [c.platform, c.externalId, c.newRating, c.problemsSolved]),
    problems: problems.map((p) => [p.problemKey, p.solved, p.attempts, p.topics]),
    topicAggregates,
  });

  return {
    contests,
    problems,
    topicAggregates,
    dataHash: sha256(canonical),
  };
}

module.exports = {
  fetchCodeforcesHistory,
  fetchLeetCodeHistory,
  fetchCodeChefHistory,
  parseImportedHistory,
  mergeSnapshots,
  classifyDifficultyTier,
  sanitizeLabel,
};
