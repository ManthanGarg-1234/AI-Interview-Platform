# Feature Inventory & Baseline Classification (B00)

Classification legend:
- **Working correctly**: Implemented end-to-end, integrated with DB/API/UI, passing tests.
- **Working but needs improvement**: Core flow works, but has gaps in reliability, intelligence, UX, or security.
- **Partially implemented**: Some models/routes/UI exist, but missing key capabilities or integration.
- **Broken**: Contains bugs, security flaws, or non-functional paths.
- **Missing**: Not yet implemented.

---

## 1. Security, Authentication & Route Protection
| Feature | Classification | Notes |
|---|---|---|
| Candidate Registration & Login | Working but needs improvement | `auth.controller.js` works; lacks refresh token rotation, reuse detection, and server-side logout revocation. |
| Google OAuth | Working correctly | `googleAuth` / `googleCallback` with CSRF state cookie and `AuthCallbackPage.jsx`. |
| Admin Login & RBAC | Working but needs improvement | `adminAuth.controller.js` + `rbac.js` work, but share `JWT_SECRET`/`JWT_REFRESH_SECRET` with candidate auth; no audit logging on auth events; no MFA. |
| JWT Separation (Candidate vs Admin) | Missing | Both `jwt.utils.js` and `adminAuth.middleware.js` use `process.env.JWT_SECRET` and `JWT_REFRESH_SECRET`. |
| Refresh Token Rotation & Revocation | Missing | `User.model.js` has `refreshToken` field, but neither `auth.controller.js` nor `adminAuth.controller.js` persists, rotates, or revokes tokens. |
| Frontend Route Guards | Working but needs improvement | `App.jsx` has `ProtectedRoute`, `GuestRoute`, `AdminRoute`, `AdminGuestRoute`, `AdminPermissionRoute`, `CandidateRoute`, but lacks destination restoration (`state.from`), auth initialization check, `AccessDenied`, and `AdminAccessDenied` pages. |
| Candidate Route Isolation (Backend) | Partially implemented | `assessment`, `careerIntelligence`, `copilot`, `jobApplication`, `notification`, `practice` enforce `restrictTo('candidate')`, while `interview`, `resume`, `session`, `user`, `gamification`, `salaryNegotiation`, `shareReport`, `spacedRepetition`, `communicationRound` only use `protect`. |
| Socket.IO Authentication & Ownership | Working correctly | `socket.js` verifies JWT, active/banned status, and session ownership. |

## 2. Candidate Portal
| Feature | Classification | Notes |
|---|---|---|
| AI Interview Engine | Working but needs improvement | `interview.controller.js`, `session.controller.js`, `sessionEvaluationQueue.js`, `ai.service.js` support adaptive follow-ups, personalities, and background evaluation. Needs stronger rubric breakdown, provider fallback, and session recovery polish. |
| Resume Intelligence | Working but needs improvement | `resume.controller.js` + `resumeAts.service.js` support PDF parsing (`pdf-parse`), Cloudinary upload, ATS analysis, JD matching, and comparison. DOCX text extraction is missing (returns failed status). |
| Coding Preparation | Working correctly | `practice.controller.js` + `practiceCatalog.*.js` + `CodingPracticePage.jsx` provide DSA/Aptitude/SQL/Core CS practice, hints, adaptive paths, and analytics. |
| Technical Assessments | Working correctly | `assessment.controller.js` + `assessmentBank.service.js` + `TechnicalAssessmentPage.jsx`. |
| Career Readiness | Working but needs improvement | `careerIntelligence.service.js` + `ReadinessSnapshot.model.js` + `PlacementReadinessPage.jsx` compute evidence-based readiness across pillars without faking missing pillars as zero. Can be enriched with score-change explanations. |
| Career Copilot 2.0 | Working but needs improvement | `copilot.service.js` + `CopilotConversation.model.js` + `CareerCopilotPage.jsx` integrate candidate context and action confirmations. Can be deepened with weekly plan generation and cross-module recommendations. |
| Job Matching & Applications | Working but needs improvement | `jobApplication.controller.js` + `JobMatchExplorerPage.jsx` + `ApplicationTrackerPage.jsx`. Can add resume-to-application linking, follow-up reminders, and interview prep links. |
| Communication Practice | Working correctly | `communicationRound.controller.js` + `communicationRound.service.js` + `CommunicationRoundCard.jsx`. |
| Candidate Dashboard | Working but needs improvement | `user.controller.js` (`getDashboard`) + `DashboardPage.jsx`. Can unify readiness, skill gaps, active applications, and next actions cleanly. |
| Spaced Repetition & Gamification | Working correctly | `spacedRepetition.controller.js`, `gamification.controller.js`, `salaryNegotiation.controller.js`, `shareReport.controller.js`. |

## 3. Admin Portal
| Feature | Classification | Notes |
|---|---|---|
| Admin Command Center | Working but needs improvement | `admin.controller.js` (`getStats`) + `AdminDashboardPage.jsx`. Missing failed AI ops count, resume failure count, pending support cases, and recent privileged actions. |
| User Management | Working but needs improvement | `admin.controller.js` + `AdminUsersPage.jsx` support search, filter, suspend/ban, bulk actions, and delete. Missing support notes, user-specific audit history, data export, and soft-delete/restore. |
| Support Case Management | Missing | No `SupportCase` model, controller, routes, or admin/candidate UI exists. |
| AI Operations Center | Partially implemented | `getAiMetrics()` exists in `aiClient.js` and `AdminPromptsPage.jsx` manages prompts, but there is no dedicated AI Operations endpoint/view for token usage, latency, error breakdown, or retrying failed evaluations. |
| Interview & Resume Administration | Working but needs improvement | `AdminInterviewsPage.jsx`, `AdminSessionsPage.jsx`, `AdminResumesPage.jsx` allow listing and deleting, but lack detail inspection, failed-op recovery/reprocessing, and archival/restoration. |
| Content Management | Working but needs improvement | `adminTemplate.controller.js` manages `InterviewTemplate`. Missing admin management for coding/practice questions and learning resources. |
| Payments & Subscriptions | Working but needs improvement | `adminPlan.controller.js` & `adminPayment.controller.js` honestly report `unconfigured_local_ledger` when Stripe is absent. |
| Analytics & BI | Working correctly | `adminAnalytics.controller.js` + `AdminAnalyticsPage.jsx` provide real MongoDB aggregations. |
| Platform Health Monitoring | Partially implemented | `/api/health`, `/api/health/ready`, `/api/health/live` exist; no admin health dashboard endpoint aggregating DB, Redis, AI, Socket, and queue backlog. |
| Audit & Security Center | Working but needs improvement | `AuditLog.model.js` + `adminLog.controller.js` + `AdminLogsPage.jsx`. Needs append-only enforcement, actor/target/before-after metadata, regex escaping on search, and CSV/JSON export. |
| Global Admin Search | Missing | No unified `/api/admin/search` endpoint or UI search bar across users, sessions, resumes, cases, and transactions. |
| Runtime Settings | Broken (Security Bug) | `adminSettings.controller.js` exposes secret API keys in `GET /api/admin/settings` and overwrites `groq` key with `stripe` key on `PATCH`. |
