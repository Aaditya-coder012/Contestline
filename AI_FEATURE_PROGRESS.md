# Contestline (DSA Sync) — AI Features & Analytics Progress

## Completed Tasks
- [x] **Logo & Brand Refresh**: Created bespoke SVG Contestline emblem (`/client/public/favicon.svg` & `/client/src/components/common/BrandLogo.jsx`) and wired it into `Navbar` and the floating AI Assistant header.
- [x] **Part 1 — Global Floating AI Assistant (`Contestline AI Assistant`)**:
  - Bottom-right circular launcher accessible across all routes (`/`, `/dashboard`, `/analyst`, `/settings`, `/contests/:id`) with expand, minimize, close, typing indicator, message timestamps, scrollable history, and Clear conversation.
  - First-time user welcome message + route-aware suggested questions (`/` onboarding vs `/dashboard` contests vs `/analyst` weaknesses vs `/settings` calendar reminders).
  - User-scoped conversation persistence via `AssistantConversation` MongoDB model + `memoryStore` fallback (`GET /api/ai-assistant/history`, `POST /api/ai-assistant/chat`, `DELETE /api/ai-assistant/history`).
  - Truthful grounded answers for App Support (explicitly documents 1-hour Google Calendar notifications rather than inventing SMTP emails), exact personal topic solve counts, CP coaching, and verified practice problem URLs.
- [x] **Part 2 & 3 — Advanced Competitive Programming Performance Analyzer (`/analyst`)**:
  - Overall + submission-level KPIs (unique solved/attempted, total/accepted/unsuccessful submissions, acceptance rate, contests, peak difficulty solved per platform, practice consistency).
  - Separate **Platform-Wise Statistics** (`LeetCode`, `Codeforces` with rating bands, `CodeChef`) without blending distinct platform rating scales.
  - **35 Canonical DSA Topics** grouped under `Fundamentals`, `Data Structures`, `Algorithms`, and `Advanced Topics` with multi-tag normalization and interactive filterable Performance Table + Category Heatmap + expandable detail panel.
  - Explicit **Not Practiced Yet** coverage separation so 0-attempt topics never pollute **Weakest Topics**.
  - **Time-Range Trends** (`7d`, `30d`, `90d`, `6m`, `All time`), **Difficulty Transition Bottleneck** detection, and **Verified Problem Recommendations** (`recommendedCatalog.js` avoiding already solved problems).
  - **Trackable 7 / 14 / 30-Day Study Plan** with interactive task completion persistence (`PATCH /api/ai-analyst/reports/:reportId/tasks`) that adapts future AI recommendations.
- [x] **Automated Test Suite**: Jest backend tests (`analyst.test.js`, `assistant.test.js`, contest/sync tests) and Vitest frontend tests (`analyst.test.jsx`, `assistant.test.jsx`, `utils.test.jsx`).

## Pending Tasks
- None. All requested features, endpoints, security protections, and tests are implemented and verified.

## Modified Files
- `/server/src/app.js` (added `PATCH` CORS method)
- `/server/src/routes/index.js` (mounted `/api/ai-assistant`)
- `/server/src/services/fallback/memoryStore.js` (study task toggle + floating assistant conversation storage)
- `/server/src/services/analyst/topicTaxonomy.js` (expanded to 35 canonical topics across 4 categories)
- `/server/src/services/analyst/analyticsEngine.js` (submission stats, separate platform breakdowns, time-range trends, `notPracticedTopics`, `recommendedProblems`)
- `/server/src/services/analyst/offlineAnalystFallback.js` (35-topic simulation + task tracking IDs)
- `/server/src/services/analyst/geminiService.js` (`store: false`, `taskId`/subtopic/expectedOutcome support, completed-task context)
- `/server/src/services/analyst/analystReportService.js`, `analystValidator.js`, `analystController.js`, `analystRoutes.js` (`platforms`, `difficulty`, `trends`, `PATCH /reports/:reportId/tasks`)
- `/client/public/favicon.svg`, `/client/src/components/layout/Navbar.jsx`, `/client/src/App.jsx`
- `/client/src/services/apiClient.js`, `/client/src/services/analystService.js`, `/client/src/utils/offlineFallbackClient.js`
- `/client/src/hooks/useAnalyst.js`, `/client/src/pages/AnalystPage.jsx`
- `/client/src/components/analyst/PerformanceOverview.jsx`, `TopicHeatmap.jsx`, `StrengthsWeaknesses.jsx`, `ActionRoadmap.jsx`
- `/server/tests/unit/analyst.test.js`, `/client/src/utils/analyst.test.jsx`

## New Files
- `/server/src/models/AssistantConversation.js`
- `/server/src/services/analyst/recommendedCatalog.js`
- `/server/src/services/assistant/assistantService.js`
- `/server/src/validators/assistantValidator.js`
- `/server/src/controllers/assistantController.js`
- `/server/src/routes/assistantRoutes.js`
- `/server/tests/unit/assistant.test.js`
- `/client/src/components/common/BrandLogo.jsx`
- `/client/src/services/assistantService.js`
- `/client/src/components/assistant/FloatingAssistant.jsx`
- `/client/src/utils/assistant.test.jsx`
- `/AI_FEATURE_PROGRESS.md`

## Bugs Identified & Fixed
1. `CORS` allowed methods list omitted `PATCH`, which would block interactive study plan task toggles from browser preflight checks (`server/src/app.js` updated).
2. `assistantService.js` had a relative path typo requiring `./analyst/analystReportService` instead of `../analyst/analystReportService` (fixed).
3. Topics with 0 attempts previously surfaced under Weaknesses/Insufficient Data; separated cleanly into `notPracticedTopics` (`"Not Practiced Yet"`).

## External APIs & Data Limitations
- **Codeforces / LeetCode / CodeChef**: Public APIs vary in historical submission detail (e.g., LeetCode recent-AC feeds omit failed submissions/timestamps for older solves), so Attempt/Acceptance KPIs display `Unavailable` rather than fabricating zero or 100% ratios.
- **Gemini AI (`@google/genai`)**: Uses `gemini-4-hydrogen` with `store: false` when `GEMINI_API_KEY` is configured on the server; seamlessly falls back to the grounded deterministic offline engine when absent or unreachable.
- **Notifications**: Contest reminders operate exclusively via Google Calendar 1-hour-before event alarms (configured in Settings); Contestline does not send standalone SMTP emails.
