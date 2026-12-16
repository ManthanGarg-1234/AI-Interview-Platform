# CareerPrepAI — Testing Strategy

## Backend (`backend/` — Jest)
- **Unit & Service Tests:** `aiClient.test.js`, `interviewAI.test.js`, `careerIntelligence.service.test.js`, `copilot.service.test.js`, `communicationRound.service.test.js`, `interviewInsights.test.js`, `practiceAnswer.test.js`, `practiceCatalog.test.js`, `sessionEvaluationQueue.test.js`.
- **Controller & Security Tests:** `auth.security.test.js`, `adminAuth.middleware.test.js`, `seedAdmin.test.js`, `session.controller.test.js`, `resumeAts.controller.test.js`, `practice.controller.test.js`, `jobApplication.controller.test.js`, `notification.controller.test.js`, `assessment.controller.test.js`, `socket.test.js`, `app.health.test.js`.

## Frontend (`frontend/` — Vitest + React Testing Library)
- **Component & Page Tests:** `AuthPages.test.jsx`, `NewInterviewPage.test.jsx`, `InterviewSessionPage.test.jsx`, `SessionResultPage.test.jsx`, `ResumeAtsPanel.test.jsx`, `ApplicationTrackerPage.test.jsx`, `JobMatchExplorerPage.test.jsx`, `PlacementReadinessPage.test.jsx`, `CareerCopilotPage.test.jsx`, `TechnicalAssessmentPage.test.jsx`, `ProfilePage.test.jsx`, `AppContext.test.jsx`, `Sidebar.test.jsx`, `AdminAnalyticsPage.test.jsx`, `AdminPromptsPage.test.jsx`, `AdminSettingsPage.test.jsx`, `NotificationDropdown.test.jsx`.

## Commands
- Backend: `cd backend && npm test`
- Frontend Tests: `cd frontend && npm test`
- Frontend Lint: `cd frontend && npm run lint`
- Frontend Build: `cd frontend && npm run build`
