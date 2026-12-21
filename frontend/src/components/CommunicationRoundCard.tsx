import { useState, type FormEvent } from 'react';
import api from '@/lib/axios';
import { getApiErrorMessage } from '@/lib/apiError';

interface CommunicationPrompt {
  scenarioTitle?: string;
  topic?: string;
  context?: string;
  recipientRole?: string;
  simulatedPeers?: Array<{ speaker: string; stance: string; point: string }>;
  keyPointsToCover?: string[];
}

interface CommunicationEvaluation {
  score: number;
  feedback: string;
  speechMetrics?: {
    wordCount: number;
    totalFillers: number;
    speakingPaceWpm?: number | null;
    repeatedWords?: Array<{ word: string; count: number }>;
    audioPipelineNote?: string;
  };
  polishedVersion?: string;
}

interface CommunicationRoundCardProps {
  defaultRole?: string;
}

export default function CommunicationRoundCard({ defaultRole = 'Software Engineer' }: CommunicationRoundCardProps) {
  const [mode, setMode] = useState<'gd' | 'email'>('gd');
  const [topicHint, setTopicHint] = useState('');
  const [promptData, setPromptData] = useState<CommunicationPrompt | null>(null);
  const [submissionText, setSubmissionText] = useState('');
  const [evaluation, setEvaluation] = useState<CommunicationEvaluation | null>(null);
  const [loadingPrompt, setLoadingPrompt] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function handleGeneratePrompt() {
    setError('');
    setEvaluation(null);
    setLoadingPrompt(true);
    try {
      const res = await api.post('/communication/prompt', {
        mode,
        topicHint,
        role: defaultRole,
      });
      setPromptData(res.data?.data || null);
      setSubmissionText('');
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, 'Failed to generate scenario.'));
    } finally {
      setLoadingPrompt(false);
    }
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');
    if (!submissionText.trim()) {
      setError('Please write your response before submitting.');
      return;
    }
    setSubmitting(true);
    try {
      const contextText = mode === 'email'
        ? `${promptData?.scenarioTitle || ''}: ${promptData?.context || ''}`
        : `${promptData?.topic || ''}: ${promptData?.context || ''}`;
      const res = await api.post('/communication/submit', {
        mode,
        promptContext: contextText,
        submissionText,
      });
      setEvaluation(res.data?.data?.evaluation || null);
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, 'Failed to evaluate submission.'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="card p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-base font-bold text-ink">Communication Skills Round</h3>
          <p className="text-xs text-ink-muted">
            Practice Group Discussion points or workplace email writing with rubric review.
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-surface-border bg-surface p-0.5 text-xs">
          <button
            type="button"
            onClick={() => { setMode('gd'); setPromptData(null); setEvaluation(null); setError(''); }}
            className={`px-3 py-1.5 rounded-md font-semibold transition-colors ${
              mode === 'gd'
                ? 'bg-[var(--cp-primary)] text-[var(--cp-primary-ink)]'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            Group Discussion
          </button>
          <button
            type="button"
            onClick={() => { setMode('email'); setPromptData(null); setEvaluation(null); setError(''); }}
            className={`px-3 py-1.5 rounded-md font-semibold transition-colors ${
              mode === 'email'
                ? 'bg-[var(--cp-primary)] text-[var(--cp-primary-ink)]'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            Email Writing
          </button>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-2">
        <input
          type="text"
          aria-label="Scenario topic hint"
          value={topicHint}
          onChange={(e) => setTopicHint(e.target.value)}
          placeholder={
            mode === 'gd'
              ? 'Optional topic (e.g., AI in code reviews, remote work)…'
              : 'Optional email scenario (e.g., release delay, stakeholder update)…'
          }
          className="form-input flex-1 text-sm"
        />
        <button
          type="button"
          onClick={handleGeneratePrompt}
          disabled={loadingPrompt}
          className="btn-primary shrink-0 text-xs"
        >
          {loadingPrompt ? 'Generating…' : 'New Scenario'}
        </button>
      </div>

      {promptData && (
        <div className="rounded-lg border border-surface-border bg-surface p-4 space-y-2.5 text-xs">
          <p className="text-sm font-semibold text-ink">
            {mode === 'email' ? promptData.scenarioTitle : promptData.topic}
          </p>
          {promptData.recipientRole && (
            <p className="font-medium text-[var(--cp-primary)]">Recipient: {promptData.recipientRole}</p>
          )}
          <p className="leading-relaxed text-ink-muted">{promptData.context}</p>

          {Array.isArray(promptData.simulatedPeers) && promptData.simulatedPeers.length > 0 && (
            <div className="space-y-1.5 pt-1">
              <p className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">
                Simulated Panel Viewpoints
              </p>
              {promptData.simulatedPeers.map((peer, i) => (
                <div key={i} className="rounded-md border border-surface-border bg-surface-card px-3 py-2 text-ink">
                  <span className="font-semibold text-[var(--cp-accent-ink)]">{peer.speaker}</span> ({peer.stance}):{' '}
                  {peer.point}
                </div>
              ))}
            </div>
          )}

          {Array.isArray(promptData.keyPointsToCover) && promptData.keyPointsToCover.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {promptData.keyPointsToCover.map((pt, i) => (
                <span key={i} className="badge badge-slate">{pt}</span>
              ))}
            </div>
          )}
        </div>
      )}

      {promptData && (
        <form onSubmit={handleSubmit} className="space-y-3">
          <textarea
            rows={5}
            aria-label="Communication response"
            value={submissionText}
            onChange={(e) => setSubmissionText(e.target.value)}
            placeholder={
              mode === 'gd'
                ? 'Write your structured GD opening or counter-argument…'
                : 'Subject: …\n\nHi [Name],\n\nWrite your professional email here…'
            }
            className="form-textarea text-sm"
          />
          <button type="submit" disabled={submitting} className="btn-primary text-xs">
            {submitting ? 'Evaluating…' : 'Submit for AI Review'}
          </button>
        </form>
      )}

      {error && (
        <p role="alert" className="text-xs font-medium text-[var(--cp-danger-ink)]">
          {error}
        </p>
      )}

      {evaluation && (
        <div className="rounded-lg border border-surface-border bg-surface p-4 space-y-2.5 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-ink">Communication Score</span>
            <span className="font-display text-lg font-bold text-[var(--cp-primary)]">{evaluation.score}/100</span>
          </div>
          <p className="leading-relaxed text-ink-muted">{evaluation.feedback}</p>

          {evaluation.speechMetrics && (
            <div className="rounded-md border border-surface-border bg-surface-card p-3 space-y-1.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">Clarity & Conciseness Metrics</p>
              <div className="flex flex-wrap gap-3 text-ink">
                <span>Words: <strong>{evaluation.speechMetrics.wordCount}</strong></span>
                <span>Filler words: <strong>{evaluation.speechMetrics.totalFillers}</strong></span>
                {evaluation.speechMetrics.speakingPaceWpm != null && (
                  <span>Pace: <strong>{evaluation.speechMetrics.speakingPaceWpm} WPM</strong></span>
                )}
              </div>
              {Boolean(evaluation.speechMetrics.repeatedWords?.length) && (
                <p className="text-ink-muted">
                  Repeated words: {evaluation.speechMetrics.repeatedWords?.map((r) => `${r.word} (${r.count}×)`).join(', ')}
                </p>
              )}
              <p className="text-[10px] text-ink-muted">{evaluation.speechMetrics.audioPipelineNote}</p>
            </div>
          )}

          {evaluation.polishedVersion && (
            <div className="rounded-md border border-surface-border bg-surface-card p-3 space-y-1">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--cp-primary)]">Polished Example</p>
              <p className="whitespace-pre-wrap leading-relaxed text-ink">{evaluation.polishedVersion}</p>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
