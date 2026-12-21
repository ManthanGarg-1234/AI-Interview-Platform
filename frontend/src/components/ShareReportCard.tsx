import { useState } from 'react';
import { Copy, Check, Link2, Lock, Printer } from 'lucide-react';
import api from '@/lib/axios';
import { getApiErrorMessage } from '@/lib/apiError';

interface ShareReportData {
  candidateName?: string;
  role?: string;
  company?: string;
  overallScore?: number | null;
  overallFeedback?: string;
  shareExpiresAt?: string | null;
}

interface ShareReportCardProps {
  sessionId?: string;
  reportData?: ShareReportData | null;
}

export default function ShareReportCard({ sessionId, reportData = null }: ShareReportCardProps) {
  const [shareUrl, setShareUrl] = useState('');
  const [shareExpiresAt, setShareExpiresAt] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [confirmRevoke, setConfirmRevoke] = useState(false);

  async function handleGenerateLink() {
    if (!sessionId) return;
    setLoading(true);
    setError('');
    try {
      const res = await api.post(`/reports/sessions/${sessionId}/share`);
      const url = res.data?.data?.shareUrl || '';
      setShareUrl(url);
      setShareExpiresAt(res.data?.data?.shareExpiresAt || null);
      if (url && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        setTimeout(() => setCopied(false), 2500);
      }
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, 'Could not generate share link.'));
    } finally {
      setLoading(false);
    }
  }

  async function handleRevokeLink() {
    if (!sessionId) return;
    setLoading(true);
    setError('');
    try {
      await api.delete(`/reports/sessions/${sessionId}/share`);
      setShareUrl('');
      setShareExpiresAt(null);
      setConfirmRevoke(false);
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, 'Could not revoke share link.'));
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="card p-5 space-y-4 print:border-0 print:shadow-none">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div>
          <h3 className="font-display text-base font-semibold text-ink">Shareable Report</h3>
          <p className="text-xs text-ink-muted">
            Generate a read-only link for a mentor or export a clean print/PDF summary.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {sessionId && (
            <button
              type="button"
              onClick={handleGenerateLink}
              disabled={loading}
              className="btn-primary !min-h-9 !px-3.5 text-xs"
            >
              <Link2 size={14} aria-hidden="true" />
              {loading ? 'Generating…' : copied ? 'Link Copied' : 'Generate & Copy Link'}
            </button>
          )}
          {shareUrl && !confirmRevoke && (
            <button
              type="button"
              onClick={() => setConfirmRevoke(true)}
              disabled={loading}
              className="btn-secondary !min-h-9 !px-3.5 text-xs"
            >
              <Lock size={14} aria-hidden="true" /> Make Private
            </button>
          )}
          {shareUrl && confirmRevoke && (
            <div className="flex items-center gap-2 text-xs" role="group" aria-label="Confirm making report private">
              <span className="text-ink-muted">Remove public access?</span>
              <button type="button" onClick={handleRevokeLink} disabled={loading} className="btn-danger !min-h-8 !px-3 text-xs">
                Yes, make private
              </button>
              <button type="button" onClick={() => setConfirmRevoke(false)} disabled={loading} className="btn-ghost !min-h-8 !px-3 text-xs">
                Cancel
              </button>
            </div>
          )}
          <button
            type="button"
            onClick={() => window.print()}
            className="btn-secondary !min-h-9 !px-3.5 text-xs"
          >
            <Printer size={14} aria-hidden="true" /> Print / Save PDF
          </button>
        </div>
      </div>

      {shareUrl && (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-surface-border bg-surface px-3 py-2 text-xs print:hidden">
          <span className="truncate font-mono text-[var(--cp-primary)]">{shareUrl}</span>
          <button
            type="button"
            onClick={() => {
              navigator.clipboard?.writeText(shareUrl);
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            }}
            className="btn-ghost !min-h-7 !px-2.5 text-xs shrink-0"
          >
            {copied ? <><Check size={13} aria-hidden="true" /> Copied</> : <><Copy size={13} aria-hidden="true" /> Copy</>}
          </button>
        </div>
      )}
      {shareUrl && shareExpiresAt && (
        <p className="text-xs text-ink-muted print:hidden">
          Public access expires {new Date(shareExpiresAt).toLocaleDateString()}.
        </p>
      )}

      {error && (
        <p role="alert" className="text-xs font-medium text-[var(--cp-danger-ink)] print:hidden">
          {error}
        </p>
      )}

      {reportData && (
        <div className="border-t border-surface-border pt-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-display text-base font-bold text-ink">{reportData.candidateName || 'Candidate'}</p>
              <p className="text-xs text-ink-muted">
                {reportData.role}
                {reportData.company ? ` · ${reportData.company}` : ''}
              </p>
            </div>
            {reportData.overallScore !== null && reportData.overallScore !== undefined && (
              <div className="text-right">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">Overall Score</span>
                <p className="font-display text-2xl font-bold text-[var(--cp-primary)]">{reportData.overallScore}%</p>
              </div>
            )}
          </div>
          {reportData.overallFeedback && (
            <p className="text-xs leading-relaxed text-ink-muted">{reportData.overallFeedback}</p>
          )}
          {reportData.shareExpiresAt && (
            <p className="text-xs text-ink-muted">
              This public link expires {new Date(reportData.shareExpiresAt).toLocaleDateString()}.
            </p>
          )}
          <div className="rounded-lg border border-surface-border bg-surface p-3 text-xs text-ink-muted">
            <p className="font-semibold text-ink">Public preview</p>
            <p className="mt-1">The public link includes candidate name/headline, role, score, strengths, improvement areas, and question-level feedback. It does not include private answer drafts or notes.</p>
          </div>
        </div>
      )}
    </section>
  );
}
