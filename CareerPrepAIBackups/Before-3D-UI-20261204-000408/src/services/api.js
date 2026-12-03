import api from '@/lib/axios';

// ── Auth ───────────────────────────────────────────────────────────
export const authAPI = {
  getMe: () => api.get('/auth/me'),
};

// ── User ───────────────────────────────────────────────────────────
export const userAPI = {
  getProfile: () => api.get('/users/profile'),
  updateProfile: (data) => api.put('/users/profile', data),
  uploadAvatar: (formData) => api.post('/users/profile/avatar', formData, { headers: { 'Content-Type': 'multipart/form-data' } }),
  removeAvatar: () => api.delete('/users/profile/avatar'),
  analyzeProfile: () => api.post('/users/profile/analyze'),
  changePassword: (data) => api.put('/users/change-password', data),
  getDashboard: () => api.get('/users/dashboard'),
  updateLanguagePreferences: (data) => api.patch('/users/preferences/language', data),
  getPreparationPlan: () => api.get('/users/preparation-plan'),
  updatePreparationPlan: (id, data) => api.patch(`/users/preparation-plan/${id}`, data),
};

export const practiceAPI = {
  getDashboard: () => api.get('/practice/dashboard'),
  getCategories: () => api.get('/practice/categories'),
  getQuestions: (params) => api.get('/practice/questions', { params }),
  submitAnswer: (id, answer) => api.post(`/practice/questions/${id}/submit`, { answer }),
  revealAnswer: (id) => api.post(`/practice/questions/${id}/reveal`),
  updateProgress: (id, data) => api.patch(`/practice/questions/${id}/progress`, data),
};

export const applicationAPI = {
  getAll: (params) => api.get('/applications', { params }),
  getById: (id) => api.get(`/applications/${id}`),
  create: (data) => api.post('/applications', data),
  update: (id, data) => api.patch(`/applications/${id}`, data),
  delete: (id) => api.delete(`/applications/${id}`),
};

// ── Resume ─────────────────────────────────────────────────────────
export const resumeAPI = {
  upload: (formData) =>
    api.post('/resumes/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  getAll: () => api.get('/resumes'),
  delete: (id) => api.delete(`/resumes/${id}`),
  setDefault: (id) => api.patch(`/resumes/${id}/default`),
  parse: (id, jobDescription = '') =>
    api.post(`/resumes/${id}/parse`, { jobDescription }),
  scoreAgainstJob: (id, data) =>
    api.post(id ? `/resumes/${id}/ats-score` : '/resumes/ats-score', data),
};

// ── Interview ──────────────────────────────────────────────────────
export const interviewAPI = {
  create: (data) => api.post('/interviews', data),
  generateQuestions: (id) => api.post(`/interviews/${id}/generate`),
  getAll: (params) => api.get('/interviews', { params }),
  getById: (id) => api.get(`/interviews/${id}`),
  delete: (id) => api.delete(`/interviews/${id}`),
};

// ── Session ────────────────────────────────────────────────────────
export const sessionAPI = {
  getInsights: (params) => api.get('/sessions/insights', { params }),
  start: (interviewId) => api.post('/sessions/start', { interviewId }),
  submitAnswer: (sessionId, data) => api.post(`/sessions/${sessionId}/answer`, data),
  complete: (sessionId) => api.post(`/sessions/${sessionId}/complete`),
  getAll: (params) => api.get('/sessions', { params }),
  getById: (id) => api.get(`/sessions/${id}`),
  updateAnswerNotes: (id, answerId, data) => api.patch(`/sessions/${id}/answers/${answerId}/notes`, data),
  retryQuestion: (id, answerId, answerText) => api.post(`/sessions/${id}/answers/${answerId}/retry`, { answerText }),
  retryFailedEvaluations: (id) => api.post(`/sessions/${id}/retry-evaluations`),
  retryEvaluation: (id, answerId) => api.post(`/sessions/${id}/answers/${answerId}/retry-evaluation`),
  flagFeedback: (id, answerId, data) => api.post(`/sessions/${id}/answers/${answerId}/feedback-correction`, data),
  generateFollowUp: (id, questionId) => api.post(`/sessions/${id}/follow-ups`, { questionId }),
};
