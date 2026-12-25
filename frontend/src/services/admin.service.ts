/**
 * services/admin.service.js
 *
 * All admin API calls use the dedicated adminAxios instance (lib/adminAxios.js)
 * which reads the admin token from 'ai-admin-auth' localStorage — completely
 * separate from the regular user api instance.
 */

import adminApi from '@/lib/adminAxios';

type QueryParams = object;
type RequestPayload = object;

// ── Stats ──────────────────────────────────────────────────────────
export const getAdminStats = () =>
  adminApi.get('/admin/stats').then((r) => r.data.data);

// ── Users ──────────────────────────────────────────────────────────
export const getAdminUsers = (params: QueryParams) =>
  adminApi.get('/admin/users', { params }).then((r) => r.data.data);

export const getAdminUser = (id: string) =>
  adminApi.get(`/admin/users/${id}`).then((r) => r.data.data);

export const updateAdminUser = (id: string, payload: RequestPayload) =>
  adminApi.patch(`/admin/users/${id}`, payload).then((r) => r.data.user);

export const deleteAdminUser = (id: string) =>
  adminApi.delete(`/admin/users/${id}`).then((r) => r.data);

export const bulkAdminUsersAction = (action: string, userIds: string[]) =>
  adminApi.post('/admin/users/bulk', { action, userIds }).then((r) => r.data);

// ── Interviews ─────────────────────────────────────────────────────
export const getAdminInterviews = (params: QueryParams) =>
  adminApi.get('/admin/interviews', { params }).then((r) => r.data.data);

export const deleteAdminInterview = (id: string) =>
  adminApi.delete(`/admin/interviews/${id}`).then((r) => r.data);

// ── Sessions ───────────────────────────────────────────────────────
export const getAdminSessions = (params: QueryParams) =>
  adminApi.get('/admin/sessions', { params }).then((r) => r.data.data);

export const deleteAdminSession = (id: string) =>
  adminApi.delete(`/admin/sessions/${id}`).then((r) => r.data);

// ── Resumes ────────────────────────────────────────────────────────
export const getAdminResumes = (params: QueryParams) =>
  adminApi.get('/admin/resumes', { params }).then((r) => r.data.data);

export const deleteAdminResume = (id: string) =>
  adminApi.delete(`/admin/resumes/${id}`).then((r) => r.data);

// ── Templates ──────────────────────────────────────────────────────
export const getAdminTemplates = (params: QueryParams) =>
  adminApi.get('/admin/templates', { params }).then((r) => r.data.data);

export const getAdminTemplate = (id: string) =>
  adminApi.get(`/admin/templates/${id}`).then((r) => r.data.template);

export const createAdminTemplate = (payload: RequestPayload) =>
  adminApi.post('/admin/templates', payload).then((r) => r.data);

export const updateAdminTemplate = (id: string, payload: RequestPayload) =>
  adminApi.patch(`/admin/templates/${id}`, payload).then((r) => r.data.template);

export const deleteAdminTemplate = (id: string) =>
  adminApi.delete(`/admin/templates/${id}`).then((r) => r.data);

// ── Prompts ────────────────────────────────────────────────────────
export const getAdminPrompts = () =>
  adminApi.get('/admin/prompts').then((r) => r.data.data);

export const getAdminPrompt = (id: string) =>
  adminApi.get(`/admin/prompts/${id}`).then((r) => r.data.prompt);

export const updateAdminPrompt = (id: string | null, payload: RequestPayload) =>
  adminApi.patch(`/admin/prompts/${id}`, payload).then((r) => r.data.prompt);

export const restoreAdminPromptVersion = (id: string | null, targetVersion: number) =>
  adminApi.post(`/admin/prompts/${id}/restore`, { targetVersion }).then((r) => r.data);

// ── Plans ──────────────────────────────────────────────────────────
export const getAdminPlans = (params: QueryParams) =>
  adminApi.get('/admin/plans', { params }).then((r) => r.data.data);

export const getAdminPlanStats = () =>
  adminApi.get('/admin/plans/stats').then((r) => r.data.data);

export const getAdminPlan = (id: string) =>
  adminApi.get(`/admin/plans/${id}`).then((r) => r.data.plan);

export const createAdminPlan = (payload: RequestPayload) =>
  adminApi.post('/admin/plans', payload).then((r) => r.data);

export const updateAdminPlan = (id: string, payload: RequestPayload) =>
  adminApi.patch(`/admin/plans/${id}`, payload).then((r) => r.data.plan);

