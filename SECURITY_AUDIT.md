# Security Audit (B00 Baseline)

All findings below are verified against the actual source code in `backend/src/` and `frontend/src/`.

---

## Critical & High Findings

### 1. Shared JWT Secret Between Candidate and Admin Authentication (HIGH)
- **Files**: `backend/src/utils/jwt.utils.js` (lines 7, 16), `backend/src/middleware/adminAuth.middleware.js` (line 38), `backend/src/controllers/adminAuth.controller.js` (lines 14-15, 80, 103).
- **Issue**: Both candidate and admin tokens are signed and verified with `process.env.JWT_SECRET` and `process.env.JWT_REFRESH_SECRET`.
- **Risk**: Compromising or misissuing a candidate secret/token weakens isolation between candidate and admin boundaries.
- **Remediation (B01)**: Introduce `ADMIN_JWT_SECRET` and `ADMIN_JWT_REFRESH_SECRET` (with safe fallback warning in dev/test only if unset, or distinct derived/configured secrets) and include token audience/type (`tokenType: 'candidate' | 'admin'`).

### 2. No Refresh Token Rotation, Reuse Detection, or Server-Side Revocation (HIGH)
- **Files**: `backend/src/controllers/auth.controller.js` (lines 144-178), `backend/src/controllers/adminAuth.controller.js` (lines 67-108), `backend/src/models/User.model.js` (line 130).
- **Issue**: Refresh tokens are stateless JWTs that are never stored, hashed, rotated, or invalidated on `/logout` or `/refresh`.
- **Risk**: Stolen refresh tokens remain valid until `JWT_REFRESH_EXPIRE` (30d) even after logout or token theft.
- **Remediation (B01)**: Store hashed refresh token families/JTI records on `User` (or a `RefreshToken` collection), rotate on every `/refresh`, detect reuse of an already-rotated token (revoking the family), and revoke on `/logout`.

### 3. Admin Settings Endpoint Exposes Secret Keys & Has Assignment Bug (HIGH)
- **Files**: `backend/src/controllers/adminSettings.controller.js` (lines 50-53, 81).
- **Issue**:
  1. `GET /api/admin/settings` returns the full `SystemSetting` document including `security.apiKeys.groq`, `security.apiKeys.stripe`, `storage.cloudinary.apiSecret`, and `storage.aws.secretKey`.
  2. Line 81 has a copy-paste bug: `if (security.apiKeys.stripe !== undefined) settings.security.apiKeys.groq = security.apiKeys.stripe;`.
- **Remediation (B01/B04)**: Mask secrets in `GET /api/admin/settings` (return boolean `*Configured` flags or last-4 masked values), encrypt secrets at rest, and fix line 81.

### 4. Candidate-Only Routes Missing `restrictTo('candidate')` (MEDIUM)
- **Files**: `backend/src/routes/interview.routes.js`, `resume.routes.js`, `session.routes.js`, `user.routes.js`, `gamification.routes.js`, `salaryNegotiation.routes.js`, `shareReport.routes.js`, `spacedRepetition.routes.js`, `communicationRound.routes.js`.
- **Issue**: These routes only apply `protect` without `restrictTo('candidate')`, allowing admin accounts to call candidate endpoints.
- **Remediation (B01)**: Apply `restrictTo('candidate')` consistently on candidate-only routes (keeping `/api/auth/me` and `/api/users/profile` appropriate to their role).

### 5. Unescaped Regex in Admin Log Search (MEDIUM)
- **Files**: `backend/src/controllers/adminLog.controller.js` (lines 30-33).
- **Issue**: `req.query.search` is passed directly to `$regex` without `escapeRegex`, enabling ReDoS via crafted regex patterns.
- **Remediation (B01/B03)**: Escape regex metacharacters and bound search string length.

### 6. Frontend Auth State Desync & Missing Destination Restoration (MEDIUM)
- **Files**: `frontend/src/store/authStore.js`, `frontend/src/lib/axios.js`, `frontend/src/App.jsx`.
- **Issue**:
  1. `authStore.logout()` does not call `POST /api/auth/logout`.
  2. `axios.js` dispatches `auth:logout` on refresh failure, which `authStore.js` never listens to, leaving `isAuthenticated: true` in memory until reload.
  3. `ProtectedRoute` and `AdminRoute` do not preserve `location` for post-login redirect.
  4. `AdminPermissionRoute` and `CandidateRoute` silently redirect instead of rendering dedicated `AdminAccessDenied` / `AccessDenied` pages.
- **Remediation (B01)**: Fix all four in `authStore.js`, `axios.js`, `adminAxios.js`, `AdminAuthContext.jsx`, and `App.jsx`.

### 7. Missing Admin Auth Audit Logging & Privileged Action Trail (MEDIUM)
- **Files**: `backend/src/controllers/adminAuth.controller.js`, `backend/src/controllers/admin.controller.js`.
- **Issue**: Admin login, failed login, logout, user updates, and deletions are not consistently recorded in `AuditLog` with actor, target, outcome, and before/after state.
- **Remediation (B01)**: Add centralized `recordAuditEvent` helper and log all auth & privileged admin actions.
