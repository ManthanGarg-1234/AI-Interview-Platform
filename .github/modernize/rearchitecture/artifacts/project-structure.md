# Project Structure and Functional Scope

## Project classification

Full-stack web application: a React single-page frontend and a Node.js/Express API with Socket.IO, MongoDB persistence, and integrations for LLMs and file storage. The root is a two-app repository, not a package-managed workspace: root scripts coordinate independent `backend/` and `frontend/` packages.

## Repository layout

| Area | Responsibility |
|---|---|
| `backend/src/server.js` | Backend process entry point; loads environment, connects MongoDB/optional Redis, starts HTTP server and attaches Socket.IO. |
| `backend/src/app.js` | Express setup: request ID, security headers, compression, CORS, rate limits, parsers, logging, health routes, API route registration and error handling. |
| `backend/src/config/` | MongoDB, Redis, Cloudinary, Groq, and logger setup. |
| `backend/src/routes/` | 17 Express routers, mounted under `/api`; route-level auth, role, permission and validation middleware. |
| `backend/src/controllers/` | Request handlers for candidate, AI, career, and admin workflows. |
| `backend/src/services/` | AI orchestration, evaluation, RAG/chunking, career intelligence, practice, notifications, communication, salary negotiation, and related business logic. |
| `backend/src/models/` | 21 Mongoose model files for user, interview, learning, career, and administration data. |
| `backend/src/middleware/` | Candidate/admin auth, RBAC, validation, upload, logging and error handling. |
| `backend/src/scripts/` | Admin and practice seed commands. |
| `backend/src/utils/` | Application errors, JWT helpers, normalization, and recommendation helpers. |
| `frontend/src/main.jsx` | React bootstrap: BrowserRouter, TanStack Query, app/admin contexts, motion configuration and toast UI. |
| `frontend/src/App.jsx` | Lazy-loaded page imports, route tree and guest/candidate/admin/permission guards. |
| `frontend/src/pages/` | Candidate, public, and admin page screens. |
| `frontend/src/components/`, `layouts/` | Shared candidate/admin UI and shells. |
| `frontend/src/context/`, `hooks/`, `store/` | App state, auth contexts/hooks and persisted Zustand auth store. |
| `frontend/src/services/`, `lib/` | API service wrappers and separate candidate/admin Axios clients. |
| `frontend/src/index.css`, `tailwind.config.js` | Design tokens, theme styles, and Tailwind theme extensions. |
| `docs/` | Feature, API, architecture, schema, deployment, testing and audit documents. |

### Tracked source footprint

Counts are from tracked files under `backend/src/` and `frontend/src/`; they exclude `node_modules`, build output and other generated files.

| Backend layer | Files |
|---|---:|
| Controllers | 33 |
| Services | 34 |
| Models | 21 |
| Routes | 17 |
| Middleware | 9 |
| Config | 5 |
| Utilities | 4 |
| Scripts | 3 |
| Entry points and tests | 5 |
| **Backend total** | **131 JavaScript files** |

| Frontend layer | Files |
|---|---:|
| Pages | 46 |
| Components | 24 |
| Context | 5 |
| Hooks | 6 |
| Services | 5 |
| Layouts | 3 |
| Constants | 2 |
| API libraries | 2 |
| Utilities | 2 |
| Store, test setup, app entry/routing, styles | 5 |
| **Frontend total** | **100 files** (78 JSX, 21 JS, 1 CSS) |

These are source-file counts, not counts of screens, endpoints, or business capabilities. The frontend count includes colocated tests.

## Entry points and configuration

