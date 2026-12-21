import api from '@/lib/axios';

type RequestPayload = object;
type QueryParams = object;

// ── Auth ───────────────────────────────────────────────────────────
export const authAPI = {
  getMe: () => api.get('/auth/me'),
};

// ── User ───────────────────────────────────────────────────────────
export const userAPI = {
  getProfile: () => api.get('/users/profile'),
  updateProfile: (data: RequestPayload) => api.put('/users/profile', data),
  exportData: () => api.get('/users/account/export', { responseType: 'blob' }),
  requestAccountDeletion: (data: RequestPayload) => api.delete('/users/account', { data }),
  uploadAvatar: (formData: FormData) => api.post('/users/profile/avatar', formData, { headers: { 'Content-Type': 'multipart/form-data' } }),
  removeAvatar: () => api.delete('/users/profile/avatar'),
  analyzeProfile: () => api.post('/users/profile/analyze'),
  changePassword: (data: RequestPayload) => api.put('/users/change-password', data),
  getDashboard: () => api.get('/users/dashboard'),
  updateLanguagePreferences: (data: RequestPayload) => api.patch('/users/preferences/language', data),
  getPreparationPlan: () => api.get('/users/preparation-plan'),
  updatePreparationPlan: (id: string, data: RequestPayload) => api.patch(`/users/preparation-plan/${id}`, data),
};

export const practiceAPI = {
  getDashboard: () => api.get('/practice/dashboard'),
  getAnalytics: () => api.get('/practice/analytics'),
  getCategories: () => api.get('/practice/categories'),
  getQuestions: (params: QueryParams) => api.get('/practice/questions', { params }),
  submitAnswer: (id: string, answer: string | string[]) => api.post(`/practice/questions/${id}/submit`, { answer }),
  revealAnswer: (id: string) => api.post(`/practice/questions/${id}/reveal`),
  getHint: (id: string) => api.post(`/practice/questions/${id}/hint`),
  updateProgress: (id: string, data: RequestPayload) => api.patch(`/practice/questions/${id}/progress`, data),
};

export const applicationAPI = {
  getAll: (params: QueryParams) => api.get('/applications', { params }),
  getCalendar: () => api.get('/applications/calendar'),
  getById: (id: string) => api.get(`/applications/${id}`),
  create: (data: RequestPayload) => api.post('/applications', data),
  update: (id: string, data: RequestPayload) => api.patch(`/applications/${id}`, data),
  delete: (id: string) => api.delete(`/applications/${id}`),
};

export const notificationAPI = {
  getAll: () => api.get('/notifications'),
  markRead: (id: string) => api.patch(`/notifications/${id}/read`),
};

export const assessmentAPI = {
  getSubjects: () => api.get('/assessments/subjects'),
  getHistory: () => api.get('/assessments/history'),
  start: (data: RequestPayload) => api.post('/assessments/start', data),
  submit: (id: string, answers: Array<{ questionIndex: number; selectedIndex: number | null }>) =>
    api.post(`/assessments/${id}/submit`, { answers }),
};

// ── Resume ─────────────────────────────────────────────────────────
export const resumeAPI = {
  upload: (formData: FormData) =>
    api.post('/resumes/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  getAll: () => api.get('/resumes'),
  delete: (id: string) => api.delete(`/resumes/${id}`),
  setDefault: (id: string) => api.patch(`/resumes/${id}/default`),
  parse: (id: string, jobDescription = '') =>
    api.post(`/resumes/${id}/parse`, { jobDescription }),
  scoreAgainstJob: (id: string, data: RequestPayload) =>
    api.post(id ? `/resumes/${id}/ats-score` : '/resumes/ats-score', data),
  compare: (leftId: string, rightId: string) =>
    api.get('/resumes/compare', { params: { leftId, rightId } }),
  downloadReport: (id: string) =>
    api.get(`/resumes/${id}/report`, { responseType: 'blob' }),
};

// ── Interview ──────────────────────────────────────────────────────
export const interviewAPI = {
  create: (data: RequestPayload) => api.post('/interviews', data),
  generateQuestions: (id: string | null) => api.post(`/interviews/${id}/generate`),
  getAll: (params: QueryParams) => api.get('/interviews', { params }),
  getById: (id: string | undefined) => api.get(`/interviews/${id}`),
  delete: (id: string) => api.delete(`/interviews/${id}`),
};

// ── Session ────────────────────────────────────────────────────────
export const sessionAPI = {
  getInsights: (params: QueryParams) => api.get('/sessions/insights', { params }),
  start: (interviewId: string | undefined) => api.post('/sessions/start', { interviewId }),
  syncState: (sessionId: string, data: RequestPayload) => api.patch(`/sessions/${sessionId}/state`, data),
  submitAnswer: (sessionId: string, data: RequestPayload) => api.post(`/sessions/${sessionId}/answer`, data),
  complete: (sessionId: string) => api.post(`/sessions/${sessionId}/complete`),
  getAll: (params: QueryParams) => api.get('/sessions', { params }),
  getById: (id: string | undefined) => api.get(`/sessions/${id}`),
  updateAnswerNotes: (id: string | undefined, answerId: string, data: RequestPayload) => api.patch(`/sessions/${id}/answers/${answerId}/notes`, data),
  retryQuestion: (id: string | undefined, answerId: string, answerText: string) => api.post(`/sessions/${id}/answers/${answerId}/retry`, { answerText }),
  retryFailedEvaluations: (id: string | undefined) => api.post(`/sessions/${id}/retry-evaluations`),
  retryEvaluation: (id: string | undefined, answerId: string) => api.post(`/sessions/${id}/answers/${answerId}/retry-evaluation`),
  flagFeedback: (id: string, answerId: string, data: RequestPayload) => api.post(`/sessions/${id}/answers/${answerId}/feedback-correction`, data),
  generateFollowUp: (id: string, questionId: string) => api.post(`/sessions/${id}/follow-ups`, { questionId }),
};

// ── Career Intelligence & Readiness ────────────────────────────────
export const careerIntelligenceAPI = {
  getReadiness: () => api.get('/career-intelligence/readiness'),
  refreshReadiness: () => api.post('/career-intelligence/refresh'),
  getSkills: () => api.get('/career-intelligence/skills'),
};

// ── Ask Pulse career assistant ───────────────────────────────────
export const copilotAPI = {
  getSuggestions: () => api.get('/copilot/suggestions'),
  listConversations: () => api.get('/copilot/conversations'),
  getConversation: (id: string) => api.get(`/copilot/conversations/${id}`),
  chat: (data: RequestPayload) => api.post('/copilot/chat', data),
  confirmAction: (id: string, decision: string = 'confirm') => api.post(`/copilot/conversations/${id}/confirm-action`, { decision }),
};
