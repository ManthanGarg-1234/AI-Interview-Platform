# CareerPrepAI — Feature Specification (P0 & P1)

## P0 — Core Platform Upgrades
- **P0.1 AI Interview Engine 2.0:** Resume & JD-aware question generation, configurable modes (`standard`, `deep_dive`, `rapid_fire`, `panel`), interviewer personalities (`balanced`, `friendly_mentor`, `strict_faang`, `pragmatic_lead`), adaptive difficulty, persistent session state (`currentQuestionIndex`, `remainingSeconds`, `localStorage` draft), Socket.IO reconnection sync (`join_session`), and previous-session comparison.
- **P0.2 Advanced Interview Evaluation Engine:** Structured rubric dimensions with verified candidate-answer evidence excerpts, behavioral STAR evaluation, `confidence` and `evidenceSufficiency` indicators, `modelAnswerComparison`, retry handling, and historical comparison.
- **P0.3 Unified Career Intelligence Engine:** Aggregates `SkillEvidence` across interviews, resumes, DSA/Core CS practice, technical assessments, communication rounds, profile, and job applications. Computes 6-pillar readiness without treating missing data as zero.
- **P0.4 Placement Readiness Center (`/readiness`):** Displays overall readiness, coverage ratio, 6 competency pillars, freshness/confidence, missing-assessment indicators, skill provenance, historical trend, and recommended next actions.
- **P0.5 AI Career Copilot (`/copilot`):** Candidate-owned context assembly, persistent `CopilotConversation` threads, conversation summarization, rate-limiting, prompt-injection defense, and confirmation-gated `PreparationPlan` task creation.
- **P0.6 Resume & ATS Intelligence 2.0:** Job-specific ATS scoring, keyword matching, bullet-point rewrites, `analysisHistory`, and downloadable Markdown reports.

## P1 — High-Value Platform Additions
- **P1.1 Adaptive Learning Engine:** `SkillMastery` topic tracking, mistake counts, adaptive difficulty recommendations, and spaced-repetition scheduling.
- **P1.2 DSA Preparation & Progress Tracker (No IDE):** Curated topic sheets, difficulty/status filters, `approachNotes`, `timeComplexity` & `spaceComplexity` notes, AI conceptual hints, and DSA analytics.
- **P1.3 Resume Version Intelligence:** `versionGroupId`, `versionNumber`, `versionLabel`, `parentResumeId`, and side-by-side version comparison.
- **P1.4 Job Tracker 2.0:** `statusHistory`, calendar schedule view, and deduplicated `Notification` alerts (`dedupeKey` unique index).
- **P1.5 AI Communication Coach:** Filler word detection, repeated word analysis, optional WPM calculation (only when duration is provided), and persisted communication history.
- **P1.6 Technical Knowledge Assessments (`/assessments`):** Timed quizzes across DBMS, Operating Systems, Computer Networks, OOP, SQL, and System Design with explanations and weak-topic integration.

## P2 — Deferred
- GitHub/portfolio analyzer, company-specific prep intelligence, sandboxed code execution, and payment-provider expansion remain deferred.
