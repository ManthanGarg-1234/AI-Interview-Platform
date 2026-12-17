# API Inventory (B00 Baseline)

Base prefix: `/api`

## Health
- `GET /api/health/live` — Liveness probe (public)
- `GET /api/health/ready` — Readiness probe: DB, Redis, AI provider (public)
- `GET /api/health` — Combined health status (public)

## Candidate Authentication (`/api/auth`)
- `POST /api/auth/register` — Public (rate limited)
- `POST /api/auth/login` — Public (rate limited)
- `GET /api/auth/google` — Public OAuth init
- `GET /api/auth/google/callback` — Public OAuth callback
- `POST /api/auth/refresh` — Public (rate limited, refresh token)
- `GET /api/auth/me` — `protect`
- `POST /api/auth/logout` — `protect`

## User & Profile (`/api/users`)
- `GET /api/users/profile` — `protect`
- `PUT /api/users/profile` — `protect`
- `POST /api/users/profile/avatar` — `protect`
- `DELETE /api/users/profile/avatar` — `protect`
- `POST /api/users/profile/analyze` — `protect` (rate limited)
- `PUT /api/users/change-password` — `protect`
- `GET /api/users/dashboard` — `protect`
- `PATCH /api/users/preferences/language` — `protect`
- `GET /api/users/preparation-plan` — `protect`
- `PATCH /api/users/preparation-plan/:planId` — `protect`

## Resumes (`/api/resumes`)
- `POST /api/resumes/upload` — `protect`
- `POST /api/resumes/chunk-preview` — `protect`
- `POST /api/resumes/ats-score` — `protect`
- `GET /api/resumes/compare` — `protect`
- `GET /api/resumes` — `protect`
- `DELETE /api/resumes/:id` — `protect`
- `PATCH /api/resumes/:id/default` — `protect`
- `POST /api/resumes/:id/parse` — `protect`
- `POST /api/resumes/:id/ats-score` — `protect`
- `GET /api/resumes/:id/report` — `protect`

## Interviews & Sessions (`/api/interviews`, `/api/sessions`)
- `GET /api/interviews`, `POST /api/interviews`, `GET /api/interviews/:id`, `POST /api/interviews/:id/generate`, `DELETE /api/interviews/:id` — `protect`
- `GET /api/sessions`, `GET /api/sessions/insights`, `POST /api/sessions/start`, `GET /api/sessions/:id`, `PATCH /api/sessions/:id/state`, `POST /api/sessions/:id/answer`, `POST /api/sessions/:id/complete`, `PATCH /api/sessions/:id/answers/:answerId/notes`, `POST /api/sessions/:id/answers/:answerId/retry`, `POST /api/sessions/:id/retry-evaluations`, `POST /api/sessions/:id/answers/:answerId/retry-evaluation`, `POST /api/sessions/:id/answers/:answerId/feedback-correction`, `POST /api/sessions/:id/follow-ups` — `protect`

## Candidate Intelligence, Practice & Career
- `/api/practice/*` — `protect, restrictTo('candidate')` (dashboard, analytics, categories, questions, submit, reveal, hint, progress)
- `/api/assessments/*` — `protect, restrictTo('candidate')` (subjects, history, start, submit)
- `/api/career-intelligence/*` — `protect, restrictTo('candidate')` (skill-gap, readiness, learning-roadmap, etc.)
- `/api/copilot/*` — `protect, restrictTo('candidate')` (conversations, messages, confirm-action)
- `/api/applications/*` — `protect, restrictTo('candidate')` (CRUD, calendar, stats)
- `/api/notifications/*` — `protect, restrictTo('candidate')` (list, mark read)
- `/api/gamification/*` — `protect` (me, leaderboard)
- `/api/communication/*` — `protect` (prompt, submit, history)
- `/api/negotiation/*` — `protect` (turn, evaluate)
- `/api/review-queue/*` — `protect` (list, complete)
- `/api/reports/public/:token` — Public token-protected report
- `/api/reports/sessions/:id/share` — `protect` (POST/DELETE)

## Admin (`/api/admin`)
- Auth: `POST /auth/login`, `POST /auth/logout`, `POST /auth/refresh`, `GET /auth/me` (`protectAdmin`)
- Stats & Analytics: `GET /stats`, `GET /analytics/stats` (`view:analytics`)
- Users: `GET /users`, `GET /users/:id` (`view:users`), `POST /users/bulk`, `PATCH /users/:id` (`update:users`), `DELETE /users/:id` (`requireSuperAdmin`)
- Interviews/Sessions/Resumes: `GET /interviews`, `DELETE /interviews/:id`, `GET /sessions`, `DELETE /sessions/:id`, `GET /resumes`, `DELETE /resumes/:id`
- Templates: CRUD `/templates` (`view/create/update/delete:templates`)
- Prompts: `GET /prompts`, `GET /prompts/:id`, `PATCH /prompts/:id`, `POST /prompts/:id/restore` (`view/update:prompts`)
- Plans: CRUD `/plans`, `GET /plans/stats` (`view/update:settings`)
- Payments: `GET /payments/transactions`, `GET /payments/stats`, `POST /payments/transactions/:id/refund`, `GET /payments/webhooks` (`view/refund:payments`)
- Settings: `GET /settings`, `PATCH /settings` (`view/update:settings`)
- Logs: `GET /logs` (`view:logs`)
