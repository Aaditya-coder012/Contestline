# Contestline

Contestline is a full-stack competitive programming platform that aggregates upcoming contests from **Codeforces**, **LeetCode**, **CodeChef**, and **AtCoder**, syncs reminders to **Google Calendar**, and provides **AI-assisted contest prep and performance analytics** grounded in real user submission history.

This README is structured for both onboarding and technical interviews: it explains what the app does, how data flows end to end, why key architectural decisions were made, and how security, reliability, and graceful degradation are handled.

---

## Table of Contents

1. [Problem & Core Features](#problem--core-features)
2. [Tech Stack](#tech-stack)
3. [System Architecture](#system-architecture)
4. [Key Engineering Decisions & Tradeoffs](#key-engineering-decisions--tradeoffs)
5. [Data Models](#data-models)
6. [Security & Reliability](#security--reliability)
7. [API Reference](#api-reference)
8. [Repository Structure](#repository-structure)
9. [Local Setup & Environment Variables](#local-setup--environment-variables)
10. [Testing](#testing)
11. [Deployment](#deployment)
12. [Known Limitations & Roadmap](#known-limitations--roadmap)

---

## Problem & Core Features

Competitive programmers juggle four different sites, timezone math, changing round times, and scattered submission histories. Contestline unifies the workflow into one app:

- **Unified Contest Schedule:** Browse, search, sort, and multi-filter upcoming, live, completed, and cancelled contests across **Codeforces**, **LeetCode**, **CodeChef**, and **AtCoder**. Displays times in the user's chosen timezone with drift-corrected live countdowns.
- **30-Day Forecast & Analytics:** Dashboard summary banner plus interactive Recharts visualizations tracking weekly contest frequency by platform and estimated difficulty distribution.
- **One-Click & Automatic Google Calendar Sync:** Add or update contest events on your primary Google Calendar with a 1-hour popup reminder. Supports both manual per-contest sync and opt-in auto-sync for followed platforms, plus fallback Google Calendar web links when not connected.
- **AI Contest Prep Coach:** Modal assistant that generates tailored study topics, prep schedules, and contest-day strategies based on the contest tier, platform style, focus tags, experience level, and available time (uses Gemini when `GEMINI_API_KEY` is configured, with a deterministic local planner fallback).
- **AI Performance Analyst:** Connects public handles (**Codeforces**, **LeetCode**, **CodeChef**) or imports CSV/JSON history (including **AtCoder**). Calculates profile-level totals, rating progression, activity & acceptance trends, practice consistency, difficulty breakdowns, topic strengths/weaknesses, curated recommended problems, trackable 7/14/30-day study roadmaps, historical report snapshots, and an AI Mentor chat.
- **Floating Contextual Assistant:** Route-aware helper drawer supporting onboarding tips for guests and data-grounded coaching for signed-in users.
- **Light / Dark Mode & Legal Routes:** Full CSS-variable dual theme toggle, plus dedicated `/privacy` and `/terms` pages for OAuth verification.

---

## Tech Stack

| Layer | Technology | Rationale |
|---|---|---|
| **Frontend** | React 18, Vite 5, React Router 6, Tailwind CSS 3, Recharts 3 | Fast build/dev loop, predictable SPA routing, token-driven theming via CSS variables, declarative responsive charts. |
| **Backend** | Node.js (18.18+), Express 4 (CommonJS), Zod 3 | Simple layered REST API, strict schema validation at boundaries, minimal dependency footprint. |
| **Database** | MongoDB (Mongoose 8) + `connect-mongo` + `memoryStore` fallback | Flexible schema for nested analytics snapshots and user preferences; automatic in-memory fallback lets read/preview flows work without MongoDB. |
| **Auth** | Firebase Google Auth (ID tokens) + optional server-side Google OAuth 2.0 sessions | Supports popup sign-in in restricted/iframe environments alongside classic HttpOnly session cookies. |
| **Calendar** | `@googleapis/calendar` / Google Calendar REST API | Keeps calendar mutations isolated behind `calendarService`. |
| **AI** | `@google/genai` (Gemini API) + deterministic fallback engines | Structured AI plans and coaching when `GEMINI_API_KEY` is set; predictable, zero-hallucination fallback when unavailable. |
| **Jobs** | `node-cron` + Mongo-backed distributed lock (`JobState`) | Periodic contest refresh and calendar recovery safe across multiple instances. |
| **Testing** | Jest + Supertest (server), Vitest + Testing Library (client) | Fast unit/API coverage without requiring a live database. |

---

## System Architecture

```text
External Sources
  ├─ clist.by v4 API (optional key) ──┐
  └─ Live public contest feeds ───────┤
                                      ▼
                     ClistAdapter / Refresh Service
                      (normalize → validate → hash diff)
                                      │
                                      ▼
   React SPA (Vite + Tailwind) ◄── Express REST API ──► MongoDB (Mongoose)
    ├─ AuthContext (Firebase /       ├─ requestLogger     (or in-memory fallback
    │  session cookie)               ├─ helmet + cors      when DB is unset/down)
    ├─ Dashboard & Recharts          ├─ body limits
    ├─ Contest Prep Modal            ├─ sanitize guard
    ├─ AI Performance Analyst        ├─ apiLimiter
    ├─ Floating Assistant            ├─ session + attachUser
    └─ Light/Dark CSS Tokens         ├─ csrfGuard
                                     └─ Zod-validated routes
                                            │
              ┌─────────────────────────────┼─────────────────────────────┐
              ▼                             ▼                             ▼
      Google Calendar API         Platform History APIs              Gemini API
     (1h reminder events,      (Codeforces, LeetCode, CodeChef    (with deterministic
      idempotent sync)          + manual CSV/JSON incl. AtCoder)    local fallbacks)
```

### Backend Layering

Every backend feature follows a strict unidirectional flow:

1. **Routes (`server/src/routes/`):** Map HTTP paths, apply auth guards, rate limiters, and Zod validation middleware.
2. **Controllers (`server/src/controllers/`):** Thin HTTP adapters; read `req.validated`, call services, return a uniform `{ success, data, meta }` / `{ success: false, error }` envelope.
3. **Services (`server/src/services/`):** Pure domain logic (normalization, analytics engine, sync orchestration, AI prompt/fallback logic).
4. **Adapters (`server/src/adapters/`):** Boundary isolating external contest feeds (`ClistAdapter`).
5. **Models (`server/src/models/`):** Mongoose schemas and indexes.
6. **Jobs (`server/src/jobs/`):** Cron tasks guarded by an expiring DB lock (`withLock`).

---

## Key Engineering Decisions & Tradeoffs

1. **Derived Contest Status at Read Time:** Contests are stored with `scheduled` or `cancelled`; `upcoming`, `live`, and `completed` are derived dynamically against UTC `now`. This eliminates stale statuses between background refreshes.
2. **UTC Storage + Server-Offset Countdowns:** All timestamps persist in UTC. API responses include `meta.serverTime` so client countdowns adjust for local clock skew and render via `Intl` in the user's chosen timezone.
3. **Separation of Analytics Computation & LLM Generation:** All numeric KPIs, success rates, topic classifications, difficulty curves, and activity buckets are computed deterministically by `analyticsEngine.js`. Gemini only synthesizes narrative summaries and coaching plans on top of verified numbers — preventing fabricated metrics.
4. **Bounded Profile Totals vs. Submission Samples:** Platforms expose different granularities (e.g., LeetCode provides global solved totals + `submissionCalendar`, Codeforces caps submission history requests, CodeChef exposes contest/recent activity). `overallSuccessRate` is computed strictly from platforms with matching numerator/denominator records so solved-only counts never push rates above 100%.
5. **Idempotent Calendar Sync:** Events store private extended properties (`contestlineContestId`) and track state in `CalendarEvent` (`pending` / `synced` / `error` / `reauth_required` / `deleted`), so retries and background recovery never create duplicate events. Cancelled contests are prefixed `[Cancelled]` rather than silently deleted.
6. **Dual-Mode Auth & Zero Browser Token Storage:** Firebase Google popup sign-in passes ID tokens via `Authorization: Bearer` for cross-origin/iframe reliability, while server-side OAuth uses HttpOnly `contestline.sid` cookies backed by MongoDB (`connect-mongo`). Google Calendar access tokens remain strictly in browser memory — never stored in `localStorage` or `sessionStorage`.
7. **Graceful Degradation (Offline / No-Key Resilience):**
   - If `MONGODB_URI` is unset, the API serves contests and preview flows via `memoryStore` and `/health` reports `200` (`db: "in-memory"`). If `MONGODB_URI` *is* configured and unreachable, `/health` honestly returns `503` (`db: "disconnected"`).
   - If `GEMINI_API_KEY` is missing or rate-limited, contest prep plans, analyst reports, and mentor chat fall back cleanly to deterministic local engines.
   - If live competitive programming APIs fail, users can explicitly load simulated offline data or import CSV/JSON history.
8. **Single-Origin Production Serving:** Express serves the compiled `client/dist` bundle directly on the same port as `/api`, simplifying Cloud Run/Docker deployment and avoiding cross-site cookie issues.

---

## Data Models

| Model | Purpose | Key Indexes / Notes |
|---|---|---|
| `User` | Profile, `followedPlatforms`, `autoSync`, encrypted calendar metadata | Unique email/Google identity; sensitive fields omitted by `toPublicUser`. |
| `Contest` | Canonical contests from `clist.by` / public feeds | `contentHash` for diffing; `status` (`scheduled` / `cancelled`), `stale` flag, UTC `startTime`/`endTime`. |
| `CalendarEvent` | Per-user mapping between `Contest` and Google Calendar event | Tracks `googleEventId`, sync status, last error, `syncedAt`. |
| `JobState` | Distributed lease lock + source health metadata | Atomic `findOneAndUpdate` with `lockedUntil` TTL and `lockOwner` UUID. |
| `PerformanceSnapshot` | Synced/imported competitive programming history per user | Supports `codeforces`, `leetcode`, `codechef`, `atcoder`, `manual`; keeps `activityCalendar` and `profileStats`. |
| `AnalystReport` | Immutable AI performance reports & trackable roadmap tasks | Stores analytics snapshot hash, `dailyMinutes`, `7Days`/`14Days`/`30Days` task completion state. |
| `MentorChat` | Persisted AI Performance Analyst coaching conversation | Scoped strictly to authenticated user. |
| `AssistantConversation` | Persisted floating assistant conversation history | Scoped strictly to authenticated user. |

---

## Security & Reliability

- **Request Hardening:** `helmet` (with `X-Content-Type-Options: nosniff`, `x-powered-by` disabled, `same-origin-allow-popups` COOP for OAuth popups), strict origin-checked CORS (`credentials: true`), and tight JSON body limits (`10kb` default, `512kb` on `/api/ai-analyst/import`).
- **Input & Injection Defense:** Custom `sanitize` middleware rejects operator keys (`$...`), dotted keys (`.`), and prototype-pollution keys (`__proto__`, `constructor`, `prototype`) before handlers run. All request queries, params, and bodies pass strict Zod schemas.
- **CSRF Protection:** State-changing `/api` requests require the `X-Requested-With: contestline` header and matching `Origin` when present.
- **Token & Secret Hygiene:** No hardcoded secret fallbacks (`env.js` generates ephemeral random bytes if unset and logs warnings in production). Google Calendar scope verification fails closed on `400`/`401`/`403` tokeninfo responses. Secrets and OAuth auth codes are redacted in structured JSON logs while preserving operational error codes.
- **Rate Limiting:** Tiered limiters (`apiLimiter`, `authLimiter`, `syncLimiter`, `aiLimiter`) protect external APIs and LLM quota.
- **URL & File Safety:** Frontend validates external contest and recommended problem URLs against `^https?://` before binding to `href`, and caps CSV/JSON file uploads client-side at 400 KB.
- **Graceful Shutdown:** Handles `SIGTERM` / `SIGINT` by stopping cron jobs, closing HTTP connections, and disconnecting MongoDB with a 10s forced exit safeguard.

---

## API Reference

All responses follow a uniform envelope:
- **Success:** `{ "success": true, "data": { ... }, "meta"?: { ... } }`
- **Error:** `{ "success": false, "error": { "code": "...", "message": "...", "details"?: [...] } }`

State-changing requests (`POST`, `PUT`, `PATCH`, `DELETE`) must send `X-Requested-With: contestline`.

### Health & Public Metadata
| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/health` | Public | Returns `200` (`connected` or `in-memory`) or `503` (`disconnected` when `MONGODB_URI` is set but unreachable). |
| `GET` | `/api/platforms` | Public | Lists supported platforms (`codeforces`, `leetcode`, `codechef`, `atcoder`). |

### Auth (`/api/auth`)
| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/auth/google` | Public | Starts optional server-side Google OAuth login (`503` if server OAuth secrets unset). |
| `GET` | `/api/auth/google/callback` | Public | Validates CSRF `state`, regenerates session ID, redirects to client. |
| `POST` | `/api/auth/logout` | Public | Destroys session and clears cookie. |
| `GET` | `/api/auth/me` | Required | Returns current sanitized user profile. |

### Contests & Preferences
| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/contests` | Optional | Filter by `platform`, `status`, `from`, `to`, `q`, `sort`, `page`, `limit`. Includes `meta.serverTime` and `sourceHealth`. |
| `GET` | `/api/contests/:id` | Optional | Single contest details plus user's calendar sync state if signed in. |
| `POST` | `/api/contests/:id/prep` | Required | Generates contest-specific study plan via Gemini or local planner fallback. |
| `PUT` | `/api/users/platforms` | Required | Updates `followedPlatforms` and `autoSync` preference. |

### Google Calendar (`/api/calendar`)
| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/calendar/connect` | Required | Starts server-side Calendar OAuth connect flow. |
| `GET` | `/api/calendar/callback` | Public | Completes server-side Calendar OAuth callback. |
| `POST` | `/api/calendar/connected` | Required | Verifies popup Google access token includes Calendar scope and marks account connected. |
| `POST` | `/api/calendar/auto-sync` | Required | Syncs up to 20 upcoming contests for followed platforms (concurrency-limited). |
| `POST` | `/api/calendar/sync/:contestId` | Required | Creates, updates, or restores a contest reminder event. |
| `DELETE` | `/api/calendar/event/:contestId` | Required | Removes synced event from Google Calendar and marks mapping `deleted`. |

### AI Performance Analyst (`/api/ai-analyst`) — All Auth Required
| Method | Path | Description |
|---|---|---|
| `GET` | `/overview`, `/platforms`, `/topics`, `/strengths-weaknesses`, `/difficulty`, `/trends`, `/recommendations`, `/roadmap`, `/report-history`, `/chat` | Read-only computed analytics slices, immutable report history, and mentor chat messages. |
| `POST` | `/sync-history` | Fetches live public history for Codeforces, LeetCode, and/or CodeChef handles. |
| `POST` | `/import` | Imports manual CSV/JSON history (supports `atcoder`, max 500 rows / 400 KB). |
| `POST` | `/load-demo` | Loads simulated multi-platform dataset for previewing analytics. |
| `POST` | `/clear-demo` | Clears simulated dataset. |
| `POST` | `/generate-report` | Generates and persists a new performance report + 7/14/30-day study plan. |
| `PATCH` | `/reports/:reportId/tasks` | Toggles completion status for a study roadmap task (`reportId` validated). |
| `POST` | `/chat` | Sends a question to the performance-grounded AI Mentor. |

### Floating Assistant (`/api/ai-assistant`) — All Auth Required
| Method | Path | Description |
|---|---|---|
| `GET` | `/api/ai-assistant/history` | Fetches persisted assistant conversation. |
| `POST` | `/api/ai-assistant/chat` | Sends message with current route context. |
| `DELETE` | `/api/ai-assistant/history` | Clears assistant conversation history. |

---

## Repository Structure

```text
.
├── client/                         # React + Vite + Tailwind SPA
│   ├── public/favicon.svg
│   ├── src/
│   │   ├── components/
│   │   │   ├── analyst/            # Overview, heatmaps, strengths, roadmap, mentor chat
│   │   │   ├── assistant/          # Floating contextual AI assistant
│   │   │   ├── calendar/           # Calendar connection & sync buttons
│   │   │   ├── common/             # Shared UI primitives (Button, Modal, Spinner, states)
│   │   │   ├── contest/            # Cards, filters, search, forecast charts, prep modal
│   │   │   ├── layout/             # Navbar, Footer
│   │   │   └── platform/           # Followed platform selector
│   │   ├── context/                # AuthContext, ThemeContext
│   │   ├── hooks/                  # useAnalyst, useAuth, useCalendar, useContests, etc.
│   │   ├── pages/                  # Landing, Dashboard, ContestDetails, Analyst, Settings, Privacy, Terms
│   │   ├── services/               # Typed-style API client wrappers + Firebase popup auth
│   │   ├── styles/index.css        # CSS custom properties for light & dark themes
│   │   └── utils/                  # Date/timezone formatting, clock offset, tests
│   ├── tailwind.config.js
│   ├── vercel.json
│   └── vite.config.js
├── server/                         # Express REST API & background jobs
│   ├── src/
│   │   ├── adapters/               # Contest source adapter interface + ClistAdapter
│   │   ├── config/                 # env (Zod), database, google, logger (redaction)
│   │   ├── constants/              # platforms, contestStatus, syncStatus
│   │   ├── controllers/            # Thin HTTP handlers
│   │   ├── jobs/                   # contestRefreshJob, calendarSyncJob, DB lock
│   │   ├── middleware/             # auth, csrf, errorHandler, rateLimiter, sanitize, validate
│   │   ├── models/                 # 8 Mongoose models
│   │   ├── routes/                 # Modular Express routers
│   │   ├── services/               # Domain logic (analyst, assistant, auth, calendar, contest, fallback, user)
│   │   ├── utils/                  # apiResponse, crypto, dateUtils, errors, origin, retry, timezoneUtils
│   │   ├── validators/             # Zod request schemas
│   │   ├── app.js                  # Express app factory (testable without listen)
│   │   └── server.js               # Entry point, graceful shutdown, prod config warnings
│   └── tests/
│       ├── fixtures/               # Sample clist.by payload
│       ├── integration/            # DB pipeline tests (pipeline.db.test.js)
│       └── unit/                   # 8 Jest/Supertest test suites
├── docker-compose.yml              # Local MongoDB 7
├── firebase-applet-config.json     # Firebase client/verifier project config
├── metadata.json                   # App metadata
├── .env.example                    # Documented environment variable keys
└── package.json                    # Root npm workspaces scripts
```

---

## Local Setup & Environment Variables

**Prerequisites:** Node.js 18.18+, npm, and optionally Docker (for local MongoDB).

```bash
# 1. Install dependencies (root + client + server workspaces)
npm run install:all

# 2. Optional: start local MongoDB (skip to run in in-memory mode)
docker compose up -d

# 3. Copy environment template and fill in values you need
cp .env.example .env

# 4. Run tests
npm test

# 5. Build client and start unified server on http://localhost:3000
npm run build
npm start
```

For separate frontend hot reload during development:
- Terminal 1: `PORT=3001 npm run dev:server`
- Terminal 2: `npm run dev:client` (proxies `/api` to `VITE_DEV_PROXY_TARGET`, defaulting to `http://localhost:3001`)

### Key Environment Variables

| Variable | Required | Purpose |
|---|---|---|
| `PORT` | No (default `3000`) | HTTP listen port (injected automatically by Cloud Run / Render). |
| `NODE_ENV` | No (`development`) | `development`, `test`, or `production`. |
| `MONGODB_URI` | Prod recommended | MongoDB connection string. When omitted, server runs in in-memory fallback mode. |
| `SESSION_SECRET` | Prod recommended | ≥32-char secret for signing session cookies (ephemeral random key used if unset). |
| `TOKEN_ENCRYPTION_KEY` | Prod recommended | 64-hex-char key for encrypting stored OAuth refresh tokens. |
| `CLIENT_URL` | No (`APP_URL` or `http://localhost:3000`) | Allowed browser origin and OAuth redirect base URL. |
| `CLIST_USERNAME` / `CLIST_API_KEY` | Optional | Enables authenticated `clist.by` v4 contest fetching; falls back to live public feeds if unset. |
| `GEMINI_API_KEY` | Optional | Enables live Gemini responses for prep plans, reports, and chat; falls back to local deterministic planners if unset. |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Optional | Only needed for server-side OAuth redirect flows (Firebase popup auth works without these). |
| `ENABLE_JOBS` | No (`true`) | Enables/disables `node-cron` refresh and calendar recovery jobs. |
| `REFRESH_CRON` / `CALENDAR_RECOVERY_CRON` | No | Cron expressions (default `*/30 * * * *` and `*/10 * * * *`). |
| `LOG_LEVEL` | No | `debug`, `info`, `warn`, `error`, or `silent`. |

---

## Testing

```bash
# Run all unit & API tests (no database required):
# - Server: 8 Jest suites (119 tests)
# - Client: 9 Vitest suites (41 tests)
npm test

# Run MongoDB integration tests (requires local/Atlas MongoDB or mongodb-memory-server):
npm run test:db --prefix server
```

Covered areas include:
- Contest normalization, status derivation, drift-corrected countdowns, and `ClistAdapter` retries/pagination limits.
- API auth guards, CSRF header & foreign-origin rejection, NoSQL & prototype-pollution key rejection, `reportId` param validation, logger secret redaction, `/health` behavior in both DB-configured and in-memory modes, and invalid calendar token rejection (`401`).
- AI Performance Analyst calculations across Codeforces, LeetCode, CodeChef, and AtCoder imports, bounded success rates, activity/acceptance trend buckets, and fallback report generation.
- Frontend filters, forecast charts, summary banner, contest prep modal, floating assistant, theme toggle, and calendar link export.

---

## Deployment

### Single-Container Deployment (Cloud Run / Render / Railway / Docker)
1. Set `NODE_ENV=production`, `MONGODB_URI`, `SESSION_SECRET`, `TOKEN_ENCRYPTION_KEY`, `CLIENT_URL`, and optionally `GEMINI_API_KEY`, `CLIST_USERNAME`, `CLIST_API_KEY`.
2. Build command: `npm run build`
3. Start command: `npm start` (Express serves both `/api/*` and the compiled `client/dist` SPA on `process.env.PORT`).
4. Point platform health checks to `GET /health`.

### Split Frontend/Backend Deployment
- `client/vercel.json` is included for hosting the SPA on Vercel: replace `YOUR-BACKEND-HOST` with your Express API origin so `/api/*` stays same-origin.

---

## Known Limitations & Roadmap

- **Rate-Limit Store:** `express-rate-limit` uses the default in-memory store; horizontally scaled deployments should back it with Redis so limits share state across replicas.
- **AtCoder Live Handle Sync:** AtCoder contests appear in the schedule and are supported via CSV/JSON import, while automatic public submission-history scraping is not yet enabled.
- **Major Dependency Upgrades:** Core dependencies are intentionally pinned on stable lines (`react-router-dom` v6, `vite` v5, `vitest` v2, `zod` v3, `mongoose` v8). Upgrading to newer major versions is tracked as a planned maintenance task.
- **End-to-End Browser Tests & Caching:** Adding Playwright E2E coverage and Redis/ETag caching on `GET /api/contests` are the highest-leverage next steps for scale.
