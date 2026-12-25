import { useState, useEffect, useCallback } from 'react';
import { Cpu, RefreshCw, RotateCcw, AlertTriangle, Activity } from 'lucide-react';
import toast from 'react-hot-toast';
import {
  getAdminAiOps,
  getAdminPlatformHealth,
  getAdminBackgroundJobs,
  retryAdminSessionEvaluation,
  getAdminNotificationHealth,
  retryAdminBackgroundJob,
} from '@/services/admin.service';
import { getApiErrorMessage } from '@/lib/apiError';

interface FailedSession {
  _id: string;
  interviewId?: { jobTitle?: string } | null;
  userId?: { email?: string } | null;
  evaluationStatus: string;
}

interface FailedResume {
  _id: string;
  originalName: string;
  userId?: { email?: string } | null;
  parseError?: string;
}

interface AiOps {
  metrics?: {
    configured?: boolean;
    model?: string;
    requests?: number;
    failures?: number;
    failureRate?: number;
    avgLatencyMs?: number;
    retries?: number;
    tokens?: { total?: number; prompt?: number };
  };
  failedSessions: FailedSession[];
  failedResumes: FailedResume[];
  provider?: string;
  dateAnalytics?: Record<string, { requests: number; failures: number; inputTokens: number; outputTokens: number; estimatedCostUsd: number; latencyMs: number }>;
  featureAnalytics?: Record<string, { requests: number; failures: number; inputTokens: number; outputTokens: number; estimatedCostUsd: number; latencyMs: number }>;
}

interface PlatformHealth {
  database: string;
  redis: string;
  socket?: { activeConnections?: number };
  queues?: { pendingEvaluations?: number };
}

interface BackgroundJobs {
  jobs: Array<{
    _id: string;
    type: string;
    status: string;
    attempts: number;
    maxAttempts: number;
    updatedAt?: string;
    lastError?: string;
  }>;
  counts: Record<string, number>;
}
interface NotificationHealth {
  counts?: Record<string, number>;
  recentDeliveries?: Array<{ _id: string; type: string; deliveryStatus: string; emailStatus: string; attempts: number; lastError?: string }>;
}