- **Backend:** `backend/src/server.js` starts port `5000` by default; `backend/src/app.js` also defines liveness/readiness/health HTTP endpoints at `/api/health/live`, `/api/health/ready`, and `/api/health`.
- **Frontend:** `frontend/index.html` loads `frontend/src/main.jsx`; Vite serves port `5173` by default and proxies `/api` to `http://localhost:5000`.
- **Candidate and public page routes:** `/`, `/reports/public/:token`, `/report/:token`, `/auth/callback`, `/login`, `/register`, `/dashboard`, `/interviews`, `/interviews/new`, `/interviews/:id/session`, `/sessions/:id/results`, `/sessions`, `/resumes`, `/profile`, `/student/coding-practice`, `/assessments`, `/applications`, `/job-match`, `/skill-gaps`, `/readiness`, `/copilot`.
- **Admin page routes:** `/admin/login`, `/admin`, `/admin/users`, `/admin/interviews`, `/admin/resumes`, `/admin/sessions`, `/admin/ats`, `/admin/subscription`, `/admin/payments`, `/admin/analytics`, `/admin/settings`, `/admin/prompts`, `/admin/logs`.
- **Main configuration:** root/backend/frontend `package.json`; backend/frontend `.env.example`; `frontend/vite.config.js`; `frontend/tailwind.config.js`; `frontend/postcss.config.js`; `frontend/.eslintrc.cjs`; `frontend/vercel.json`; `.gitignore`.
- **Backend configuration variables:** MongoDB URI; candidate/admin JWT secrets and lifetimes; Groq model/API key and AI timeout; optional OpenAI API key; Cloudinary credentials; client origin and OAuth; request rate limits; Redis enable/required flags and URL; compression settings.
- **Frontend configuration variables:** `VITE_API_URL` and `VITE_APP_NAME`. Vite falls back to relative `/api`.
- The package manifests do not declare an `engines` constraint. The README documents Node.js 18+, while the analysis environment reported Node.js `v26.13.1` and npm `11.20.0`; those environment versions are observations, not a project compatibility test.

## Functional areas evidenced in current source

### Candidate experience

1. **Identity and account:** email/password registration and login, Google OAuth callback, refresh/logout, profile editing, avatar upload/removal, language preferences, password change, and user dashboard.
2. **Resume management and job alignment:** PDF/DOC/DOCX upload, parse, default/delete, resume/JD ATS-style scoring, keyword match/gap display, resume version metadata/comparison, and downloadable analysis report. Parsing/analysis features depend on configured providers and supported file content.
3. **AI interview creation and sessions:** role/JD/resume-driven interview configuration, generated questions, technical/behavioral/situational/HR/culture-fit categories, modes and interviewer personalities, timed session state, answer submission/evaluation, adaptive follow-ups, retrying failed evaluations, answer notes/bookmarks, feedback correction, session history/insights and results.
4. **Live interview interaction:** authenticated Socket.IO session joining/state sync and streamed AI follow-up/acknowledgment chunks. Socket transport is attached to the backend HTTP server.
5. **Practice and learning:** catalog-based DSA, Core CS, SQL, fundamentals, aptitude, reasoning and verbal practice; question filtering; answer/reveal/hint flows; progress, bookmarks, notes, analytics, XP and spaced-repetition queues.
6. **Technical assessments:** timed quizzes across DBMS, Operating Systems, Computer Networks, OOP, SQL and System Design, with history, scoring and weak-topic results.
7. **Career intelligence/readiness:** six evidence pillars (DSA, technical interview, Core CS, resume, communication and role alignment), readiness history, evidence provenance, weaknesses, skill gaps and recommended actions.
8. **Career Copilot and preparation plans:** candidate-context-grounded conversations and suggested prompts; proposed learning-plan changes require explicit confirmation before application.
9. **Communication and negotiation practice:** communication-round prompts/submissions/history, plus salary-negotiation conversation turns and evaluation.
10. **Job application tracking:** candidate-owned applications, status changes, calendar events, scheduled interview rounds, reminders, resume/session links and notifications.
11. **Gamification and sharing:** XP, levels, streaks, badges, leaderboard, and tokenized public session reports with owner-controlled share creation/revocation.

### Administrator experience

Separate admin login/refresh/logout and token storage, role/permission checks, dashboard statistics, user management/bulk actions, interview/session/resume views and deletion, templates, versioned system prompts, subscription-plan records, payment/transaction/refund and webhook-log views, platform settings, analytics and logs. Presence of payment models and admin routes does not establish a live payment-provider checkout integration.

