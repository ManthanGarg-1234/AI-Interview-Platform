# Final Verification Report (B00–B05)

**Verification Date:** 2026-12-17  
**Scope:** Independent, evidence-based audit of the actual Git diff, backend/frontend source code, routes, models, services, tests, lint, and production build.  
**Rule:** No feature is marked complete solely because its files exist; runtime wiring, end-to-end integration, and test evidence are explicitly separated.

---

## 1. Test, Lint & Build Evidence (Observed)

| Check | Command | Result | Notes |
|---|---|---|---|
| Backend Unit/Controller Tests | `cd backend && npm test` | **PASS** (25/25 suites, 86/86 tests) | Mocked Mongoose/AI providers; Jest exited with an open-handle/timer force-exit warning. |
| Frontend Unit/Component Tests | `cd frontend && npm test` | **PASS** (18/18 files, 33/33 tests) | No tests added for new B01/B03 frontend pages or route guards. |
| Frontend ESLint | `cd frontend && npm run lint` | **PASS** (0 errors, 0 warnings) | `eslint . --ext js,jsx --max-warnings 0` |
| Frontend Production Build | `cd frontend && npm run build` | **PASS** (`vite build`, exit 0) | 3446 modules transformed; `StudioScene` chunk is 830.52 kB. |
| Clean-DB Migration / Live Integration | — | **NOT RUN** | MongoDB Atlas cluster was unavailable/rebuilt; no live DB/Redis/OAuth/Stripe end-to-end run was executed. |

---

## 2. Verified Completed Features

1. **Candidate vs. Admin JWT Isolation**
   - `backend/src/utils/jwt.utils.js` uses separate secrets (`JWT_SECRET`/`JWT_REFRESH_SECRET` vs. `ADMIN_JWT_SECRET`/`ADMIN_JWT_REFRESH_SECRET`) and enforces `aud` (`'candidate'` vs. `'admin'`) in `verifyAccessToken` and `verifyRefreshToken`.
   - Verified in `auth.middleware.js`, `adminAuth.middleware.js`, `socket.js`, and unit-tested in `tokenSession.service.test.js`.
2. **Refresh Token Rotation, Reuse Detection & Family Revocation**
   - `backend/src/services/tokenSession.service.js` hashes refresh tokens (SHA-256), stores them on `User.refreshTokens`, rotates on `/refresh`, revokes the entire `familyId` on reuse, and logs `REFRESH_TOKEN_REUSE_DETECTED`.
   - Wired into `auth.controller.js`, `adminAuth.controller.js`, `axios.js`, and `adminAxios.js`.
3. **Candidate Route Isolation (Most Modules) & IDOR Protection**
   - `restrictTo('candidate')` is enforced on `interview`, `resume`, `session`, `communicationRound`, `salaryNegotiation`, `spacedRepetition`, `gamification`, `shareReport`, `practice`, `assessment`, `careerIntelligence`, `copilot`, `jobApplication`, `notification`, and `support` routes.
   - Ownership checks (`userId: req.user._id`) are enforced in controllers (`resume.controller.js`, `support.controller.js`, `session.controller.js`, etc.).
4. **Frontend Route Guards & Auth Recovery**
   - `frontend/src/App.jsx` implements `ProtectedRoute`, `CandidateRoute`, `AdminRoute`, `AdminGuestRoute`, `AdminPermissionRoute`, `AccessDeniedPage`, `AdminAccessDeniedPage`, `initializeAuth()`, and `state.from` destination restoration in `LoginPage.jsx` and `AdminLoginPage.jsx`.
   - `authStore.js` listens to `auth:logout` and calls `POST /api/auth/logout`; `AdminAuthContext.jsx` verifies sessions via `GET /api/admin/auth/me` on mount.
5. **DOCX + PDF Text Extraction**
   - `backend/src/utils/documentExtractor.js` extracts text from PDF (`pdf-parse`) and ZIP-based `.docx` (`word/document.xml` via `zlib`), rejects malformed buffers via magic-byte checks in `resume.controller.js`, and gives clear errors for legacy `.doc`. Unit-tested in `documentExtractor.test.js`.
6. **Career Readiness Delta & Copilot Deterministic Fallback**
   - `careerIntelligence.service.js` computes `scoreChange` and per-pillar deltas across `ReadinessSnapshot` history.
   - `copilot.service.js` falls back to `buildDeterministicFallbackReply(context, userMessage)` when Groq fails or returns invalid JSON, producing grounded guidance and `proposedTasks`.
7. **Admin Support Case & AI Ops Core Flows**
   - `SupportCase.model.js`, `support.controller.js`, `support.routes.js`, and `AdminSupportPage.jsx` implement admin case listing, filtering, status/severity updates, candidate replies, internal notes, and audit logging (unit-tested in `support.controller.test.js`).
   - `adminOps.controller.js` and `AdminAiOpsPage.jsx` display live `getAiMetrics()`, failed sessions/resumes, platform health, and trigger `enqueueSessionEvaluation` retries with audit logging.