export default function AdminAiOpsPage() {
  const [ops, setOps] = useState<AiOps | null>(null);
  const [health, setHealth] = useState<PlatformHealth | null>(null);
  const [jobData, setJobData] = useState<BackgroundJobs>({ jobs: [], counts: {} });
  const [jobStatus, setJobStatus] = useState('all');
  const [loading, setLoading] = useState(true);
  const [retryingId, setRetryingId] = useState('');
  const [notificationHealth, setNotificationHealth] = useState<NotificationHealth | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [aiOps, platformHealth, jobsRes, notificationRes] = await Promise.all([
        getAdminAiOps(),
        getAdminPlatformHealth(),
        getAdminBackgroundJobs({ status: jobStatus }),
        getAdminNotificationHealth(),
      ]);
      setOps(aiOps);
      setHealth(platformHealth);
      setJobData(jobsRes || { jobs: [], counts: {} });
      setNotificationHealth(notificationRes || null);
    } catch {
      toast.error('Failed to load AI operations telemetry.');
    } finally {
      setLoading(false);
    }
  }, [jobStatus]);

  useEffect(() => { loadData(); }, [loadData]);

  const handleRetry = async (sessionId: string) => {
    setRetryingId(sessionId);
    try {
      const res = await retryAdminSessionEvaluation(sessionId);
      toast.success(res.message || 'Evaluation re-queued.');
      loadData();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Unable to retry evaluation.'));
    } finally {
      setRetryingId('');
    }
  };

  const handleJobRetry = async (jobId: string) => {
    setRetryingId(jobId);
    try {
      await retryAdminBackgroundJob(jobId);
      toast.success('Background job re-queued safely.');
      loadData();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Unable to retry background job.'));
    } finally {
      setRetryingId('');
    }
  };

  if (loading && !ops) {
    return <div className="p-6 text-sm text-ink-muted">Loading AI operations telemetry...</div>;
  }

  const metrics = ops?.metrics || {};
  const tokens = metrics.tokens || {};

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink">AI Operations & Platform Health</h1>
          <p className="mt-1 text-sm text-ink-muted">Monitor provider latency, token consumption, infrastructure health, and recover failed evaluations.</p>
        </div>
        <button type="button" onClick={loadData} className="btn-secondary inline-flex items-center gap-1.5 h-9 px-3 text-sm">
          <RefreshCw size={14} aria-hidden="true" /> Refresh
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card p-4">
          <p className="text-xs font-medium text-ink-muted">AI Provider</p>
          <p className="mt-1 text-lg font-bold text-ink">{metrics.configured ? 'Configured' : 'Unconfigured'}</p>
          <p className="mt-0.5 text-xs text-ink-subtle truncate">{metrics.model || '—'}</p>
        </div>
        <div className="card p-4">
          <p className="text-xs font-medium text-ink-muted">Requests / Failures</p>
          <p className="mt-1 text-lg font-bold text-ink">{metrics.requests || 0} / {metrics.failures || 0}</p>
          <p className="mt-0.5 text-xs text-ink-subtle">Failure rate: {((metrics.failureRate || 0) * 100).toFixed(1)}%</p>
        </div>
        <div className="card p-4">
          <p className="text-xs font-medium text-ink-muted">Avg Latency</p>
          <p className="mt-1 text-lg font-bold text-ink">{metrics.avgLatencyMs || 0} ms</p>
          <p className="mt-0.5 text-xs text-ink-subtle">Retries: {metrics.retries || 0}</p>
        </div>
        <div className="card p-4">
          <p className="text-xs font-medium text-ink-muted">Total Tokens</p>
          <p className="mt-1 text-lg font-bold text-ink">{(tokens.total || 0).toLocaleString()}</p>
          <p className="mt-0.5 text-xs text-ink-subtle">Prompt: {(tokens.prompt || 0).toLocaleString()}</p>
        </div>
      </div>

      {(ops?.featureAnalytics || ops?.dateAnalytics) && (
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="card p-5">
            <h2 className="font-display text-base font-bold text-ink">Feature-wise AI Usage</h2>
            <div className="mt-3 space-y-2">
              {Object.entries(ops.featureAnalytics || {}).slice(0, 12).map(([feature, value]) => (
                <div key={feature} className="flex items-center justify-between gap-3 rounded-lg border border-[rgb(var(--cp-border))] p-2 text-xs">
                  <span className="font-medium text-ink">{feature}</span>
                  <span className="text-ink-muted">{value.requests} requests · {value.failures} failures · ${value.estimatedCostUsd.toFixed(4)}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="card p-5">
            <h2 className="font-display text-base font-bold text-ink">Date-wise AI Usage</h2>
            <div className="mt-3 space-y-2">
              {Object.entries(ops.dateAnalytics || {}).slice(-30).map(([date, value]) => (
                <div key={date} className="flex items-center justify-between gap-3 rounded-lg border border-[rgb(var(--cp-border))] p-2 text-xs">
                  <span className="font-medium text-ink">{date}</span>
                  <span className="text-ink-muted">{value.requests} requests · {(value.inputTokens + value.outputTokens).toLocaleString()} tokens · ${value.estimatedCostUsd.toFixed(4)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {health && (
        <div className="card p-5">
          <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
            <Activity size={16} aria-hidden="true" /> Infrastructure & Queue Status
          </h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4 text-sm">
            <div><span className="text-ink-muted">Database:</span> <span className="font-semibold text-ink">{health.database}</span></div>
            <div><span className="text-ink-muted">Redis:</span> <span className="font-semibold text-ink">{health.redis}</span></div>
            <div><span className="text-ink-muted">Socket Connections:</span> <span className="font-semibold text-ink">{health.socket?.activeConnections ?? 0}</span></div>
            <div><span className="text-ink-muted">Pending Evals:</span> <span className="font-semibold text-ink">{health.queues?.pendingEvaluations ?? 0}</span></div>
          </div>
        </div>
      )}

      {notificationHealth && (
        <div className="card p-5">
          <h2 className="font-display text-base font-bold text-ink">Notification Delivery</h2>
          <p className="mt-2 text-xs text-ink-muted">
            Pending: {notificationHealth.counts?.pending || 0} · Sent: {notificationHealth.counts?.sent || 0} · Failed: {notificationHealth.counts?.failed || 0} · Partial: {notificationHealth.counts?.partial || 0}
          </p>
          {(notificationHealth.recentDeliveries || []).length > 0 && (
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {notificationHealth.recentDeliveries?.slice(0, 6).map((item) => (
                <div key={item._id} className="rounded-lg border border-[rgb(var(--cp-border))] p-3 text-xs">
                  <p className="font-semibold text-ink">{item.type}</p>
                  <p className="text-ink-muted">{item.deliveryStatus} · email: {item.emailStatus} · attempts: {item.attempts}</p>
                  {item.lastError && <p className="mt-1 truncate text-red-500">{item.lastError}</p>}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-bold text-ink">Background Job Queue</h2>
            <p className="text-xs text-ink-muted">
              Queued: {jobData.counts?.queued ?? 0} · Running: {jobData.counts?.running ?? 0} · Completed: {jobData.counts?.completed ?? 0} · Failed: {jobData.counts?.failed ?? 0} · Dead Letter: {jobData.counts?.dead_letter ?? 0}
            </p>
          </div>
          <select
            value={jobStatus}
            onChange={(e) => setJobStatus(e.target.value)}
            className="form-input h-8 text-xs"
            aria-label="Filter background jobs by status"
          >
            <option value="all">All statuses</option>
            <option value="queued">Queued</option>
            <option value="running">Running</option>
            <option value="completed">Completed</option>
            <option value="failed">Failed</option>
            <option value="dead_letter">Dead Letter</option>
          </select>
        </div>

        {(jobData.jobs || []).length === 0 ? (
          <p className="text-sm text-ink-muted">No background jobs match the selected filter.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[rgb(var(--cp-border))] text-ink-muted">
                  <th className="py-2 pr-3 font-semibold">Type</th>
                  <th className="py-2 pr-3 font-semibold">Status</th>
                  <th className="py-2 pr-3 font-semibold">Attempts</th>
                  <th className="py-2 pr-3 font-semibold">Updated</th>
                  <th className="py-2 font-semibold">Last Error</th>
                  <th className="py-2 pl-3 font-semibold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[rgb(var(--cp-border))]">
                {jobData.jobs.map((job) => (
                  <tr key={job._id}>
                    <td className="py-2.5 pr-3 font-medium text-ink">{job.type}</td>
                    <td className="py-2.5 pr-3">
                      <span className="badge text-[10px] uppercase">{job.status}</span>
                    </td>
                    <td className="py-2.5 pr-3 text-ink-muted">{job.attempts}/{job.maxAttempts}</td>
                    <td className="py-2.5 pr-3 text-ink-muted">
                      {job.updatedAt ? new Date(job.updatedAt).toLocaleString() : '—'}
                    </td>
                    <td className="py-2.5 max-w-xs truncate text-ink-muted">{job.lastError || '—'}</td>
                    <td className="py-2.5 pl-3">
                      {['failed', 'dead_letter'].includes(job.status) && (
                        <button type="button" onClick={() => handleJobRetry(job._id)} disabled={retryingId === job._id} className="btn-secondary h-7 px-2 text-[10px]">
                          {retryingId === job._id ? 'Retrying...' : 'Retry'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card p-5 space-y-3">
          <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
            <Cpu size={16} aria-hidden="true" /> Failed / Partial Session Evaluations
          </h2>
          {(ops?.failedSessions || []).length === 0 ? (
            <p className="text-sm text-ink-muted">No failed session evaluations.</p>
          ) : (
            <div className="divide-y divide-[rgb(var(--cp-border))]">
              {ops?.failedSessions.map((s) => (
                <div key={s._id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-ink">{s.interviewId?.jobTitle || 'Interview Session'}</p>
                    <p className="truncate text-xs text-ink-muted">{s.userId?.email || 'Candidate'} · status: {s.evaluationStatus}</p>
                  </div>
                  <button
                    type="button"
                    disabled={retryingId === s._id}
                    onClick={() => handleRetry(s._id)}
                    className="btn-secondary inline-flex shrink-0 items-center gap-1 px-3 py-1.5 text-xs"
                  >
                    <RotateCcw size={13} aria-hidden="true" /> Retry
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card p-5 space-y-3">
          <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
            <AlertTriangle size={16} aria-hidden="true" /> Resume Processing Failures
          </h2>
          {(ops?.failedResumes || []).length === 0 ? (
            <p className="text-sm text-ink-muted">No failed resume parses.</p>
          ) : (
            <div className="divide-y divide-[rgb(var(--cp-border))]">
              {ops?.failedResumes.map((r) => (
                <div key={r._id} className="py-3">
                  <p className="truncate text-sm font-semibold text-ink">{r.originalName}</p>
                  <p className="truncate text-xs text-ink-muted">{r.userId?.email || 'Candidate'} · {r.parseError || 'Parse failed'}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
