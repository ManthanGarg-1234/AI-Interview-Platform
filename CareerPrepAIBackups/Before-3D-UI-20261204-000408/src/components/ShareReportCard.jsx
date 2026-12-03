import { useState } from 'react';
import { Copy, Check, Link2, Lock, Printer } from 'lucide-react';
import api from '@/lib/axios';

export default function ShareReportCard({ sessionId, reportData = null }) {
  const [shareUrl, setShareUrl] = useState('');
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleGenerateLink() {
    if (!sessionId) return;
    setLoading(true);
    setError('');
    try {
      const res = await api.post(`/reports/sessions/${sessionId}/share`);
      const url = res.data?.data?.shareUrl || '';
      setShareUrl(url);
      if (url && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        setTimeout(() => setCopied(false), 2500);
      }
    } catch (err) {
      setError(err?.response?.data?.message || 'Could not generate share link.');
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
    } catch (err) {
      setError(err?.response?.data?.message || 'Could not revoke share link.');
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
          {shareUrl && (
            <button
              type="button"
              onClick={handleRevokeLink}
              disabled={loading}
              className="btn-secondary !min-h-9 !px-3.5 text-xs"
            >
              <Lock size={14} aria-hidden="true" /> Make Private
            </button>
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
        </div>
      )}
    </section>
  );
}
