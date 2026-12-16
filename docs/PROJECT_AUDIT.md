# CareerPrepAI — Repository Audit (B00 Baseline)

**Repository Path:** `c:\Users\hp\Downloads\AI-Interviewer-main`  
**Audit Date:** 2026-12-07  
**Git Branch:** `main` (clean working tree at baseline, commits `9b4ce19`, `43f04d4`)

---

## 1. Architecture & Technology Stack

- **Monorepo Layout:** Root `package.json` (`concurrently`) + `backend/` (Node.js + Express + Mongoose) + `frontend/` (React 18 + Vite + Tailwind CSS).
- **Backend:** Express `4.18.3`, Mongoose `8.2.3`, Socket.IO `4.8.3`, Redis `6.1.0` (official `redis` client with `REDIS_ENABLED` toggle), `groq-sdk`, `@langchain/*`, `cloudinary`, `pdf-parse`, `winston`, `helmet`, `express-rate-limit`, `express-validator`, `jest`.
- **Frontend:** React `18.3.1`, Vite `5.2.8`, Tailwind CSS `3.4.3`, React Router `6.22.3`, TanStack Query `5.100.5`, Zustand `4.5.2`, Framer Motion `11.1.3`, Recharts `2.12.3`, Lucide React, Socket.IO Client `4.8.3`, Vitest `1.6.1`, ESLint `8.57.0`.

---

## 2. Baseline Verification Results

| Check | Command | Result |
|---|---|---|
| Backend Unit/Integration Tests | `cd backend && npm test` | **PASS** — 12 test suites, 47 tests passed |
| Frontend Unit Tests | `cd frontend && npm test` | **PASS** — 14 test files, 28 tests passed |
| Frontend Lint | `cd frontend && npm run lint` | **PASS** — 0 errors, 0 warnings |
| Frontend Production Build | `cd frontend && npm run build` | **PASS** — Vite build succeeded (`dist/`) |

---

## 3. Repository Inventory & Audit Findings

### 3.1 Working Functionality
- **Authentication & OAuth:** JWT access + refresh tokens, Google OAuth 2.0 with CSRF `state` cookie, password change invalidation (`passwordChangedAt`), `protect` and `restrictTo` middleware.
- **Admin Portal & RBAC:** Separate `AdminAuthContext`, `adminAuth.middleware.js`, `rbac.js` permission map, 13 admin pages (dashboard, users, interviews, sessions, resumes, ATS, subscriptions, payments, analytics, settings, prompts, logs).
- **Interview & Session Core:** `Interview.model.js`, `Session.model.js`, `interview.controller.js`, `session.controller.js`, `sessionEvaluationQueue.js` background evaluation queue, adaptive follow-up endpoint, Socket.IO `live_answer` streaming with JWT handshake auth and per-user/session rate limiting.
- **Resume & ATS:** Cloudinary upload with magic-byte validation (`%PDF-`, `PK`, `D0CF11E0`), PDF text extraction, `parseResumeAndJD`, `resumeAts.service.js`, `ResumeAtsPanel.jsx`.
- **Practice & Spaced Repetition:** `PracticeQuestion` & `PracticeProgress` models, curated catalogs (DSA, SQL, Aptitude, Reasoning, Verbal, Core CS, Fundamentals), `spacedRepetition.service.js`, `ReviewQueueCard.jsx`.
- **Job Tracker & Communication:** `JobApplication.model.js` & controller, `communicationRound.service.js` & `CommunicationRoundCard.jsx`, `salaryNegotiation.service.js`, `gamification.service.js`, `shareReport.controller.js` + `PublicReportPage.jsx`.
- **Design System:** Warm Amber CSS token foundation in `frontend/src/index.css` (light cream `#F7F1E8`, dark espresso `#292321`, amber `#D99A32`), `Sidebar.jsx`, `ThemeToggle.jsx`.

### 3.2 Partially Implemented Functionality
- **P0.1 Interview Engine 2.0:** Supports basic resume/JD context, language, difficulty, and follow-ups, but lacks interviewer personalities, configurable interview modes (e.g., rapid-fire, deep-dive, structured panel), explicit persistent session recovery state (current question index, remaining timer, draft answers), socket reconnection room/state sync, and rich previous-session comparison UI/API.
- **P0.2 Evaluation Engine 2.0:** `sessionEvaluationQueue.js` & `evaluateAnswer` exist, but need strict schema validation for AI outputs, STAR structure scoring for behavioral answers, model-answer comparison, confidence/insufficient-evidence indicators, and structured rubric consistency across all question types.
- **P0.6 / P1.3 Resume Intelligence 2.0:** Single-resume ATS scoring exists, but lacks resume version history/parent-version linking, side-by-side version comparison, weak bullet detection & rewriting, and downloadable analysis reports.
- **P1.1 Adaptive Learning:** `PreparationPlan` and `spacedRepetition.service.js` exist, but lack topic-wise mastery tracking, mistake-based revision queues, and integration with Career Intelligence.
- **P1.2 DSA Preparation Tracker:** `CodingPracticePage.jsx` and `practiceCatalog.dsa.js` exist, but lack dedicated DSA progress analytics, Striver Sheet view, structured approach/time/space complexity notes, and AI conceptual hints/explanations.
- **P1.4 Job Tracker 2.0:** `JobApplication` has `reminderAt` and `interviewSchedule`, but lacks calendar view, duplicate-free upcoming interview/follow-up notifications, status history, and application analytics.
- **P1.5 AI Communication Coach:** `CommunicationRoundCard.jsx` exists as a dashboard card, but lacks filler/repeated word analysis, speaking pace (WPM when measurable), consistency & progress-over-time tracking.
- **P1.6 Technical Knowledge Assessments:** Core CS & SQL questions exist in `practiceCatalog`, but there is no dedicated timed assessment engine for DBMS, OS, CN, OOP, SQL, and System Design with accuracy tracking and weak-topic integration.

