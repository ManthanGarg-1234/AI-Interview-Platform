# CareerPrepAI — Changelog

## 2026-12-07 — Complete Platform Upgrade (B00–B10)
- **B00 (Security & Baseline):** Audited repository and exposed credentials; remediated `seedAdmin.js` to remove hardcoded passwords and plaintext logging; aligned `adminAuth.middleware.js` RBAC roles; gated `/api/resumes/chunk-preview` to non-production; created baseline audit & schema docs.
- **B01 (Interview Engine 2.0):** Added `interviewMode`, `interviewerPersonality`, `adaptiveDifficultyEnabled`, persistent session recovery (`PATCH /api/sessions/:id/state` + `localStorage` draft), and Socket.IO `join_session` reconnection sync.
- **B02 (Evaluation Engine 2.0):** Added `confidence`, `evidenceSufficiency` deterministic guardrails, `modelAnswerComparison`, `evaluationSummary`, and `historicalComparison`.
- **B03 (Career Intelligence & Readiness Center):** Added `SkillEvidence`, `ReadinessSnapshot`, `careerIntelligence.service.js`, `/api/career-intelligence/*`, and `/readiness` page.
- **B04 (AI Career Copilot):** Added `CopilotConversation`, candidate-scoped context assembly, confirmation-gated learning task creation, rate limiting, and `/copilot` page.
- **B05 (Resume Intelligence 2.0):** Added resume versioning (`versionGroupId`, `versionNumber`, `versionLabel`), `analysisHistory`, `/api/resumes/compare`, and `/api/resumes/:id/report` Markdown export.
- **B06 (Adaptive Learning & DSA Tracker):** Added `SkillMastery`, `approachNotes`, `timeComplexity`/`spaceComplexity` notes, AI conceptual hints (`/api/practice/questions/:id/hint`), and DSA analytics (`/api/practice/analytics`).
- **B07 (Job Tracker 2.0 & Communication Coach):** Added `Notification` model with `dedupeKey` deduplication, `statusHistory`, calendar view, filler/repeated word & optional WPM metrics, and communication history.
- **B08 (Technical Knowledge Assessments):** Added `TechnicalAssessment`, 6-subject quiz bank (DBMS, OS, CN, OOP, SQL, System Design), timed quiz runner (`/assessments`), and `SkillMastery` integration.
- **B09–B10 (UI/UX & Verification):** Verified Warm Amber light/dark parity, added frontend/backend test suites, ran full lint, test, and production build checks.
