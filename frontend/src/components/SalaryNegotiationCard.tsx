import { useState, type FormEvent } from 'react';
import api from '@/lib/axios';
import { getApiErrorMessage } from '@/lib/apiError';

interface NegotiationMessage {
  role: 'recruiter' | 'candidate';
  content: string;
  speaker?: string;
}

interface NegotiationTurn {
  speaker?: string;
  reply?: string;
  tacticObserved?: string;
  suggestedNextAngle?: string;
}

interface NegotiationEvaluation {
  score: number;
  summary: string;
  strengths?: string[];
  improvements?: string[];
}

interface SalaryNegotiationCardProps {
  defaultRole?: string;
  defaultCompany?: string;
}

export default function SalaryNegotiationCard({
  defaultRole = 'Software Engineer',
  defaultCompany = '',
}: SalaryNegotiationCardProps) {
  const [role, setRole] = useState(defaultRole);
  const [company, setCompany] = useState(defaultCompany);
  const [offeredComp, setOfferedComp] = useState('12 LPA');
  const [targetComp, setTargetComp] = useState('16 LPA');
  const [started, setStarted] = useState(false);

  const [messages, setMessages] = useState<NegotiationMessage[]>([]);
  const [input, setInput] = useState('');
  const [coachTip, setCoachTip] = useState<{ tactic?: string; nextAngle?: string } | null>(null);
  const [evaluation, setEvaluation] = useState<NegotiationEvaluation | null>(null);
  const [sending, setSending] = useState(false);
  const [evaluating, setEvaluating] = useState(false);
  const [error, setError] = useState('');

  function handleStart(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');
    setEvaluation(null);
    setCoachTip(null);
    const label = company.trim() ? `${company.trim()} HR` : 'Hiring Recruiter';
    setMessages([
      {
        role: 'recruiter',
        speaker: label,
        content: `Congratulations on clearing all rounds for the ${role} role! We are excited to extend an initial offer of ${offeredComp}. How does this look to you?`,
      },
    ]);
    setStarted(true);
  }

  async function handleSendTurn(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');
    const text = input.trim();
    if (!text || sending) return;

    const updatedHistory: NegotiationMessage[] = [...messages, { role: 'candidate', content: text }];
    setMessages(updatedHistory);
    setInput('');
    setSending(true);

    try {
      const res = await api.post('/negotiation/turn', {
        role,
        company,
        offeredComp,
        targetComp,
        history: updatedHistory,
        candidateMessage: text,
      });
      const turn: NegotiationTurn = res.data?.data || {};
      setMessages((prev) => [
        ...prev,
        {
          role: 'recruiter',
          speaker: turn.speaker || 'Hiring Recruiter',
          content: turn.reply || 'Let me review your expectations with our compensation team.',
        },
      ]);
      if (turn.tacticObserved || turn.suggestedNextAngle) {
        setCoachTip({
          tactic: turn.tacticObserved,
          nextAngle: turn.suggestedNextAngle,
        });
      }
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, 'Failed to get recruiter response.'));
    } finally {
      setSending(false);
    }
  }

  async function handleFinishAndScore() {
    setError('');
    setEvaluating(true);
    try {
      const res = await api.post('/negotiation/evaluate', {
        role,
        offeredComp,
        targetComp,
        history: messages,
      });
      setEvaluation(res.data?.data?.evaluation || null);
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, 'Failed to evaluate negotiation.'));
    } finally {
      setEvaluating(false);
    }
  }

  return (
    <section className="card p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-base font-bold text-ink">Salary Negotiation Simulator</h3>
          <p className="text-xs text-ink-muted">
            Practice anchoring, countering recruiter pushback, and justifying your target package.
          </p>
        </div>

        {started && (
          <button
            type="button"
            onClick={() => {
              setStarted(false);
              setMessages([]);
              setEvaluation(null);
              setCoachTip(null);
              setError('');
            }}
            className="btn-secondary !min-h-8 !px-3 text-xs"
          >
            Reset Setup
          </button>
        )}
      </div>

      {!started ? (
        <form onSubmit={handleStart} className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <label>
            <span className="form-label text-xs">Target Role</span>
            <input type="text" value={role} onChange={(e) => setRole(e.target.value)} className="form-input text-sm" required />
          </label>
          <label>
            <span className="form-label text-xs">Company (Optional)</span>
            <input type="text" value={company} onChange={(e) => setCompany(e.target.value)} placeholder="e.g., Razorpay" className="form-input text-sm" />
          </label>
          <label>
            <span className="form-label text-xs">Initial Offer</span>
            <input type="text" value={offeredComp} onChange={(e) => setOfferedComp(e.target.value)} placeholder="e.g., 12 LPA" className="form-input text-sm" required />
          </label>
          <label>
            <span className="form-label text-xs">Your Target Compensation</span>
            <input type="text" value={targetComp} onChange={(e) => setTargetComp(e.target.value)} placeholder="e.g., 16 LPA" className="form-input text-sm" required />
          </label>
          <div className="sm:col-span-2">
            <button type="submit" className="btn-primary text-xs">
              Start Negotiation Call
            </button>
          </div>
        </form>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2 text-xs">
            <span className="badge badge-warning">Initial: {offeredComp}</span>
            <span className="badge badge-success">Target: {targetComp}</span>
          </div>

          <div className="max-h-72 overflow-y-auto space-y-2.5 rounded-lg border border-surface-border bg-surface p-3 text-xs">
            {messages.map((msg, idx) => (
              <div
                key={idx}
                className={`rounded-lg border p-3 ${
                  msg.role === 'recruiter'
                    ? 'border-surface-border bg-surface-card text-ink'
                    : 'border-[color-mix(in_srgb,var(--cp-primary)_35%,transparent)] bg-[var(--cp-primary-soft)] text-ink ml-6'
                }`}
              >
                <p className="text-[11px] font-bold text-ink-muted mb-1">
                  {msg.role === 'recruiter' ? msg.speaker || 'Recruiter' : 'You'}
                </p>
                <p className="leading-relaxed whitespace-pre-wrap">{msg.content}</p>
              </div>
            ))}
          </div>

          {coachTip && (
            <div className="rounded-lg border border-surface-border bg-[var(--cp-accent-soft)] p-3 text-xs space-y-1">
              {coachTip.tactic && (
                <p className="text-[var(--cp-accent-ink)]">
                  <strong>HR Tactic:</strong> {coachTip.tactic}
                </p>
              )}
              {coachTip.nextAngle && (
                <p className="text-ink">
                  <strong>Coach Tip:</strong> {coachTip.nextAngle}
                </p>
              )}
            </div>
          )}

          {!evaluation && (
            <form onSubmit={handleSendTurn} className="space-y-2">
              <textarea
                rows={3}
                aria-label="Your counter-offer message"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Write your counter-offer or value justification…"
                className="form-textarea !min-h-20 text-sm"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button type="submit" disabled={sending || !input.trim()} className="btn-primary text-xs">
                  {sending ? 'Recruiter Replying…' : 'Send Counter-Response'}
                </button>
                <button
                  type="button"
                  onClick={handleFinishAndScore}
                  disabled={evaluating || messages.filter((m) => m.role === 'candidate').length === 0}
                  className="btn-secondary text-xs"
                >
                  {evaluating ? 'Scoring…' : 'End & Score Negotiation'}
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {error && (
        <p role="alert" className="text-xs font-medium text-[var(--cp-danger-ink)]">
          {error}
        </p>
      )}

      {evaluation && (
        <div className="rounded-lg border border-surface-border bg-surface p-4 space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-ink">Negotiation Scorecard</span>
            <span className="font-display text-lg font-bold text-[var(--cp-primary)]">{evaluation.score}/100</span>
          </div>
          <p className="leading-relaxed text-ink-muted">{evaluation.summary}</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div>
              <p className="font-semibold text-[var(--cp-success-ink)] mb-1">What Worked</p>
              <ul className="list-disc list-inside space-y-1 text-ink-muted">
                {(evaluation.strengths || []).map((s, i) => <li key={i}>{s}</li>)}
              </ul>
            </div>
            <div>
              <p className="font-semibold text-[var(--cp-warning-ink)] mb-1">To Improve</p>
              <ul className="list-disc list-inside space-y-1 text-ink-muted">
                {(evaluation.improvements || []).map((imp, i) => <li key={i}>{imp}</li>)}
              </ul>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