### 3.3 Missing Functionality
- **P0.3 Unified Career Intelligence Engine:** No `SkillEvidence` or `ReadinessSnapshot` models, no centralized evidence aggregation service, no provenance/freshness tracking.
- **P0.4 Placement Readiness Center:** `user.profile.readiness` is an unstructured `Mixed` field; no dedicated evidence-based Placement Readiness Center page or 6-pillar breakdown with missing-assessment handling.
- **P0.5 AI Career Copilot:** No `CopilotConversation` model, no context-assembly service, no tool/action execution layer with confirmation, no Copilot UI.
- **Notification System:** No `Notification` model or candidate notification center for follow-up reminders and upcoming interviews.

### 3.4 Security Vulnerabilities & Remediation (Addressed in B00)
1. **Populated `.env` files in archive:** `backend/.env` and `frontend/.env` contain populated values in the workspace (not tracked in git history, ignored by `.gitignore`). All credentials must be treated as compromised and rotated.
2. **Hardcoded Admin Credentials:** `backend/src/scripts/seedAdmin.js` contained hardcoded email/password (`passwore123`) and printed plaintext password to stdout. **Remediated in B00.**
3. **Admin Role Mismatch:** `adminAuth.controller.js` allowed `['admin', 'super_admin', 'support', 'content_manager']` while `adminAuth.middleware.js` only allowed `['admin', 'super_admin']`. **Remediated in B00.**
4. **Debug Route Exposed:** `POST /api/resumes/chunk-preview` was unconditionally registered in `resume.routes.js`. **Gated to non-production in B00.**

### 3.5 Database Inconsistencies
- `User.profile.analysis` and `User.profile.readiness` use untyped `Mixed` schemas.
- `Resume` lacks `versionGroupId`, `versionNumber`, `parentResumeId`, and `analysisHistory`.
- `Session` lacks explicit `currentQuestionIndex`, `remainingSeconds`, `lastActivityAt`, and `reconnectionCount` for reliable refresh/socket recovery.

---

## 4. Batch Dependency Plan

1. **B00 — Security & Baseline** (Current): Audit, credential exposure report, `seedAdmin.js` remediation, RBAC role alignment, docs.
2. **B01 — Interview Engine 2.0**: Depends on B00. Extends `Interview`, `Session`, `ai.service.js`, `socket.js`, `NewInterviewPage`, `InterviewSessionPage`.
3. **B02 — Evaluation Engine 2.0**: Depends on B01. Strict rubric schemas, STAR evaluation, model-answer comparison, confidence & insufficient-evidence handling.
4. **B03 — Career Intelligence Engine & Placement Readiness Center**: Depends on B01–B02. Introduces `SkillEvidence`, `ReadinessSnapshot`, `SkillMastery`, `careerIntelligence.service.js`, and Readiness Center UI.
5. **B04 — AI Career Copilot**: Depends on B03. Introduces `CopilotConversation`, context retrieval, controlled tools with confirmation, prompt-injection defense, and Copilot UI.
6. **B05 — Resume Intelligence 2.0**: Depends on B03 (feeds `SkillEvidence`). Versioning, comparison, weak bullet rewrite, downloadable reports.
7. **B06 — Adaptive Learning & DSA Tracker**: Depends on B03. Mastery tracking, mistake revision, Striver Sheet & DSA notes/hints/analytics (no code editor).
8. **B07 — Job Tracker 2.0 & Communication Coach**: Depends on B03. `Notification` model, calendar view, status history, communication pace/filler analytics.
9. **B08 — Technical Knowledge Assessments**: Depends on B03 & B06. `TechnicalAssessment` model, timed quizzes for DBMS/OS/CN/OOP/SQL/System Design.
10. **B09 — UI/UX Refinement**: Warm Amber token parity, light/dark, responsive, WCAG 2.2 AA, preserving existing layout.
11. **B10 — Final Release Verification**: Full regression suite, lint, build, security review, deployment docs.
