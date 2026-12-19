import { useState } from 'react';
import { Link } from 'react-router-dom';
import { resumeAPI } from '@/services/api';

export default function ResumeAtsPanel({ resumeId, defaultRole = '', mode = 'match' }) {
  const [jobTitle, setJobTitle] = useState(defaultRole);
  const [jobDescription, setJobDescription] = useState('');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleAnalyze(e) {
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
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to analyze resume against JD.');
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
              } catch (err) {
                setError(err?.message || 'Could not read that job description file.');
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
            <p className="text-xs font-medium text-[var(--cp-danger-ink)]">{error}</p>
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
        <div className="space-y-4 border-t border-surface-border pt-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <span className="text-sm font-medium text-ink">{result.matchExplanation || result.summary}</span>
              {result.evaluationMode && result.evaluationMode !== 'ai_assisted' && (
                <p className="text-xs text-[var(--cp-warning-ink)]">
                  Keyword coverage mode only (AI rewrite suggestions unavailable).
                </p>
              )}
            </div>
            <span className="font-display text-2xl font-bold text-[var(--cp-primary)]">{result.atsScore}/100</span>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[var(--cp-success-ink)] mb-2">Matched Skills</p>
              <div className="flex flex-wrap gap-1.5">
                {(result.matchedSkills || result.matchedKeywords || []).map((kw) => (
                  <span key={kw} className="badge badge-success">{kw}</span>
                ))}
              </div>
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[var(--cp-danger-ink)] mb-2">Keywords not found in resume</p>
              <div className="flex flex-wrap gap-1.5">
                {(result.missingSkills || result.missingKeywords || []).map((kw) => (
                  <span key={kw} className="badge badge-danger">{kw}</span>
                ))}
              </div>
              <p className="text-xs text-ink-muted">A keyword absent from this resume may still be a skill you have. Verify each gap and add truthful evidence where appropriate.</p>
            </div>
          </div>

          {(result.bulletRewrites || []).length > 0 && (
            <div className="space-y-2.5">
              <p className="text-xs font-bold uppercase tracking-wider text-ink-muted">Suggested Bullet Rewrites</p>
              {result.bulletRewrites.map((b, idx) => (
                <div key={idx} className="rounded-lg border border-surface-border bg-surface p-3 space-y-1.5 text-xs">
                  <p className="text-ink-muted line-through">{b.original}</p>
                  <p className="font-semibold text-[var(--cp-success-ink)]">{b.rewritten}</p>
                  {b.rationale && <p className="text-ink-muted">{b.rationale}</p>}
                </div>
              ))}
            </div>
          )}

          {Array.isArray(result.recommendedPractice) && result.recommendedPractice.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-ink-muted">Preparation Recommendations</p>
              <div className="flex flex-wrap gap-2">
                {result.recommendedPractice.map((item, idx) => (
                  <Link key={idx} to={item.path} className="btn-secondary !min-h-8 !px-3 text-xs">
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