export const deleteAdminPlan = (id: string) =>
  adminApi.delete(`/admin/plans/${id}`).then((r) => r.data);

// ── Payments ───────────────────────────────────────────────────────
export const getAdminTransactions = (params: QueryParams) =>
  adminApi.get('/admin/payments/transactions', { params }).then((r) => r.data.data);

export const getAdminPaymentStats = () =>
  adminApi.get('/admin/payments/stats').then((r) => r.data.data);

export const refundAdminTransaction = (id: string, reason: string) =>
  adminApi.post(`/admin/payments/transactions/${id}/refund`, { reason }).then((r) => r.data);

export const getAdminWebhookLogs = (params: QueryParams) =>
  adminApi.get('/admin/payments/webhooks', { params }).then((r) => r.data.data);

// ── Settings ───────────────────────────────────────────────────────
export const getAdminSettings = () =>
  adminApi.get('/admin/settings').then((r) => r.data.settings);

export const saveAdminSettings = (payload: RequestPayload) =>
  adminApi.patch('/admin/settings', payload).then((r) => r.data.settings);

// ── Analytics ──────────────────────────────────────────────────────
export const getAdminAnalytics = (params: QueryParams) =>
  adminApi.get('/admin/analytics/stats', { params }).then((r) => r.data);

// ── Logs ───────────────────────────────────────────────────────────
export const getAdminLogs = (params: QueryParams) =>
  adminApi.get('/admin/logs', { params }).then((r) => r.data.data);

export const exportAdminLogs = (params: QueryParams) =>
  adminApi.get('/admin/logs/export', { params }).then((r) => r.data);

// ── Support Cases ──────────────────────────────────────────────────
export const getAdminSupportCases = (params: QueryParams) =>
  adminApi.get('/admin/support', { params }).then((r) => r.data.data);

export const getAdminSupportCase = (id: string) =>
  adminApi.get(`/admin/support/${id}`).then((r) => r.data.supportCase);

export const updateAdminSupportCase = (id: string, payload: RequestPayload) =>
  adminApi.patch(`/admin/support/${id}`, payload).then((r) => r.data.supportCase);

export const replyAdminSupportCase = (id: string, message: string) =>
  adminApi.post(`/admin/support/${id}/messages`, { message }).then((r) => r.data.supportCase);

export const addAdminSupportNote = (id: string, note: string) =>
  adminApi.post(`/admin/support/${id}/notes`, { note }).then((r) => r.data.supportCase);

// ── AI Ops, Platform Health & Search ───────────────────────────────
export const getAdminAiOps = () =>
  adminApi.get('/admin/ai-ops').then((r) => r.data.data);

export const retryAdminSessionEvaluation = (sessionId: string) =>
  adminApi.post(`/admin/sessions/${sessionId}/retry-evaluation`).then((r) => r.data);

export const getAdminPlatformHealth = () =>
  adminApi.get('/admin/health').then((r) => r.data.health);

export const getAdminBackgroundJobs = (params: QueryParams) =>
  adminApi.get('/admin/jobs', { params }).then((r) => r.data.data);

export const retryAdminBackgroundJob = (jobId: string) =>
  adminApi.post(`/admin/jobs/${jobId}/retry`).then((r) => r.data);

export const getAdminNotificationHealth = () =>
  adminApi.get('/admin/notifications/health').then((r) => r.data.data);

export const getAdminAssessments = (params: QueryParams) =>
  adminApi.get('/admin/assessments', { params }).then((r) => r.data.data);

export const getAdminApplications = (params: QueryParams) =>
  adminApi.get('/admin/applications', { params }).then((r) => r.data.data);

export const searchAdminGlobal = (q: string) =>
  adminApi.get('/admin/search', { params: { q } }).then((r) => r.data);

// ── User Operations ────────────────────────────────────────────────
export const getAdminUserAudit = (id: string) =>
  adminApi.get(`/admin/users/${id}/audit`).then((r) => r.data.logs);

export const exportAdminUserData = (id: string) =>
  adminApi.get(`/admin/users/${id}/export`).then((r) => r.data);

export const addAdminUserNote = (id: string, note: string) =>
  adminApi.post(`/admin/users/${id}/notes`, { note }).then((r) => r.data.supportNotes);

export const softDeleteAdminUser = (id: string) =>
  adminApi.post(`/admin/users/${id}/soft-delete`).then((r) => r.data);

export const restoreAdminUser = (id: string) =>
  adminApi.post(`/admin/users/${id}/restore`).then((r) => r.data.user);
