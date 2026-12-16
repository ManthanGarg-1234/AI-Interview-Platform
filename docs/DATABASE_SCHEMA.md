# CareerPrepAI — Database Schema & Impact Plan

**Database:** MongoDB (Mongoose `8.2.3`)  
**Constraint:** Preserve existing collections, indexes, and production-style records. Use additive schema extensions and safe defaults.

---

## 1. Existing Collections Inventory

- `User` (`backend/src/models/User.model.js`) — Auth, roles, `profile` (education, experience, skills, projects, targetRoles, analysis, readiness), gamification (`xp`, `level`, `streakCount`, `badges`), language preferences.
- `Resume` (`backend/src/models/Resume.model.js`) — `userId`, file metadata, Cloudinary `publicId`, `extractedText`, `parsedData`, `atsAnalysis`, `isDefault`, `parseStatus`.
- `Interview` (`backend/src/models/Interview.model.js`) — `userId`, `resumeId`, `jobTitle`, `jobDescription`, `company`, `experienceLevel`, `questionTypes`, `numberOfQuestions`, `difficulty`, `durationMinutes`, `interviewLanguage`, `explanationLanguage`, `blueprint`, `questions[]`.
- `Session` (`backend/src/models/Session.model.js`) — `userId`, `interviewId`, `answers[]`, `status`, `startedAt`, `completedAt`, `totalTimeTaken`, `overallScore`, `overallFeedback`, `strengths`, `areasForImprovement`, `recommendedResources`, `evaluationStatus`, `skillEvaluation`, `shareToken`.
- `PracticeQuestion` & `PracticeProgress` — Curated questions + user progress, notes, `srStage`, `nextReviewAt`.
- `PreparationPlan` — Weekly study plans (`weekStart`, `weeklyStudyHours`, `tasks[]`).
- `JobApplication` — `userId`, `companyName`, `jobTitle`, `status`, `applicationDate`, `deadline`, `reminderAt`, `notes`, `resumeId`, `linkedSessionIds`, `interviewSchedule[]`.
- Admin/Platform: `AuditLog`, `InterviewTemplate`, `Plan`, `SystemPrompt`, `SystemSetting`, `Transaction`, `WebhookLog`.

---

## 2. Planned Additive Extensions (B01–B08)

### Existing Models to Extend (Additive Only)
1. **`Interview` (B01):** Add `interviewMode` (`standard`, `deep_dive`, `rapid_fire`, `panel`), `interviewerPersonality` (`balanced`, `friendly_mentor`, `strict_faang`, `pragmatic_lead`), `contextSummary` (resume/JD groundings).
2. **`Session` (B01–B02):** Add `currentQuestionIndex`, `remainingSeconds`, `lastActivityAt`, `reconnectionCount`, `evaluationSummary` (structured rubric aggregates, confidence, model-answer comparison).
3. **`Resume` (B05):** Add `versionGroupId`, `versionNumber`, `versionLabel`, `parentResumeId`, `targetRole`, `analysisHistory[]` (linked to JD hash & timestamp).
4. **`PracticeProgress` (B06):** Add `approachNotes`, `timeComplexity`, `spaceComplexity`, `aiHintsUsed`, `mistakeCount`.
5. **`JobApplication` (B07):** Add `statusHistory[]` (`status`, `changedAt`, `note`), `followUpNotifiedAt`.

### New Collections (B03–B08)
1. **`SkillEvidence` (B03):** Normalized evidence records (`userId`, `skill`, `category`, `sourceType`, `sourceId`, `score`, `confidence`, `evidenceText`, `observedAt`). Indexed on `{ userId: 1, skill: 1, observedAt: -1 }`.
2. **`ReadinessSnapshot` (B03):** Historical readiness snapshots (`userId`, `overallScore`, `pillars` [DSA, Technical Interview, Core CS, Resume, Communication, Role Alignment], `missingAssessments[]`, `explanations[]`, `createdAt`). Indexed on `{ userId: 1, createdAt: -1 }`.
3. **`SkillMastery` (B06):** Topic-wise mastery & adaptive revision state (`userId`, `domain`, `topic`, `masteryScore`, `attempts`, `mistakes`, `nextReviewAt`).
4. **`CopilotConversation` (B04):** Persistent Copilot threads (`userId`, `title`, `messages[]`, `summary`, `pendingAction`, `updatedAt`).
5. **`Notification` (B07):** Candidate reminders & alerts (`userId`, `type`, `dedupeKey`, `title`, `message`, `readAt`, `scheduledFor`). Unique sparse index on `{ userId: 1, dedupeKey: 1 }`.
6. **`TechnicalAssessment` (B08):** Timed Core CS / System Design quiz attempts (`userId`, `subject`, `difficulty`, `questions[]`, `answers[]`, `score`, `accuracy`, `weakTopics[]`, `completedAt`).
