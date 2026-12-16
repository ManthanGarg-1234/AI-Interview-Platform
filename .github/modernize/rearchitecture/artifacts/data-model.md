# Existing Data Model

**Persistence:** MongoDB through Mongoose. Model declarations are under `backend/src/models/`. This is a source inventory; it does not prescribe a redesigned schema. Mongoose `timestamps: true` is enabled on most major models (not all nested schemas).

## Entities and fields

### Candidate identity and interview lifecycle

- **User** (`User.model.js`): `name`, unique lowercase `email`, hidden `password`, `role` (`candidate`, `support`, `content_manager`, `admin`, `super_admin`), `avatar`, hidden `avatarPublicId`; `profile` includes headline, bio, location, phone, visibility/recruiterVisibility, education[], experience[], skills[], projects[], links[], targetRoles[], industries[], preferredLocations[], employmentPreference, mixed `analysis` and `readiness`; account flags `isActive`, `isBanned`; credits/premium; XP, level, streakCount, longestStreak, lastActiveDayKey, badges[]; lastLogin; languagePreferences (interface/interview/explanation); totalSessions; passwordChangedAt; hidden refreshToken. Password is bcrypt-hashed in a save hook. Virtual refs to Resume and Session.
  - Nested education: institution, degree, specialization, startYear, graduationYear, currentYear, grade, coursework[].
  - Nested experience: type, organization, role, startDate/endDate, description, responsibilities[], technologies[], achievements[].
  - Nested skills: name, category, proficiency, evidenceSource.
  - Nested projects: title/descriptions/category/technologies/role/team size/dates/URLs/features/challenges/contribution/status/visibility/featured/order.
  - Nested links: platform/label/url/username/visibility/status. Badges: id/name/description/unlockedAt.
- **Resume** (`Resume.model.js`): owner `userId`; fileName/originalName/fileUrl/publicId/fileSize/mimeType; extractedText, mixed parsedData and atsAnalysis; isParsed/isDefault/parseStatus/parseError; versionGroupId/versionNumber/versionLabel/parentResumeId/targetRole; analysisHistory[] with jobTitle, jobDescriptionHash, atsScore, matchedKeywords[], missingKeywords[], summary, mixed bulletRewrites[], evaluatedAt.
- **Interview** (`Interview.model.js`): owner `userId`, optional `resumeId`; jobTitle/jobDescription/company/experienceLevel; questionTypes[], numberOfQuestions, difficulty; interviewMode, interviewerPersonality, adaptiveDifficultyEnabled; durationMinutes; interviewLanguage/explanationLanguage; mixed blueprint; questions[]; status/generationStatus/generationError.
  - Embedded question: questionText/category/difficulty/expectedKeywords[]/order/parentQuestionId/isFollowUp/followUpReason/followUpCount/followUpGenerationStatus/followUpAnswerId.
- **Session** (`Session.model.js`): owner `userId`, `interviewId`, answers[]; status, startedAt/completedAt/totalTimeTaken; currentQuestionIndex/remainingSeconds/lastActivityAt/reconnectionCount/currentDifficulty; overallScore/overallFeedback/strengths[]/areasForImprovement[]/recommendedResources[]; evaluationStatus/skillEvaluation[]/mixed evaluationSummary; shareToken/isPubliclyShared/sharedAt.
  - Embedded answer: questionId/questionText/answerText/answerAudio/timeTaken/aiFeedback/aiScore/skipped/evaluationStatus/mixed evaluation; notes/improvedAnswerDraft/bookmarked; spaced repetition state `srStage`, `srStatus`, `nextReviewAt`, `lastReviewedAt`; retryAttempts[] with answerText/score/mixed feedback/evaluationStatus/createdAt; feedbackCorrections[] with criterion/reason/clarification/originalScore/createdAt.

### Resume, application and interview practice

- **JobApplication** (`JobApplication.model.js`): owner `userId`; companyName/jobTitle/location/jobUrl/status/applicationDate/deadline/reminderAt/notes; optional `resumeId`; `linkedSessionIds[]`; `interviewSchedule[]`; `statusHistory[]`.
  - Interview round: roundName/scheduledAt/notes/status (`scheduled`, `completed`, `cancelled`).
  - Status history entries: status and changedAt.
- **PracticeQuestion** (`PracticeQuestion.model.js`): slug/title/summary; mode (`INTERNAL`/`EXTERNAL`), practiceType; content/options; hidden answerKey/explanation/referenceAnswer; numericTolerance/estimatedMinutes; category/subject/sheet/topic/difficulty/type/tags[]/destinations[]/companyAssociations[]/active/source.
  - Option: id/text. Destination: platform/url. Company association: company/classification.
- **PracticeProgress** (`PracticeProgress.model.js`): userId/questionId; status/bookmarked/notes/approachNotes/timeComplexity/spaceComplexity/aiHintsUsed/mistakeCount; mixed lastAnswer/isCorrect/attemptCount/evaluationType/selfAssessment/answerRevealed/answeredAt/lastActiveAt/xpAwarded; srStage/srStatus/nextReviewAt/lastReviewedAt. Unique compound userId+questionId.
- **TechnicalAssessment** (`TechnicalAssessment.model.js`): userId/subject/difficulty/durationMinutes/status/questions[]/answers[]/score/accuracy/weakTopics[]/startedAt/completedAt.
  - Embedded question: questionText/topic/difficulty/options[]; correctIndex and explanation are hidden from normal selection.
  - Embedded answer: questionIndex/selectedIndex/isCorrect.

### Career intelligence and learning

