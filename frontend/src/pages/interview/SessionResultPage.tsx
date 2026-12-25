import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import {
  Trophy, TrendingUp, ThumbsUp, Target, Lightbulb,
  BookOpen, ChevronDown, ChevronUp, CheckCircle, XCircle,
  RotateCcw, ArrowLeft, Star
} from 'lucide-react';
import { sessionAPI } from '@/services/api';
import toast from 'react-hot-toast';
import { useAppContext } from '@/context';
import { useCountUp } from '@/hooks';
import ShareReportCard from '@/components/ShareReportCard';
import { getApiErrorMessage } from '@/lib/apiError';
import {
  RadarChart, Radar, PolarGrid, PolarAngleAxis,
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Cell
} from 'recharts';

interface AnswerEvaluation {
  status?: string;
  confidence?: string;
  evidenceSufficiency?: string;
  starEvaluation?: Record<'situation' | 'task' | 'action' | 'result', {
    status: string;
    evidence?: string;
    suggestion?: string;
  }>;
  dimensions?: Array<{ name: string; score: number; assessment: string; evidence?: string; suggestion?: string }>;
  strengths?: string[];
  inaccuracies?: Array<string | { claim: string; correction: string }>;
  missingConcepts?: string[];
  followUpRecommendations?: string[];
  modelAnswerComparison?: {
    alignmentSummary?: string;
    keyPointsCovered?: string[];
    keyPointsMissed?: string[];
  };
  improvedAnswer?: string;
}

interface SessionAnswer {
  _id: string;
  questionText: string;
  questionId?: string | { toString: () => string };
  answerText?: string;
  aiScore?: number | null;
  aiFeedback?: string;
  evaluationStatus?: string;
  evaluation?: AnswerEvaluation;
  skipped?: boolean;
  notes?: string;
  improvedAnswerDraft?: string;
  bookmarked?: boolean;
  retryAttempts?: Array<{ _id?: string; score?: number | null; answerText?: string }>;
}

interface InterviewSessionResult {
  _id: string;
  answers?: SessionAnswer[];
  overallScore?: number | null;
  overallFeedback?: string;
  evaluationStatus?: string;
  interviewId?: {
    jobTitle?: string;
    company?: string;
    questions?: Array<{ _id: string; category?: string }>;
  };
  userId?: { name?: string };
  skillEvaluation?: Array<{ name: string; score: number; assessment: string; evidence?: string; suggestion: string }>;
  strengths?: string[];
  areasForImprovement?: string[];
  recommendedResources?: string[];
}

interface HistoricalComparison {
  sameRole?: boolean;
  previousScore: number;
  previousDate: string;
  scoreDelta: number;
}

interface CompetencyHistory {
  targetRole?: string;
  previousScore: number;
  latestScore: number;
  change: number;
  skillChanges: Array<{ skill: string; previous: number; latest: number; change: number }>;
}

