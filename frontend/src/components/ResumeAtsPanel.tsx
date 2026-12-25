import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { resumeAPI } from '@/services/api';
import { getApiErrorMessage } from '@/lib/apiError';

interface ResumeAtsResult {
  matchExplanation?: string;
  summary?: string;
  evaluationMode?: string;
  atsScore?: number;
  confidence?: string;
  roleMatchScore?: number | null;
  atsReadabilityScore?: number | null;
  dimensions?: Array<{ key: string; label: string; score: number; summary?: string }>;
  strengths?: Array<{ title: string; detail: string }>;
  weaknesses?: Array<{ title: string; detail: string }>;
  priorityActions?: Array<{ title: string; detail: string }>;
  matchedSkills?: string[];
  matchedKeywords?: string[];
  missingSkills?: string[];
  missingKeywords?: string[];
  bulletRewrites?: Array<{ original: string; rewritten: string; rationale?: string }>;
  atsIssues?: string[];
  requiredRequirements?: Array<{ requirement: string; matchType: string; evidence?: string }>;
  preferredRequirements?: Array<{ requirement: string; matchType: string; evidence?: string }>;
  weakResumeBullets?: Array<{ bullet: string; issue: string; recommendation: string }>;
  formattingIssues?: string[];
  recommendationExplanation?: string;
  recommendedPractice?: Array<{ path: string; title: string }>;
}

interface ResumeAtsPanelProps {
  resumeId: string;
  defaultRole?: string;
  mode?: 'match' | 'skills';
}