8. **AES-256-GCM Secret Encryption & Masking in Admin Settings**
   - `crypto.utils.js` implements AES-256-GCM (`enc:v1:...`), tested in `crypto.utils.test.js`, and `adminSettings.controller.js` encrypts API/storage secrets on save and masks them on `GET /api/admin/settings` (fixing the prior `stripe`→`groq` overwrite bug).
9. **Append-Only AuditLog & Regex Escaping**
   - `AuditLog.model.js` blocks `updateOne`, `updateMany`, `findOneAndUpdate`, `deleteOne`, `deleteMany`, `findOneAndDelete` via Mongoose pre-hooks; `adminLog.controller.js` escapes `$regex` search input.

---

## 3. Incomplete Features (Implemented Partially or Unwired)

| Feature | Actual State | Gap Identified |
|---|---|---|
| **Background Job Queue (`B04`)** | `BackgroundJob.model.js` & `jobQueue.service.js` exist with unit tests only | **Not wired to any production workflow.** `registerJobHandler` / `enqueueJob` are never called outside tests; `sessionEvaluationQueue.js` still uses an in-memory array; no startup recovery for `queued`/`running`/`failed` jobs after server restart. |
| **Notification Delivery (`B04`)** | `notification.service.js` & `User.notificationPreferences` exist | **Not wired.** `sendNotification` is never called by any controller; no email transport (SMTP/Resend) is implemented; no candidate API/UI exists to update `notificationPreferences`. |
| **Candidate Support UI (`B03`)** | Backend `/api/support` routes exist | **No candidate frontend UI** to create or reply to support cases. |
| **Admin User Ops, Global Search, Log Export, Jobs & Connection Test UI (`B03`/`B04`)** | Backend endpoints + `admin.service.js` methods exist | **No UI wired.** `AdminUsersPage.jsx`, `AdminLogsPage.jsx`, `AdminSettingsPage.jsx`, and `AdminTopbar.jsx` do not call `searchAdminGlobal`, `exportAdminLogs`, `getAdminUserAudit`, `exportAdminUserData`, `addAdminUserNote`, `softDeleteAdminUser`, `restoreAdminUser`, `test-connection`, or `/admin/jobs`. |
| **Admin ATS Page (`B03`)** | `AdminAtsPage.jsx` | Still a "Coming soon" placeholder. |
| **Admin MFA (`B01`)** | Not implemented | Mentioned in B01 ("where feasible"); no MFA flow exists for admins. |
| **Resume OCR (`B02`)** | Not implemented | Scanned image-only PDFs fail with "No selectable text was found". |

---

## 4. Security Vulnerabilities & Risks

1. **`POST /api/admin/auth/logout` Missing `protectAdmin` (MEDIUM)**
   - **File:** `backend/src/routes/admin.routes.js:89`, `backend/src/controllers/adminAuth.controller.js:82-98`
   - **Issue:** `adminLogout` has no `protectAdmin` middleware, so `req.admin` is `undefined`. Calling logout without `refreshToken` in the body revokes nothing, and `ADMIN_LOGOUT` is never recorded in `AuditLog`.
2. **`/api/users/*` Missing `restrictTo('candidate')` (LOW–MEDIUM)**
   - **File:** `backend/src/routes/user.routes.js:26`
   - **Issue:** Uses `protect` without `restrictTo('candidate')`, allowing an account with an admin role (if issued a candidate token) to hit candidate dashboard/preparation-plan endpoints.
3. **Encryption Key Coupled to `JWT_SECRET` When `SETTINGS_ENCRYPTION_KEY` Is Unset (MEDIUM)**
   - **File:** `backend/src/utils/crypto.utils.js:6`
   - **Issue:** Falls back to `process.env.JWT_SECRET` (or a static string). Rotating `JWT_SECRET` in production without setting a dedicated `SETTINGS_ENCRYPTION_KEY` will silently break decryption of stored `SystemSetting` secrets.
4. **Admin JWT Secret Fallback Coupling & Hardcoded Refresh Expiry (LOW–MEDIUM)**
   - **File:** `backend/src/utils/jwt.utils.js:7-14`, `backend/src/services/tokenSession.service.js:13-16`
   - **Issue:** If `ADMIN_JWT_SECRET` / `ADMIN_JWT_REFRESH_SECRET` are omitted in production, they derive from `JWT_SECRET` / `JWT_REFRESH_SECRET`. `parseRefreshExpiryDate` hardcodes 7/30 days instead of reading `ADMIN_JWT_REFRESH_EXPIRE` / `JWT_REFRESH_EXPIRE`.
5. **LocalStorage Token Storage (Design Tradeoff)**
   - **Files:** `frontend/src/store/authStore.js`, `frontend/src/context/AdminAuthContext.jsx`
   - **Issue:** Access and refresh tokens are stored in `localStorage` (not `HttpOnly` cookies), making them readable if an XSS vulnerability is ever introduced.
6. **Soft-Deleted Users Still Returned in `getAllUsers` (LOW)**
   - **File:** `backend/src/controllers/admin.controller.js:287-336`
   - **Issue:** `getAllUsers` does not filter `deletedAt: null` or expose a `deleted` filter tab, so soft-deleted accounts appear indistinguishable from inactive accounts.