- **SkillEvidence** (`SkillEvidence.model.js`): userId/skill/normalizedSkill/pillar/sourceType/sourceId/score/confidence/evidenceText/observedAt. Compound unique key covers userId+sourceType+sourceId+normalizedSkill.
- **ReadinessSnapshot** (`ReadinessSnapshot.model.js`): userId/overallScore/coverageRatio/confidence/pillars[]/missingAssessments[]/weaknesses[]/skillGaps[]/recommendedActions[]/explanation.
  - Pillar: key/label/score/status/confidence/freshness/evidenceCount/lastObservedAt/explanation.
- **SkillMastery** (`SkillMastery.model.js`): userId/domain/topic/masteryScore/attempts/mistakes/recommendedDifficulty/lastPracticedAt/nextReviewAt. Unique compound userId+domain+topic.
- **PreparationPlan** (`PreparationPlan.model.js`): userId/weekStart/weeklyStudyHours/tasks[]; unique compound userId+weekStart.
  - Task: taskKey/title/subject/topic/minutes/objective/reason/resourcePath/dueDate/status/userCreated.
- **CopilotConversation** (`CopilotConversation.model.js`): userId/title/messages[]/summary/pendingAction/usageStats.
  - Message: role/content/suggestedActions[]/proposedTasks[]/createdAt.
  - Pending action: actionType/tasks[]/status/createdAt.
  - Usage stats: totalMessages/lastModel/lastUsedAt.
- **Notification** (`Notification.model.js`): userId/type/dedupeKey/title/message/link/scheduledFor/readAt. Unique compound userId+dedupeKey.

### Administrative/platform records

- **InterviewTemplate** (`InterviewTemplate.model.js`): name/difficulty/duration/questionCount/systemPrompt/evaluationPrompt/feedbackPrompt/voiceId/voiceSpeed/voicePitch/language/postedBy.
- **Plan** (`Plan.model.js`): name/price/durationDays/credits/features[]/coupons[]/directDiscount/isPublished/isArchived/postedBy. Coupon: code/discountPercent/isActive.
- **Transaction** (`Transaction.model.js`): userId/optional planId/unique transactionId/amount/currency/status/invoiceUrl/paymentMethod/refundReason/refundedAt/error.
- **SystemPrompt** (`SystemPrompt.model.js`): unique category/name/content/description/version/history[]/lastUpdatedBy. History entries include version/content/changeReason/updatedBy/updatedAt.
- **SystemSetting** (`SystemSetting.model.js`): nested general app branding/theme/maintenance/support/social links; security JWT expiry/API key strings/rate limits; AI model/temperature/maxTokens; storage provider plus Cloudinary/AWS credential-shaped settings; feature flags.
- **AuditLog** (`AuditLog.model.js`): category/action/status/optional userId/details/mixed metadata.
- **WebhookLog** (`WebhookLog.model.js`): provider/eventType/mixed payload/status/error.

## Relationships evidenced by refs and ownership filters

- User has many Resume and Session records (User virtual refs; `Resume.userId` and `Session.userId` reference User).
- Interview belongs to a User and may reference a Resume. Session belongs to a User and an Interview; embedded answers correspond to interview question IDs.
- JobApplication belongs to a User; may reference a Resume and multiple Session IDs.
- PracticeProgress references User and PracticeQuestion; SkillEvidence and SkillMastery are user-scoped.
- ReadinessSnapshot, PreparationPlan, CopilotConversation, Notification, TechnicalAssessment and Transaction are user-scoped.
- Plan can be referenced by Transaction; InterviewTemplate/Plan records retain a `postedBy` User reference; SystemPrompt history retains updater User references; AuditLog can reference a User.
- Resume version chain uses `parentResumeId` and `versionGroupId`.
- Session public sharing is represented by shareToken/isPubliclyShared/sharedAt; report routes resolve the token.

## Database constraints and indexes observed

- Unique: User email; PracticeQuestion slug; PracticeProgress userId+questionId; PreparationPlan userId+weekStart; SkillEvidence userId+sourceType+sourceId+normalizedSkill; SkillMastery userId+domain+topic; Notification userId+dedupeKey; SystemPrompt category; Transaction transactionId.
- Additional indexes: user account/XP/streak; user ID on scoped models; resume versionGroupId; session shareToken; practice category/sheet/topic/active and text search; assessment user/subject/createdAt; job application user/status/date/deadline; readiness user/createdAt; copilot user/updatedAt.
- Several model fields intentionally use `Schema.Types.Mixed` for AI payloads, profile analysis/readiness, evaluation summaries, and selected recommendations; their exact payload shapes are not fully represented by Mongoose schemas.

## Transaction boundaries

No explicit MongoDB session/transaction boundary was established from the model inspection. Schema save hooks perform related updates (for example, setting a resume as default updates other user resumes); do not infer multi-document atomicity from those hooks. Confirm any transaction behavior in the controllers/services before reproducing it.

## Key entities

1. **User** — account, profile, roles, language preferences and gamification state.
2. **Resume** — user-owned resume file, parse/ATS outputs and version-analysis history.
3. **Interview** — generated role/JD-specific question set and interview configuration.
4. **Session** — an interview attempt, answers, evaluation and share/recovery state.
5. **SkillEvidence** — provenance-bearing input to readiness and skills summaries.
6. **ReadinessSnapshot** — historical six-pillar readiness calculation and recommended actions.
7. **PracticeQuestion / PracticeProgress** — catalog content and per-user learning/activity state.
8. **JobApplication** — candidate-owned opportunity, stage, reminder, interviews and linked preparation records.

> This inventory is derived from current model files, not a live database inspection. It does not assert that every optional field is populated in production.
