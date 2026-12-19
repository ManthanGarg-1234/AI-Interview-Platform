# HirePulseAI — API Reference (Upgraded & New Endpoints)

All candidate endpoints require `Authorization: Bearer <accessToken>` and enforce `userId: req.user._id` ownership.

## Interview & Session Engine 2.0
- `POST /api/interviews` — Accepts `interviewMode`, `interviewerPersonality`, `adaptiveDifficultyEnabled` alongside `jobTitle`, `jobDescription`, `experienceLevel`, `questionTypes`, `numberOfQuestions`, `difficulty`, `durationMinutes`, `resumeId`.
- `PATCH /api/sessions/:id/state` — Persists `currentQuestionIndex` and `remainingSeconds` for refresh recovery.
- `GET /api/sessions/:id` — Returns session, evaluation details (`confidence`, `evidenceSufficiency`, `modelAnswerComparison`), and `historicalComparison`.
- Socket.IO `join_session` — Joins `session:<id>`, increments `reconnectionCount` on reconnect, emits `session_synced`.

## Career Intelligence & Readiness
- `GET /api/career-intelligence/readiness` — Returns latest `ReadinessSnapshot` and historical trend.
- `POST /api/career-intelligence/refresh` — Re-aggregates all `SkillEvidence` and creates a fresh `ReadinessSnapshot`.
- `GET /api/career-intelligence/skills` — Returns normalized skill proficiencies with evidence provenance.

## Ask Pulse Career Assistant
- `GET /api/copilot/suggestions` — Returns suggested prompts and candidate context summary.
- `GET /api/copilot/conversations` — Lists candidate's Ask Pulse threads.
- `GET /api/copilot/conversations/:id` — Retrieves a specific thread.
- `POST /api/copilot/chat` — Sends a message (rate-limited: 25 req / 15 min) and returns grounded reply + optional `proposedTasks`.
- `POST /api/copilot/conversations/:id/confirm-action` — Confirms or rejects pending learning plan tasks.

## Resume Intelligence 2.0
- `GET /api/resumes/compare?leftId=...&rightId=...` — Compares two owned resume versions.
- `GET /api/resumes/:id/report` — Downloads a Markdown resume analysis report.

## Adaptive Learning, DSA & Assessments
- `GET /api/practice/analytics` — Returns DSA solved breakdown, weak topics, and revision count.
- `POST /api/practice/questions/:id/hint` — Returns conceptual DSA hint (no full code solution).
- `GET /api/assessments/subjects` — Lists 6 Core CS / System Design subjects with accuracy stats.
- `POST /api/assessments/start` — Starts a timed assessment (strips answer keys).
- `POST /api/assessments/:id/submit` — Grades assessment, flags weak topics, updates `SkillMastery`.
- `GET /api/assessments/history` — Returns completed assessment history.

## Job Tracker, Notifications & Communication
- `GET /api/applications/calendar` — Returns chronological deadlines, reminders, and interview rounds.
- `GET /api/notifications` — Syncs deduplicated reminders/interview alerts and returns notifications.
- `PATCH /api/notifications/:id/read` — Marks a notification as read.
- `GET /api/communication/history` — Returns communication round history and average score.