---

## 5. Missing Tests

- **Backend Integration / HTTP Tests Missing:**
  - End-to-end HTTP (`supertest`) tests for `auth.controller.js` and `adminAuth.controller.js` refresh rotation, reuse detection, and logout revocation.
  - Cross-user IDOR and role-isolation tests across `interview`, `resume`, `session`, `user`, and `admin` routes.
  - Controller tests for `adminOps.controller.js`, `adminSettings.controller.js` (encryption/masking), and `admin.controller.js` (soft-delete/restore/export).
  - Clean-database Mongoose index & schema migration verification.
- **Frontend Tests Missing:**
  - Route guard tests for `ProtectedRoute`, `CandidateRoute`, `AdminRoute`, `AdminPermissionRoute`, `AccessDeniedPage`, `AdminAccessDeniedPage`, and post-login `state.from` restoration.
  - Component tests for `AdminSupportPage.jsx` and `AdminAiOpsPage.jsx`.

---

## 6. Database & Migration Risks

- **No formal migration runner:** Mongoose auto-creates collections/indexes. Existing `User` documents will default `deletedAt: null`, `refreshTokens: []`, and `notificationPreferences` safely.
- **`BackgroundJob.idempotencyKey` unique sparse index:** Must be built cleanly on empty/clean collections; if duplicate `null` values are ever inserted without `undefined` omission, index creation can fail.
- **`AuditLog` pre-hooks:** Protect against Mongoose `updateOne`/`deleteOne`/`findOneAndUpdate`/`findOneAndDelete`, but not `bulkWrite` or direct database console edits.

---

## 7. Production Deployment Blockers

1. **Dedicated secrets required in production `.env`:** `JWT_SECRET`, `JWT_REFRESH_SECRET`, `ADMIN_JWT_SECRET`, `ADMIN_JWT_REFRESH_SECRET`, and `SETTINGS_ENCRYPTION_KEY` must all be distinct, non-empty, 32+ char secrets.
2. **Background job durability:** Because `jobQueue.service.js` is unwired and `sessionEvaluationQueue.js` is in-memory, server restarts drop queued interview evaluations.
3. **MongoDB Atlas connectivity:** `MONGO_URI` must be reachable and seeded (`npm run seed:practice` + `seedAdmin.js`).

---

## 8. Exact Files Requiring Fixes & Prioritized Remediation Plan

### P0 – Security & Correctness Fixes
1. `backend/src/routes/admin.routes.js` & `backend/src/controllers/adminAuth.controller.js` — Attach `protectAdmin` (or verify bearer/body token) on `POST /api/admin/auth/logout` so `ADMIN_LOGOUT` is audited and tokens revoke reliably.
2. `backend/src/utils/crypto.utils.js` & `backend/.env.example` — Require `SETTINGS_ENCRYPTION_KEY` in production (do not silently couple to `JWT_SECRET`).
3. `backend/src/utils/jwt.utils.js` — Require distinct `ADMIN_JWT_SECRET` and `ADMIN_JWT_REFRESH_SECRET` in production (`NODE_ENV === 'production'`).
4. `backend/src/routes/user.routes.js` — Enforce `restrictTo('candidate')` on candidate-specific user routes (`/dashboard`, `/preparation-plan`, `/profile/analyze`).

### P1 – Wiring & Operational Completeness
5. `backend/src/services/sessionEvaluationQueue.js`, `backend/src/services/jobQueue.service.js`, `backend/src/server.js` — Register durable job handlers on startup, recover `queued`/`running` `BackgroundJob` records on boot, and route heavy tasks (evaluations, exports, notifications) through `enqueueJob`.
6. `backend/src/services/notification.service.js`, `backend/src/controllers/user.controller.js`, `backend/src/controllers/jobApplication.controller.js`, `backend/src/controllers/support.controller.js` — Call `sendNotification` on key events and add candidate `notificationPreferences` endpoints + email transport when SMTP is configured.
7. `frontend/src/pages/admin/AdminUsersPage.jsx`, `AdminLogsPage.jsx`, `AdminSettingsPage.jsx`, `AdminTopbar.jsx` — Wire the unused `admin.service.js` functions (`searchAdminGlobal`, `exportAdminLogs`, `getAdminUserAudit`, `exportAdminUserData`, `addAdminUserNote`, `softDeleteAdminUser`, `restoreAdminUser`, `test-connection`).
8. `frontend/src/pages/` — Add a candidate Support Cases view wired to `/api/support` and a Notification Preferences section in `ProfilePage.jsx`.

### P2 – Test Coverage & Cleanup
9. Add backend `supertest` integration tests for auth rotation/reuse, IDOR, `adminOps`, and `adminSettings`, plus frontend Vitest specs for `App.jsx` route guards, `AdminSupportPage.jsx`, and `AdminAiOpsPage.jsx`.
10. Update `backend/src/controllers/admin.controller.js` (`getAllUsers`) to support filtering soft-deleted users (`deletedAt`).