## Backend API surface

All REST paths below are mounted below `/api`. Route files declare approximately 124 method/path handlers (direct methods plus chained `router.route()` handlers), plus the three health/readiness endpoints in `app.js`; this is based on static route declarations and is not an API runtime probe.

| Router prefix | Surface |
|---|---|
| `/auth` | Registration, login, Google OAuth start/callback, refresh, current user, logout. |
| `/users` | Profile, avatar, profile analysis, password, dashboard, language preferences, preparation plan. |
| `/resumes` | Upload/list/delete/default/parse, ATS scoring, resume comparison/report; chunk preview is gated outside production. |
| `/interviews` | Create/list/get/generate/delete. |
| `/sessions` | List/insights/start/get/state sync/answer/complete/notes/retries/evaluation retry/feedback correction/follow-ups. |
| `/admin` | Admin auth, statistics, users, interviews, sessions, resumes, templates, prompts, plans, payments, settings, analytics and logs. |
| `/practice` | Dashboard, analytics, categories/questions, submit/reveal/hint/progress. |
| `/gamification` | Current-user gamification and leaderboard. |
| `/applications` | Calendar and application CRUD/list. |
| `/review-queue` | Review queue and review completion. |
| `/reports` | Public report lookup and owner share-link create/revoke. |
| `/communication` | Prompt, submission and history. |
| `/negotiation` | Turn and evaluation. |
| `/career-intelligence` | Readiness, refresh, skills. |
| `/copilot` | Suggestions, conversation list/read, chat, confirmation-gated action. |
| `/notifications` | List and mark-read. |
| `/assessments` | Subjects/history/start/submit. |

Candidate endpoints are generally protected by JWT middleware and user ownership filters; admin routes have their separate authentication and permission middleware. Confirm each exact guard and request/response schema in the route/controller source before implementing a compatible replacement.

## Runtime shape and cross-cutting patterns

- Modular monolith: one Express/Mongoose backend serves JSON REST and Socket.IO; one client-side React SPA consumes it.
- Controllers coordinate HTTP concerns and service/model logic; services own AI, scoring, retrieval and cross-domain workflows.
- MongoDB/Mongoose is the persistence layer. Redis is configurable; source contains a compatibility wrapper around the official `redis` client.
- Frontend uses both Context/reducer state and Zustand (persisted auth) plus TanStack Query. There are separate admin and candidate auth contexts/storage keys/Axios clients.
- Access token refresh is handled by Axios response interceptors; the admin client has its own refresh queue.
- AI is external-provider-backed: Groq chat completions and optional OpenAI embeddings. The RAG vector collection is described in README as in-memory, not durable.
- Upload handling uses Multer and Cloudinary. PDF parsing is performed in backend code.
- Frontend UI uses Tailwind CSS plus custom CSS variables, light/dark theme state, Framer Motion, toast notifications, charts and selected Three.js visuals.

## Rebuild scope notes and evidence limits

- The current source and newer `docs/CHANGELOG.md`/`docs/FEATURE_SPECIFICATION.md` show the later platform modules above. `docs/PROJECT_AUDIT.md` and root `IMPLEMENTATION_STATUS.md` contain older status claims that conflict with current routes/models/pages (for example, claims that Copilot/readiness are missing). Treat those status documents as historical, not authoritative feature inventories.
- Static source presence does not verify production credentials, provider availability, hosted behavior, email/push delivery, or deployed configuration. Reminder timestamps and notification records exist; do not assume email or push delivery.
- For an independent implementation, use capability descriptions and agreed requirements—not copied source, comments, tests, exact screen text, illustrations, brand marks, or bundled content. This project’s MIT notice remains relevant to distributing the existing project or substantial portions of its source; rebuilding does not itself revoke that license or clear third-party dependency/data/asset terms. This is a technical inventory, not legal advice.
