# Implementation Roadmap

## Sequence
- **B00 – Complete Project Audit and Baseline** (Completed)
  - Full inspection, 6 baseline documents, test & build verification.
- **B01 – Security, Authentication and Protected Routes** (Next)
  - Separate candidate & admin JWT secrets + audience claims.
  - Refresh token rotation, reuse detection, server-side revocation & logout.
  - Candidate-only `restrictTo('candidate')` across all candidate routes; IDOR verification.
  - Frontend route guards (`ProtectedRoute`, `CandidateRoute`, `AdminRoute`, `AdminGuestRoute`, `AdminPermissionRoute`), `AccessDenied`, `AdminAccessDenied`, auth initialization, destination restoration, `auth:logout` sync.
  - Admin audit trail (`AuditLog` append-only, actor/target/before/after, login/logout/failed-login logging).
  - Fix `adminSettings.controller.js` secret exposure and regex escaping in `adminLog.controller.js`.
- **B02 – Candidate Portal Intelligence**
  - DOCX parsing support (`mammoth` or lightweight XML/zip extractor without heavy bloat) + structured resume section extraction & error recovery.
  - AI Interview Engine: rubric breakdown, provider fallback, prompt/model version tracking.
  - Career Readiness & Career Copilot 2.0: deeper cross-module context, weekly plan generation, score-change explanations.
  - Job Matching & Applications: resume linking, follow-up reminders, interview prep links.
  - Unified Candidate Dashboard integration.
- **B03 – Complete Admin Portal Upgrade**
  - Admin Command Center real metrics (AI failures, resume failures, pending support cases, recent privileged actions).
  - User Management: support notes, user audit history, data export, soft delete/restore.
  - Support Case Management system (backend + admin UI).
  - AI Operations Center (metrics, token consumption, latency, retry failed evaluations).
  - Interview/Resume inspection & reprocessing, Content Management, Global Admin Search, Platform Health endpoint, Audit export.
- **B04 – Integrations and Platform Reliability**
  - Background job ledger with retry, idempotency, dead-letter handling.
  - Unified Notification service with preferences and delivery tracking.
  - Observability, structured logging, secret encryption, runtime config history & connection testing.
- **B05 – Final Integration and Quality Assurance** (Completed baseline)
  - Full backend & frontend test suites, production build, security & route verification, final report.

## Post-Verification Remediation Phases
- **PHASE 1 – P0 Security and Correctness** (Completed)
  - Admin logout auth (supports expired admin access tokens + refresh token verification, rejects candidate tokens, revokes token family, logs `ADMIN_LOGOUT`).
  - Dedicated `SETTINGS_ENCRYPTION_KEY` in production + legacy key decryption compatibility.
  - Fail-fast production validation for distinct `ADMIN_JWT_SECRET` / `ADMIN_JWT_REFRESH_SECRET` and `SETTINGS_ENCRYPTION_KEY`.
  - Configured refresh-token expiry parsing (`JWT_REFRESH_EXPIRE`, `ADMIN_JWT_REFRESH_EXPIRE`).
  - `restrictTo('candidate')` on `/api/users/*`.
- **PHASE 2 – P1 Background Jobs** (Completed)
  - Atomic MongoDB `BackgroundJob` claiming (`findOneAndUpdate`), worker lease + expiration recovery, timeouts, exponential backoff, dead-lettering, and graceful shutdown (`jobQueue.service.js`, `server.js`).
  - Registered `session_evaluation`, `user_data_export`, and `notification_dispatch` handlers (`jobHandlers.js`); wired `sessionEvaluationQueue.js` to durable `BackgroundJob`s when DB is ready.
  - Wired `GET /api/admin/jobs` (excluding `payload`) into `AdminAiOpsPage.jsx`.
- **PHASE 3 – P1 Notifications** (Pending Approval)
- **PHASE 4 – P1 Frontend and Admin Integration** (Pending Approval)