export default function SessionResultPage() {
  const reducedMotion = useReducedMotion();
  const { theme } = useAppContext();
  const darkMode = theme === 'dark';
  const { id } = useParams();
  const [session, setSession] = useState<InterviewSessionResult | null>(null);
  const [historicalComparison, setHistoricalComparison] = useState<HistoricalComparison | null>(null);
  const [competencyHistory, setCompetencyHistory] = useState<CompetencyHistory[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [expandedAnswer, setExpandedAnswer] = useState<number | null>(null);
  const [retryText, setRetryText] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState<string | null>(null);
  const [retryingAll, setRetryingAll] = useState(false);
  const [pollingError, setPollingError] = useState('');
  const animatedScore = useCountUp(session?.overallScore, 700);

  const reload = () => sessionAPI.getById(id).then(({ data }) => setSession(data.session));
  const checkStatus = async (isActive: () => boolean = () => true) => {
    try {
      const { data } = await sessionAPI.getById(id);
      if (isActive()) {
        setSession(data.session);
        setPollingError('');
      }
    } catch (error) {
      if (isActive()) {
        setPollingError(getApiErrorMessage(error, 'Could not refresh evaluation status.'));
      }
    }
  };
  const saveNotes = async (answer: SessionAnswer, data: { notes?: string; improvedAnswerDraft?: string; bookmarked?: boolean }) => {
    setSaving(answer._id);
    try { await sessionAPI.updateAnswerNotes(id, answer._id, data); await reload(); toast.success('Private notes saved'); }
    catch { toast.error('Could not save notes'); }
    finally { setSaving(null); }
  };
  const retry = async (answer: SessionAnswer) => {
    try { await sessionAPI.retryQuestion(id, answer._id, retryText[answer._id]); setRetryText((v) => ({ ...v, [answer._id]: '' })); await reload(); toast.success('Practice attempt saved'); }
    catch (e) { toast.error(getApiErrorMessage(e, 'Retry failed')); }
  };

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError('');
    sessionAPI.getById(id)
      .then(({ data }) => {
        if (active) {
          setSession(data.session);
          setHistoricalComparison(data.historicalComparison || null);
          setCompetencyHistory(Array.isArray(data.competencyHistory) ? data.competencyHistory : []);
        }
      })
      .catch((err) => {
        if (!active) return;
        const fallback = 'Failed to load interview results.';
        const hasResponse = typeof err === 'object' && err !== null && 'response' in err;
        const message = hasResponse ? getApiErrorMessage(err, fallback) : fallback;
        setLoadError(message);
        toast.error(message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [id]);

  useEffect(() => {
    if (session?.evaluationStatus !== 'pending') return undefined;
    let active = true;
    let timer: number;
    const poll = () => {
      timer = window.setTimeout(async () => {
        await checkStatus(() => active);
        if (active) poll();
      }, 3000);
    };
    poll();
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [id, session?.evaluationStatus]);

  const retryAllFailed = async () => {
    setRetryingAll(true);
    try {
      await sessionAPI.retryFailedEvaluations(id);
      await reload();
      toast.success('Failed evaluations queued for retry.');
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Could not retry evaluations.'));
    } finally {
      setRetryingAll(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96" role="status" aria-label="Loading interview results">
        <div className="animate-spin w-10 h-10 border-4 border-brand-500 border-t-transparent rounded-full" />
        <span className="sr-only">Loading interview results...</span>
      </div>
    );
  }

  if (loadError) {
    return <div className="card mx-auto mt-12 max-w-xl p-6 text-center" role="alert">
      <p className="text-white font-semibold">Results could not be loaded</p>
      <p className="mt-2 text-sm text-slate-400">{loadError}</p>
      <Link to="/sessions" className="btn-secondary mt-5 inline-flex">Back to History</Link>
    </div>;
  }
  if (!session) return <p className="text-slate-400 text-center mt-20">Session not found.</p>;

  const answers = session.answers || [];
  const score = session.overallScore;
  const evaluatedAnswers = answers.filter(
    (answer) => answer.evaluationStatus === 'complete' && Number.isFinite(answer.aiScore),
  );
  const failedAnswers = answers.filter(
    (answer) => answer.evaluationStatus === 'failed' && answer.answerText,
  );
  const pendingAnswers = answers.filter(
    (answer) => answer.evaluationStatus === 'pending',
  );
  const isEvaluationPending =
    session.evaluationStatus === 'pending' || pendingAnswers.length > 0;
  const answeredCount = answers.filter((answer) => answer.answerText?.trim()).length;
  const numericScore = score ?? 0;
  const scoreColor = numericScore >= 70 ? '#10b981' : numericScore >= 40 ? '#f59e0b' : '#ef4444';
  const scoreLabel = score == null
    ? isEvaluationPending
      ? 'Evaluation in progress'
      : failedAnswers.length
        ? 'Evaluation unavailable'
        : 'Not assessed'
    : score >= 70 ? 'Strong' : score >= 40 ? 'Developing' : 'Needs improvement';

  if (isEvaluationPending) {
    return (
    <div className="cp-session-result mx-auto flex min-h-[65vh] max-w-4xl items-center justify-center animate-fade-in">
      <section className="card w-full max-w-2xl p-8 text-center sm:p-12" aria-labelledby="report-processing-title">
        <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full border-4 border-brand-500/20 border-t-brand-500 animate-spin" role="status" aria-label="Generating interview report">
          <span className="sr-only">Generating report</span>
        </div>
        <p className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-brand-400">Interview complete</p>
        <h1 id="report-processing-title" className="text-2xl font-display font-bold text-white sm:text-3xl">
          Preparing your interview report
        </h1>
        <p className="mx-auto mt-3 max-w-lg text-sm leading-6 text-slate-400">
          Your answers are saved. We’re scoring them and building your feedback now. This page will show your report automatically when it’s ready.
        </p>
        <div className="mx-auto mt-8 max-w-md rounded-xl border border-surface-border bg-surface/50 p-4 text-left">
          <p className="text-sm font-medium text-white">{session.interviewId?.jobTitle || 'Mock interview'}</p>
          <p className="mt-1 text-sm text-slate-400">
            {evaluatedAnswers.length} of {answeredCount} answered questions scored
          </p>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-surface-border" aria-hidden="true">
            <div className="h-full w-1/3 rounded-full bg-brand-500 animate-pulse" />
          </div>
        </div>
        {pollingError && (
          <div className="mx-auto mt-5 max-w-lg" role="alert">
            <p className="text-sm text-[var(--cp-danger-ink)]">{pollingError}</p>
            <button type="button" className="btn-secondary mt-3" onClick={() => checkStatus()}>
              Check again
            </button>
          </div>
        )}
        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <Link to="/sessions" className="btn-secondary">Back to History</Link>
          <Link to="/dashboard" className="btn-ghost">Dashboard</Link>
        </div>
      </section>
    </div>
    );
  }

  // Radar chart data by category
  const categoryScores: Record<string, { scores: number[]; name: string }> = {};
  answers.forEach((a) => {
    const cat = session.interviewId?.questions?.find(
      (q) => q._id === a.questionId?.toString()
    )?.category || 'other';
    if (!categoryScores[cat]) categoryScores[cat] = { scores: [], name: cat.replace('_', ' ') };
    if (typeof a.aiScore === 'number' && Number.isFinite(a.aiScore)) categoryScores[cat].scores.push(a.aiScore);
  });

  const radarData = Object.values(categoryScores).filter((c) => c.scores.length).map((c) => ({
    subject: c.name,
    score: Math.round((c.scores.reduce((a, b) => a + b, 0) / (c.scores.length * 10)) * 100),
  }));

  const barData = answers.flatMap((a, i) => typeof a.aiScore === 'number' && Number.isFinite(a.aiScore) ? [{
    name: `Q${i + 1}`,
    score: a.aiScore,
  }] : []);

  return (
    <div className="cp-session-result max-w-4xl mx-auto space-y-8 animate-fade-in">
      {/* Back */}
      <Link to="/sessions" className="btn-ghost inline-flex">
        <ArrowLeft className="w-4 h-4" /> Back to History
      </Link>

      {/* Score Hero */}
      <motion.div
        initial={reducedMotion ? false : { opacity: 0, y: 10, scale: 0.99 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: reducedMotion ? 0 : 0.24, ease: [0.22, 1, 0.36, 1] }}
        className="card cp-result-hero p-8 text-center bg-gradient-card"
      >
        <motion.div
          initial={reducedMotion ? false : { opacity: 0, scale: 0.86 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: reducedMotion ? 0 : 0.42, delay: reducedMotion ? 0 : 0.12, ease: [0.22, 1, 0.36, 1] }}
          className="cp-result-score inline-flex items-center justify-center w-24 h-24 rounded-full border-4 mb-4"
          style={{ borderColor: score == null ? '#64748b' : scoreColor, boxShadow: score == null ? 'none' : `0 0 30px ${scoreColor}40` }}
        >
          <span className="text-2xl font-display font-bold" style={{ color: score == null ? '#94a3b8' : scoreColor }}>{score == null ? '—' : `${animatedScore}%`}</span>
        </motion.div>
        <h2 className="text-2xl font-display font-bold text-white mb-1">{scoreLabel}!</h2>
        <p className="text-slate-400 mb-4">{session.interviewId?.jobTitle} • {answers.filter((a) => a.answerText?.trim()).length} of {answers.length} questions answered</p>
        {pollingError && <p role="alert" className="text-sm text-[var(--cp-danger-ink)]">{pollingError}</p>}
        {isEvaluationPending ? (
          <p role="status" className="text-sm text-[var(--cp-text-muted)]">
            Evaluating {pendingAnswers.length} saved answer{pendingAnswers.length === 1 ? '' : 's'}.
            Results update automatically.
          </p>
        ) : failedAnswers.length > 0 ? (
          <div className="mx-auto mb-4 max-w-2xl rounded-xl border border-[var(--cp-warning)]/30 bg-[var(--cp-warning-soft)] p-4">
            <p className="text-sm text-[var(--cp-warning-ink)]">
              {evaluatedAnswers.length
                ? `${failedAnswers.length} answer${failedAnswers.length === 1 ? '' : 's'} could not be evaluated. Your answers are saved.`
                : 'No answers were evaluated. Your answers are saved and can be retried.'}
            </p>
            <button type="button" className="btn-secondary mt-3" onClick={retryAllFailed} disabled={retryingAll}>
              {retryingAll ? 'Queueing retries…' : `Retry all failed (${failedAnswers.length})`}
            </button>
          </div>
        ) : null}

        {evaluatedAnswers.length > 0 && session.overallFeedback && (
          <p className="cp-result-feedback text-slate-300 text-sm bg-surface/60 rounded-xl p-4 max-w-2xl mx-auto leading-relaxed">
            {session.overallFeedback}
          </p>
        )}

        <div className="flex items-center justify-center gap-3 mt-6">
          <Link to="/interviews/new" className="btn-primary">
            <RotateCcw className="w-4 h-4" /> Practice Again
          </Link>
          <Link to="/dashboard" className="btn-secondary">Dashboard</Link>
        </div>
      </motion.div>

      <ShareReportCard sessionId={id} reportData={{
        candidateName: session.userId?.name,
        role: session.interviewId?.jobTitle,
        company: session.interviewId?.company,
        overallScore: session.overallScore,
        overallFeedback: session.overallFeedback,
      }} />

      {(session.skillEvaluation?.length ?? 0) > 0 && <div className="card cp-result-skills p-6"><h3 className="font-semibold text-white mb-4">Skill-wise evaluation <span className="text-xs text-slate-500">0–10 scale</span></h3><div className="space-y-4">{session.skillEvaluation?.map((skill) => <div key={skill.name} className="cp-result-skill-item"><div className="flex justify-between text-sm"><span className="text-white">{skill.name}</span><span className="text-brand-300">{skill.score}/10</span></div><div className="cp-result-skill-track h-2 rounded bg-surface my-1"><div className="cp-result-skill-fill h-2 rounded bg-brand-500" style={{ width: `${skill.score * 10}%` }} /></div><p className="text-xs text-slate-400">{skill.assessment} {skill.evidence ? `Evidence: “${skill.evidence}”` : 'No direct evidence recorded.'}</p><p className="text-xs text-slate-300">Next: {skill.suggestion}</p></div>)}</div></div>}

      {/* Strengths & Improvements */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        <div className="card cp-result-insight-card cp-result-strengths p-6">
          <h3 className="font-semibold text-white mb-4 flex items-center gap-2">
            <ThumbsUp className="w-5 h-5 text-emerald-400" /> Strengths
          </h3>
          {session.strengths?.length ? (
            <ul className="space-y-2">
              {session.strengths.map((s, i) => (
                <li key={i} className="flex items-start gap-2 text-sm text-slate-300">
                  <CheckCircle className="w-4 h-4 text-emerald-400 mt-0.5 flex-shrink-0" />
                  {s}
                </li>
              ))}
            </ul>
          ) : <p className="text-slate-500 text-sm">No specific strengths noted.</p>}
        </div>

        <div className="card cp-result-insight-card cp-result-improvements p-6">
          <h3 className="font-semibold text-white mb-4 flex items-center gap-2">
            <Target className="w-5 h-5 text-amber-400" /> Areas to Improve
          </h3>
          {session.areasForImprovement?.length ? (
            <ul className="space-y-2">
              {session.areasForImprovement.map((a, i) => (
                <li key={i} className="flex items-start gap-2 text-sm text-slate-300">
                  <Lightbulb className="w-4 h-4 text-amber-400 mt-0.5 flex-shrink-0" />
                  {a}
                </li>
              ))}
            </ul>
          ) : <p className="text-slate-500 text-sm">Keep practicing!</p>}
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="card cp-result-chart p-6">
          <h3 className="font-semibold text-white mb-4 flex items-center gap-2">
            <Star className="w-5 h-5 text-brand-400" /> Performance by Category
          </h3>
          {radarData.length ? (
            <ResponsiveContainer width="100%" height={220}>
              <RadarChart data={radarData}>
                <PolarGrid stroke={darkMode ? '#475569' : '#cbd5e1'} />
                <PolarAngleAxis dataKey="subject" tick={{ fill: darkMode ? '#cbd5e1' : '#475569', fontSize: 11 }} />
                <Radar name="Score" dataKey="score" stroke="#6366f1" fill="#6366f1" fillOpacity={0.25} strokeWidth={2} />
              </RadarChart>
            </ResponsiveContainer>
          ) : <p className="py-16 text-center text-sm text-slate-500">Category scores will appear after answers are evaluated.</p>}
        </div>

        <div className="card cp-result-chart p-6">
          <h3 className="font-semibold text-white mb-4 flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-[var(--cp-accent-ink)]" /> Score Per Question
          </h3>
          {barData.length ? (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={barData} barSize={24}>
                <XAxis dataKey="name" tick={{ fill: darkMode ? '#cbd5e1' : '#475569', fontSize: 11 }} />
                <YAxis domain={[0, 10]} tick={{ fill: darkMode ? '#cbd5e1' : '#475569', fontSize: 11 }} />
                <Tooltip
                  contentStyle={{ background: darkMode ? '#141b2c' : '#fff', border: `1px solid ${darkMode ? '#334155' : '#e2e8f0'}`, borderRadius: '12px' }}
                  labelStyle={{ color: darkMode ? '#f8fafc' : '#172033' }}
                  itemStyle={{ color: darkMode ? '#c7d2fe' : '#4338ca' }}
                />
                <Bar dataKey="score" radius={[6, 6, 0, 0]}>
                  {barData.map((entry, i) => (
                    <Cell key={i} fill={entry.score >= 7 ? '#10b981' : entry.score >= 4 ? '#f59e0b' : '#ef4444'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          ) : <p className="py-16 text-center text-sm text-slate-500">Question scores will appear after answers are evaluated.</p>}
        </div>
      </div>

      {/* Historical Comparison */}
      {historicalComparison && (
        <div className="card p-4 flex flex-wrap items-center justify-between gap-3 border border-brand-500/20">
          <div>
            <p className="text-xs uppercase tracking-wide text-slate-400">
              {historicalComparison.sameRole ? 'Comparison vs Previous Same-Role Session' : 'Comparison vs Previous Session'}
            </p>
            <p className="text-sm text-white mt-0.5">
              Previous score: <strong>{historicalComparison.previousScore}%</strong> ({new Date(historicalComparison.previousDate).toLocaleDateString()})
            </p>
          </div>
          <span className={`badge ${historicalComparison.scoreDelta >= 0 ? 'badge-success' : 'badge-warning'}`}>
            {historicalComparison.scoreDelta >= 0 ? `+${historicalComparison.scoreDelta}%` : `${historicalComparison.scoreDelta}%`} change
          </span>
        </div>
      )}

      {competencyHistory.length > 0 && (
        <div className="card p-5">
          <h3 className="font-semibold text-white">Competency Progress Across Interviews</h3>
          <p className="mt-1 text-xs text-slate-400">
            Compared against compatible prior sessions for the same role and interview type.
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {competencyHistory.flatMap((comparison) =>
              comparison.skillChanges.map((change) => (
                <div key={`${comparison.targetRole}-${change.skill}`} className="rounded-xl border border-surface-border p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-white">{change.skill}</span>
                    <span className={`badge ${change.change >= 0 ? 'badge-success' : 'badge-warning'}`}>
                      {change.change >= 0 ? '+' : ''}{change.change}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-400">{change.previous}% → {change.latest}%</p>
                </div>
              )),
            )}
          </div>
        </div>
      )}

      {/* Recommended Resources */}
      {(session.recommendedResources?.length ?? 0) > 0 && (
        <div className="card cp-result-resources p-6">
          <h3 className="font-semibold text-white mb-4 flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-brand-400" /> Recommended Resources
          </h3>
          <ul className="space-y-2">
            {session.recommendedResources?.map((r, i) => (
              <li key={i} className="flex items-center gap-2 text-sm text-slate-300">
                <span className="w-6 h-6 bg-brand-600/20 text-brand-400 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0">{i + 1}</span>
                {r}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Detailed Answers */}
      <div className="card cp-result-review p-6">
        <h3 className="font-semibold text-white mb-5 flex items-center gap-2">
          <Trophy className="w-5 h-5 text-amber-400" /> Question-by-Question Review
        </h3>
        <div className="space-y-3">
          {answers.map((answer, i) => {
            const isExpanded = expandedAnswer === i;
            const score = answer.aiScore;
            const answerScore = score ?? 0;
            const color = answerScore >= 7 ? 'text-emerald-400' : answerScore >= 4 ? 'text-amber-400' : 'text-red-400';

            return (
              <div key={i} className="cp-result-answer border border-surface-border rounded-xl overflow-hidden">
                <button
                  onClick={() => setExpandedAnswer(isExpanded ? null : i)}
                  aria-expanded={isExpanded}
                  aria-controls={`answer-details-${i}`}
                  className="w-full flex items-center justify-between p-4 hover:bg-surface-hover transition-colors text-left"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-7 h-7 bg-brand-600/20 text-brand-400 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0">{i + 1}</span>
                    <p className="text-sm text-white truncate">{answer.questionText}</p>
                    {answer.skipped && <span className="badge-warning badge flex-shrink-0">Skipped</span>}
                  </div>
                  <div className="flex items-center gap-3 flex-shrink-0 ml-3">
                    <span className={`text-sm font-bold ${score == null ? 'text-slate-500' : color}`}>
                      {score == null
                        ? answer.evaluationStatus === 'failed'
                          ? 'Unavailable'
                          : answer.evaluationStatus === 'pending'
                            ? 'Queued'
                            : 'Not assessed'
                        : `${score}/10`}
                    </span>
                    {isExpanded ? <ChevronUp className="w-4 h-4 text-slate-500" /> : <ChevronDown className="w-4 h-4 text-slate-500" />}
                  </div>
                </button>

                {isExpanded && (
                  <motion.div
                    id={`answer-details-${i}`}
                    role="region"
                    aria-label={`Feedback for question ${i + 1}`}
                    initial={reducedMotion ? false : { opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    transition={{ duration: reducedMotion ? 0 : 0.2, ease: [0.22, 1, 0.36, 1] }}
                    className="cp-result-answer-detail border-t border-surface-border p-4 space-y-4 bg-surface"
                  >
                    {answer.answerText && (
                      <div>
                        <p className="text-xs text-slate-500 mb-1 uppercase tracking-wide">Your Answer</p>
                        <p className="text-slate-300 text-sm leading-relaxed">{answer.answerText}</p>
                      </div>
                    )}
                    {answer.aiFeedback && (
                      <div className="p-3 rounded-lg bg-brand-600/10 border border-brand-500/20">
                        <p className="text-xs text-brand-400 mb-1 uppercase tracking-wide">AI Feedback</p>
                        <p className="text-brand-200 text-sm leading-relaxed">{answer.aiFeedback}</p>
                      </div>
                    )}
                    {answer.evaluation && <>
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="uppercase text-slate-500">Result: <span className="text-slate-300 normal-case">{answer.evaluation.status?.replace('_', ' ')}</span></span>
                        {answer.evaluation.confidence && (
                          <span className="badge badge-slate capitalize">Confidence: {answer.evaluation.confidence}</span>
                        )}
                        {answer.evaluation.evidenceSufficiency === 'insufficient' && (
                          <span className="badge badge-warning">Insufficient evidence in answer</span>
                        )}
                      </div>
                      {answer.evaluation.starEvaluation && <section aria-label="STAR feedback" className="rounded-lg border border-accent-500/20 bg-accent-500/5 p-3"><h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-[var(--cp-accent-ink)]">STAR feedback</h4><div className="grid gap-3 sm:grid-cols-2">{([['Situation', answer.evaluation.starEvaluation.situation], ['Task', answer.evaluation.starEvaluation.task], ['Action', answer.evaluation.starEvaluation.action], ['Result', answer.evaluation.starEvaluation.result]] as Array<[string, NonNullable<AnswerEvaluation['starEvaluation']>[keyof NonNullable<AnswerEvaluation['starEvaluation']>]]>).map(([label, item]) => <div key={label}><p className="text-sm font-medium text-white">{label} · {item.status}</p><p className="mt-1 text-xs text-slate-400">{item.evidence ? `Evidence: “${item.evidence}”` : 'No supporting detail found in the answer.'}</p><p className="mt-1 text-xs text-slate-300">{item.suggestion}</p></div>)}</div></section>}
                      {(answer.evaluation.dimensions?.length ?? 0) > 0 && (
                        <section aria-label="Rubric breakdown" className="space-y-3">
                          <div>
                            <p className="text-xs uppercase text-slate-400 font-semibold">Rubric breakdown</p>
                            <p className="mt-1 text-xs text-slate-500">Each dimension is scored from the evidence in your submitted answer.</p>
                          </div>
                          <div className="grid gap-3">
                            {answer.evaluation.dimensions?.map((dimension, dimensionIndex) => (
                              <article key={`${dimension.name}-${dimensionIndex}`} className="rounded-lg border border-surface-border bg-surface-elevated p-3">
                                <div className="flex items-center justify-between gap-3">
                                  <h4 className="text-sm font-medium text-white">{dimension.name}</h4>
                                  <span className="badge badge-slate">{dimension.score}/10</span>
                                </div>
                                <p className="mt-2 text-xs text-slate-300">{dimension.assessment}</p>
                                {dimension.evidence && (
                                  <blockquote className="mt-2 border-l-2 border-brand-500/50 pl-3 text-xs italic text-slate-400">
                                    Evidence: “{dimension.evidence}”
                                  </blockquote>
                                )}
                                {dimension.suggestion && (
                                  <p className="mt-2 text-xs text-brand-300">Next: {dimension.suggestion}</p>
                                )}
                              </article>
                            ))}
                          </div>
                        </section>
                      )}
                      {([
                        ['Strengths', answer.evaluation.strengths],
                        ['Mistakes', answer.evaluation.inaccuracies?.map((x) => typeof x === 'string' ? x : `${x.claim}: ${x.correction}`)],
                        ['Missing concepts', answer.evaluation.missingConcepts],
                        ['Practice next', answer.evaluation.followUpRecommendations],
                      ] as Array<[string, string[] | undefined]>).map(([label, items]) => (items?.length ?? 0) > 0 && <div key={label}><p className="text-xs uppercase text-slate-500 mb-1">{label}</p><ul className="list-disc pl-5 text-sm text-slate-300">{items?.map((x, n) => <li key={n}>{x}</li>)}</ul></div>)}
                      {answer.evaluation.modelAnswerComparison && (
                        <div className="p-3 rounded-lg bg-surface-elevated border border-surface-border space-y-2">
                          <p className="text-xs uppercase text-slate-400 font-semibold">Model-Answer Comparison</p>
                          {answer.evaluation.modelAnswerComparison.alignmentSummary && <p className="text-xs text-slate-300">{answer.evaluation.modelAnswerComparison.alignmentSummary}</p>}
                          <div className="grid sm:grid-cols-2 gap-3 text-xs">
                            {(answer.evaluation.modelAnswerComparison.keyPointsCovered?.length ?? 0) > 0 && (
                              <div><p className="text-emerald-400 font-medium mb-1">Covered</p><ul className="list-disc pl-4 text-slate-300">{answer.evaluation.modelAnswerComparison.keyPointsCovered?.map((pt, idx) => <li key={idx}>{pt}</li>)}</ul></div>
                            )}
                            {(answer.evaluation.modelAnswerComparison.keyPointsMissed?.length ?? 0) > 0 && (
                              <div><p className="text-amber-400 font-medium mb-1">Missed</p><ul className="list-disc pl-4 text-slate-300">{answer.evaluation.modelAnswerComparison.keyPointsMissed?.map((pt, idx) => <li key={idx}>{pt}</li>)}</ul></div>
                            )}
                          </div>
                        </div>
                      )}
                      {answer.evaluation.improvedAnswer && <div className="p-3 rounded-lg bg-emerald-500/5 border border-emerald-500/20"><p className="text-xs text-emerald-300 mb-1 uppercase">Example improved answer</p><p className="text-sm text-slate-200 whitespace-pre-wrap">{answer.evaluation.improvedAnswer}</p><p className="text-xs text-slate-500 mt-2">Adapt this to your own knowledge and experience.</p></div>}
                    </>}
                    {answer.evaluationStatus === 'failed' && <button type="button" className="btn-secondary text-xs" disabled={retryingAll} onClick={async () => { try { await sessionAPI.retryEvaluation(id, answer._id); await reload(); toast.success('Evaluation queued.'); } catch (error) { toast.error(getApiErrorMessage(error, 'Evaluation could not be queued.')); } }}>Retry evaluation</button>}
                    <div className="border-t border-surface-border pt-3 space-y-2"><p className="text-xs text-slate-500 uppercase">Private notes</p><textarea aria-label="Private notes" className="form-textarea min-h-16" defaultValue={answer.notes} placeholder="Only you can see these notes" onBlur={(e) => { if (e.target.value !== answer.notes) saveNotes(answer, { notes: e.target.value }); }} /><textarea aria-label="Improved answer draft" className="form-textarea min-h-20" defaultValue={answer.improvedAnswerDraft} placeholder="Save your own improved answer draft" onBlur={(e) => { if (e.target.value !== answer.improvedAnswerDraft) saveNotes(answer, { improvedAnswerDraft: e.target.value }); }} /><div className="flex gap-2"><button className="btn-ghost text-xs" disabled={saving === answer._id} onClick={() => saveNotes(answer, { bookmarked: !answer.bookmarked })}>{answer.bookmarked ? '★ Bookmarked' : '☆ Bookmark'}</button></div></div>
                    <div className="border-t border-surface-border pt-3 space-y-2"><p className="text-xs text-slate-500 uppercase">Practice this question again</p><textarea aria-label={`Practice answer for question ${i + 1}`} className="form-textarea min-h-20" value={retryText[answer._id] || ''} onChange={(e) => setRetryText((v) => ({ ...v, [answer._id]: e.target.value }))} placeholder="Write a new answer" /><button className="btn-secondary text-xs" disabled={!retryText[answer._id]?.trim()} onClick={() => retry(answer)}>Submit practice attempt</button>{answer.retryAttempts?.map((attempt, n) => <div key={attempt._id || n} className="text-xs text-slate-300 p-2 rounded bg-surface">Attempt {n + 1}: {attempt.score == null ? 'Evaluation unavailable' : `${attempt.score}/10`} {answer.aiScore != null && attempt.score != null && `• ${attempt.score > answer.aiScore ? 'Improved' : attempt.score < answer.aiScore ? 'Lower score' : 'Same score'} vs original` }<p className="mt-1 whitespace-pre-wrap">{attempt.answerText}</p></div>)}</div>
                  </motion.div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