export default function ResumeAtsPanel({ resumeId, defaultRole = '', mode = 'match' }: ResumeAtsPanelProps) {
  const [jobTitle, setJobTitle] = useState(defaultRole);
  const [jobDescription, setJobDescription] = useState('');
  const [result, setResult] = useState<ResumeAtsResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleAnalyze(e?: FormEvent<HTMLFormElement>) {
    e?.preventDefault?.();
    setError('');
    if (jobDescription.trim().length < 50) {
      setError('Please provide a job description with at least 50 characters.');
      return;
    }
    if (jobDescription.length > 5000) {
      setError('Job descriptions must be 5,000 characters or fewer.');
      return;
    }
    setResult(null);
    setLoading(true);
    try {
      const res = await resumeAPI.scoreAgainstJob(resumeId, { jobTitle, jobDescription });
      setResult(res.data?.data || res.data);
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, 'Failed to analyze resume against JD.'));
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="card p-5 space-y-4 mt-4">
      <div>
        <h3 className="font-display text-base font-bold text-ink">{mode === 'skills' ? 'Documented skill gaps' : 'Role fit & ATS keyword match'}</h3>
        <p className="text-xs text-ink-muted">
          Compare the selected resume against a target job description. This is keyword coverage, not a measure of your actual proficiency.
        </p>
      </div>

      <form onSubmit={handleAnalyze} className="space-y-3">
        <input
          type="text"
          aria-label="Target role"
          value={jobTitle}
          onChange={(e) => setJobTitle(e.target.value)}
          placeholder="Target Role (e.g., Backend Engineer)"
          className="form-input text-sm"
        />
        <label className="block">
          <span className="form-label">Job description</span>
          <input
            type="file"
            accept=".txt,text/plain"
            aria-label="Upload job description text file"
            className="form-input text-sm"
            onChange={async (event) => {
              const file = event.target.files?.[0];
              event.target.value = '';
              if (!file) return;
              if (file.size > 100 * 1024 || (!file.type.startsWith('text/') && !file.name.toLowerCase().endsWith('.txt'))) {
                setError('Upload a plain text job description under 100 KB.');
                return;
              }
              try {
                setJobDescription((await file.text()).slice(0, 5000));
                setError('');
              } catch (err: unknown) {
                setError(err instanceof Error ? err.message : 'Could not read that job description file.');
              }
            }}
          />
        </label>
        <textarea
          rows={5}
          aria-label="Target job description"
          maxLength={5000}
          value={jobDescription}
          onChange={(e) => setJobDescription(e.target.value)}
          placeholder="Paste the target job description here (50–5,000 characters)…"
          className="form-textarea text-sm"
        />
        <p className="text-xs text-ink-muted">{jobDescription.length}/5,000 characters</p>
        {error && (
          <div role="alert" className="space-y-2">
            <p className="text-xs font-medium text-black">{error}</p>
            <button type="button" className="btn-secondary !min-h-8 !px-3 text-xs" onClick={() => handleAnalyze()}>
              Retry analysis
            </button>
          </div>
        )}
        <button type="submit" disabled={loading || jobDescription.trim().length < 50} className="btn-primary text-xs">
          {loading ? 'Finding resume gaps…' : 'Find my resume gaps'}
        </button>
      </form>

      {result && (
        <div className="space-y-4 rounded-xl border border-black bg-white p-5 text-black">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <span className="text-sm font-medium text-black">{result.matchExplanation || result.summary}</span>
              {['keyword_only', 'keyword_fallback'].includes(result.evaluationMode || '') && (
                <p className="text-xs text-black">
                  Keyword coverage mode only (AI rewrite suggestions unavailable).
                </p>
              )}
              {result.evaluationMode === 'evidence_based' && (
                <p className="text-xs text-black">
                  Evidence-based report with deterministic scoring.
                </p>
              )}
            </div>
            <div className="text-right">
              <span className="font-display text-3xl font-bold text-black">{result.atsScore}/100</span>
              {result.confidence && <p className="text-[10px] uppercase tracking-wider text-black">{result.confidence} confidence</p>}
            </div>
          </div>

          {(result.roleMatchScore != null || result.atsReadabilityScore != null) && (
            <div className="grid gap-3 sm:grid-cols-2">
              {([
                ['Role match', result.roleMatchScore],
                ['ATS readability', result.atsReadabilityScore],
              ] as Array<[string, number | null | undefined]>).map(([label, score]) => (
                <div key={label} className="rounded-xl border border-black/30 bg-white p-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-black">{label}</span>
                    <span className="font-bold text-black">{score}/100</span>
                  </div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-black/10">
                    <div className="h-full rounded-full bg-black" style={{ width: `${score}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}

          {(result.dimensions || []).length > 0 && (
            <div className="rounded-xl border border-black/30 bg-white p-4">
              <p className="text-xs font-bold uppercase tracking-wider text-black">Score dimensions</p>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {result.dimensions?.map((dimension) => (
                  <div key={dimension.key}>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-black">{dimension.label}</span>
                      <span className="text-black">
                        {dimension.score}/100
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-black/10">
                      <div
                        className="h-full rounded-full bg-black"
                        style={{ width: `${dimension.score}%` }}
                      />
                    </div>
                    <p className="mt-1 text-[11px] leading-4 text-black">{dimension.summary}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {(result.strengths || []).length > 0 && (
            <div className="rounded-xl border border-black/30 bg-white p-4">
              <p className="text-xs font-bold uppercase tracking-wider text-black">Best points</p>
              <ul className="mt-2 space-y-2 text-xs text-black">
                {result.strengths?.map((item, index) => (
                  <li key={`${item.title}-${index}`}><strong>{item.title}:</strong> {item.detail}</li>
                ))}
              </ul>
            </div>
          )}

          {(result.weaknesses || []).length > 0 && (
            <div className="rounded-xl border border-black/30 bg-white p-4">
              <p className="text-xs font-bold uppercase tracking-wider text-black">Weak points to improve</p>
              <ul className="mt-2 space-y-2 text-xs text-black">
                {result.weaknesses?.map((item, index) => (
                  <li key={`${item.title}-${index}`}><strong>{item.title}:</strong> {item.detail}</li>
                ))}
              </ul>
            </div>
          )}

          {(result.priorityActions || []).length > 0 && (
            <div className="rounded-xl border border-black/30 bg-white p-4">
              <p className="text-xs font-bold uppercase tracking-wider text-black">Priority improvement plan</p>
              <ol className="mt-3 space-y-3">
                {result.priorityActions?.map((action, index) => (
                  <li key={`${action.title}-${index}`} className="flex gap-3 text-xs">
                    <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full border border-black bg-white font-bold text-black">{index + 1}</span>
                    <div>
                      <p className="font-semibold text-black">{action.title}</p>
                      <p className="mt-0.5 text-black">{action.detail}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-black mb-2">Matched Skills</p>
              <div className="flex flex-wrap gap-1.5">
                {(result.matchedSkills || result.matchedKeywords || []).map((kw) => (
                  <span key={kw} className="rounded-full border border-black bg-white px-2 py-1 text-xs text-black">{kw}</span>
                ))}
              </div>
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-black mb-2">Keywords not found in resume</p>
              <div className="flex flex-wrap gap-1.5">
                {(result.missingSkills || result.missingKeywords || []).map((kw) => (
                  <span key={kw} className="rounded-full border border-black bg-black px-2 py-1 text-xs text-white">{kw}</span>
                ))}
              </div>
              <p className="text-xs text-black">A keyword absent from this resume may still be a skill you have. Verify each gap and add truthful evidence where appropriate.</p>
            </div>
          </div>

          {((result.requiredRequirements || []).length > 0 || (result.preferredRequirements || []).length > 0) && (
            <div className="grid gap-4 sm:grid-cols-2">
              {([
                ['Required', result.requiredRequirements || []],
                ['Preferred', result.preferredRequirements || []],
              ] as Array<[string, Array<{ requirement: string; matchType: string; evidence?: string }>]>).map(([label, items]) => (
                <div key={label} className="rounded-lg border border-black/30 bg-white p-3">
                  <p className="text-xs font-bold uppercase tracking-wider text-black">{label} keywords</p>
                  <ul className="mt-2 space-y-1 text-xs text-black">
                    {items.map((item) => (
                      <li key={item.requirement}>
                        <strong>{item.requirement}</strong>: {item.matchType === 'missing' ? 'Missing evidence' : 'Evidence found'}
                        {item.evidence ? ` — ${item.evidence}` : ''}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}

          {(result.weakResumeBullets || []).length > 0 && (
            <div className="rounded-lg border border-black/30 bg-white p-3">
              <p className="text-xs font-bold uppercase tracking-wider text-black">Weak resume bullets</p>
              <ul className="mt-2 space-y-2 text-xs text-black">
                {result.weakResumeBullets?.map((item, index) => (
                  <li key={`${item.bullet}-${index}`}>
                    <strong>{item.bullet}</strong>
                    <span> — {item.recommendation}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {(result.bulletRewrites || []).length > 0 && (
            <div className="space-y-2.5">
              <p className="text-xs font-bold uppercase tracking-wider text-black">Suggested Bullet Rewrites</p>
              {result.bulletRewrites?.map((b, idx) => (
                <div key={idx} className="rounded-lg border border-black/30 bg-white p-3 space-y-1.5 text-xs">
                  <p className="text-black line-through">{b.original}</p>
                  <p className="font-semibold text-black">{b.rewritten}</p>
                  {b.rationale && <p className="text-black">{b.rationale}</p>}
                </div>
              ))}
            </div>
          )}

          {(result.atsIssues || []).length > 0 && (
            <div className="text-xs text-black">
              <p className="font-bold uppercase tracking-wider">ATS parsing issues</p>
              <ul className="mt-2 list-disc space-y-1 pl-5">
                {result.atsIssues?.map((issue, index) => <li key={`${issue}-${index}`}>{issue}</li>)}
              </ul>
            </div>
          )}

          {Array.isArray(result.recommendedPractice) && result.recommendedPractice.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-black">Preparation Recommendations</p>
              <div className="flex flex-wrap gap-2">
                {result.recommendedPractice?.map((item, idx) => (
                  <Link key={idx} to={item.path} className="inline-flex min-h-8 items-center rounded-lg border border-black bg-white px-3 text-xs text-black">
                    {item.title}
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
