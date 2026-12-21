import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { BrainCircuit } from 'lucide-react';
import api from '@/lib/axios';
import ShareReportCard from '@/components/ShareReportCard';
import ThemeToggle from '@/components/ui/ThemeToggle';

interface PublicReport {
  candidateName?: string;
  role?: string;
  company?: string;
  overallScore?: number | null;
  shareExpiresAt?: string | null;
  strengths?: string[];
  areasForImprovement?: string[];
  answers?: Array<{
    questionText: string;
    aiScore?: number | null;
    aiFeedback?: string;
  }>;
}

const errorMessage = (error: unknown, fallback: string): string => {
  if (typeof error !== 'object' || error === null || !('response' in error)) return fallback;
  const { response } = error;
  if (typeof response !== 'object' || response === null || !('data' in response)) return fallback;
  const { data } = response;
  if (
    typeof data === 'object' &&
    data !== null &&
    'message' in data &&
    typeof data.message === 'string'
  ) {
    return data.message;
  }
  return fallback;
};

export default function PublicReportPage() {
  const { token } = useParams();
  const [report, setReport] = useState<PublicReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function loadReport() {
      try {
        const res = await api.get(`/reports/public/${token}`);
        if (active) setReport(res.data?.data || null);
      } catch (err) {
        if (active) {
          setError(errorMessage(err, 'Report not found or private.'));
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    loadReport();
    return () => {
      active = false;
    };
  }, [token]);

  return (
    <div className="min-h-screen bg-surface text-ink">
      <header className="border-b border-surface-border bg-surface-card print:hidden">
        <div className="mx-auto flex h-14 max-w-4xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2 font-display text-sm font-bold text-ink">
            <BrainCircuit size={18} className="text-[var(--cp-primary)]" aria-hidden="true" />
            HirePulseAI
          </Link>
          <ThemeToggle />
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6 space-y-6">
        {loading ? (
          <div className="card p-8 text-sm text-ink-muted" role="status">Loading shared interview report…</div>
        ) : error || !report ? (
          <div role="alert" className="card p-6 border-l-4 border-l-[var(--cp-danger)]">
            <p className="font-semibold text-ink">Report unavailable</p>
            <p className="mt-1 text-sm text-ink-muted">{error || 'This shared report does not exist or is private.'}</p>
          </div>
        ) : (
          <>
            <ShareReportCard
              reportData={{
                candidateName: report.candidateName,
                role: report.role,
                company: report.company,
                overallScore: report.overallScore,
                shareExpiresAt: report.shareExpiresAt,
              }}
            />

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <section className="card p-5">
                <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--cp-success-ink)] mb-3">
                  Strengths
                </h2>
                {report.strengths?.length ? (
                  <ul className="list-disc list-inside space-y-1.5 text-sm text-ink-muted">
                    {report.strengths.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-ink-muted">No strengths recorded.</p>
                )}
              </section>

              <section className="card p-5">
                <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--cp-warning-ink)] mb-3">
                  Areas for Improvement
                </h2>
                {report.areasForImprovement?.length ? (
                  <ul className="list-disc list-inside space-y-1.5 text-sm text-ink-muted">
                    {report.areasForImprovement.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-ink-muted">No improvement notes recorded.</p>
                )}
              </section>
            </div>

            <section className="card p-5 space-y-4">
              <h2 className="text-xs font-bold uppercase tracking-wider text-ink-muted">
                Question Breakdown
              </h2>
              <div className="divide-y divide-surface-border">
                {(report.answers || []).map((ans, idx) => (
                  <div key={idx} className="py-3.5 first:pt-0 last:pb-0 space-y-1.5">
                    <div className="flex items-start justify-between gap-4">
                      <p className="text-sm font-semibold text-ink">
                        Q{idx + 1}. {ans.questionText}
                      </p>
                      {ans.aiScore !== null && ans.aiScore !== undefined && (
                        <span className="badge badge-brand shrink-0">Score: {ans.aiScore}/10</span>
                      )}
                    </div>
                    {ans.aiFeedback && (
                      <p className="text-xs leading-relaxed text-ink-muted">{ans.aiFeedback}</p>
                    )}
                  </div>
                ))}
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  );
}
