import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { RefreshCw, ShieldCheck, AlertTriangle, ArrowRight, Sparkles, Clock } from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import toast from 'react-hot-toast';
import { careerIntelligenceAPI } from '@/services/api';
import { ErrorState, PageHeader, SkeletonBlock } from '@/components/ui';
import { getApiErrorMessage } from '@/lib/apiError';

type PillarKey = 'dsa' | 'technical_interview' | 'core_cs' | 'resume' | 'communication' | 'role_alignment';

interface ReadinessPillar {
  key: PillarKey;
  label: string;
  status: string;
  score: number;
  explanation: string;
  freshness: string;
  confidence: string;
  evidenceCount?: number;
  sampleSize?: number;
  weakSubtopics?: string[];
}

interface ReadinessReport {
  overallScore: number | null;
  coverageRatio: number;
  confidence: string;
  missingAssessments: string[];
  explanation: string;
  pillars: ReadinessPillar[];
  recommendedActions: Array<{ title: string; reason: string; path?: string }>;
  weaknesses?: Array<{ topic: string; severity: string; recommendedAction: string }>;
  skillGaps?: Array<{ skill: string; note: string }>;
}

interface ReadinessHistory {
  overallScore: number | null;
  createdAt: string;
}

interface VerifiedSkill {
  skill: string;
  evidenceCount: number;
  freshness: string;
  evidence?: Array<{ evidenceText: string }>;
  proficiencyScore: number;
}

const PILLAR_PATHS: Record<PillarKey, string> = {
  dsa: '/student/coding-practice',
  technical_interview: '/interviews/new',
  core_cs: '/assessments',
  resume: '/resumes',
  communication: '/interviews/new',
  role_alignment: '/job-match',
};

export default function PlacementReadinessPage() {
  const [readiness, setReadiness] = useState<ReadinessReport | null>(null);
  const [history, setHistory] = useState<ReadinessHistory[]>([]);
  const [skills, setSkills] = useState<VerifiedSkill[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [readinessRes, skillsRes] = await Promise.all([
        careerIntelligenceAPI.getReadiness(),
        careerIntelligenceAPI.getSkills(),
      ]);
      setReadiness(readinessRes.data.readiness);
      setHistory(readinessRes.data.history || []);
      setSkills(skillsRes.data.skills || []);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not load placement readiness.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      const [readinessRes, skillsRes] = await Promise.all([
        careerIntelligenceAPI.refreshReadiness(),
        careerIntelligenceAPI.getSkills(),
      ]);
      setReadiness(readinessRes.data.readiness);
      setHistory(readinessRes.data.history || []);
      setSkills(skillsRes.data.skills || []);
      toast.success('Readiness recalculated from latest evidence.');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to refresh readiness.'));
    } finally {
      setRefreshing(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeader eyebrow="Career Intelligence" title="Placement Readiness Center" description="Evidence-based readiness across all six placement pillars." />
        <div className="grid sm:grid-cols-3 gap-4">
          <SkeletonBlock className="h-32" />
          <SkeletonBlock className="h-32" />
          <SkeletonBlock className="h-32" />
        </div>
        <SkeletonBlock className="h-64" />
      </div>
    );
  }

  if (error) {
    return <ErrorState title="Readiness unavailable" message={error} onRetry={() => { void loadData(); }} />;
  }

  const trendData = history
    .filter((h) => h.overallScore !== null)
    .map((h) => ({
      date: new Date(h.createdAt).toLocaleDateString(),
      score: h.overallScore,
    }));

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <PageHeader
          eyebrow="Career Intelligence"
          title="Placement Readiness Center"
          description="Every score is derived from persisted candidate evidence. Missing pillars are flagged rather than counted as zero."
        />
        <button type="button" onClick={handleRefresh} disabled={refreshing} className="btn-secondary shrink-0">
          <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
          {refreshing ? 'Recalculating...' : 'Refresh Evidence'}
        </button>
      </div>

      {/* Summary Banner */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="card p-5 space-y-1">
          <p className="text-xs uppercase tracking-wide text-slate-400">Overall Readiness</p>
          <p className="text-3xl font-display font-bold text-white">
            {readiness?.overallScore != null ? `${readiness.overallScore}%` : 'Baseline Needed'}
          </p>
          <p className="text-xs text-slate-400">
            Coverage: {Math.round((readiness?.coverageRatio || 0) * 100)}% of 6 pillars
          </p>
        </div>
        <div className="card p-5 space-y-1">
          <p className="text-xs uppercase tracking-wide text-slate-400">Evidence Confidence</p>
          <p className="text-2xl font-display font-bold capitalize text-brand-400 flex items-center gap-2">
            <ShieldCheck className="w-5 h-5" />
            {readiness?.confidence || 'none'}
          </p>
          <p className="text-xs text-slate-400">
            {readiness?.missingAssessments?.length
              ? `${readiness.missingAssessments.length} pillar(s) need baseline data`
              : 'All 6 pillars have persisted evidence'}
          </p>
        </div>
        <div className="card p-5 space-y-1">
          <p className="text-xs uppercase tracking-wide text-slate-400">Calculation Basis</p>
          <p className="text-xs text-slate-300 leading-relaxed">{readiness?.explanation}</p>
        </div>
      </div>

      {/* 6 Pillars */}
      <section aria-label="Six placement readiness pillars">
        <h2 className="text-base font-display font-semibold text-white mb-3">Competency Pillars</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {(readiness?.pillars || []).map((pillar) => (
            <div key={pillar.key} className="card p-5 flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-semibold text-white text-sm">{pillar.label}</h3>
                  <span className={`badge ${pillar.status === 'assessed' ? 'badge-success' : pillar.status === 'limited' ? 'badge-warning' : 'badge-slate'}`}>
                    {pillar.status === 'missing' ? 'Not assessed' : `${pillar.score}%`}
                  </span>
                </div>
                <p className="text-xs text-slate-400 mt-2 leading-relaxed">{pillar.explanation}</p>
                <p className="text-xs text-slate-500 mt-2">
                  Evidence: {pillar.evidenceCount ?? 0} sample(s) · confidence: {pillar.confidence}
                </p>
                {(pillar.weakSubtopics?.length || 0) > 0 && (
                  <p className="text-xs text-amber-300 mt-1">
                    Weak subtopics: {pillar.weakSubtopics?.slice(0, 3).join(', ')}
                  </p>
                )}
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-surface-border text-xs text-slate-400">
                <span className="flex items-center gap-1 capitalize">
                  <Clock className="w-3.5 h-3.5" />
                  {pillar.freshness === 'none' ? 'No data' : `${pillar.freshness} • ${pillar.confidence}`}
                </span>
                <Link to={PILLAR_PATHS[pillar.key] || '/dashboard'} className="text-brand-400 hover:underline inline-flex items-center gap-1">
                  Practice <ArrowRight className="w-3 h-3" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Trend + Next Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="card p-5">
          <h2 className="font-semibold text-white mb-4">Historical Readiness Trend</h2>
          {trendData.length >= 2 ? (
            <ResponsiveContainer width="100%" height={220}>
              <AreaChart data={trendData}>
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Area type="monotone" dataKey="score" stroke="#D99A32" fill="#D99A32" fillOpacity={0.2} strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <p className="text-sm text-slate-400 py-14 text-center">
              Refresh readiness after completing new interviews, resume checks, or practice to build your trend chart.
            </p>
          )}
        </div>

        <div className="card p-5 space-y-3">
          <h2 className="font-semibold text-white flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-brand-400" /> Recommended Next Actions
          </h2>
          {readiness?.recommendedActions?.length ? (
            <ul className="space-y-2.5">
              {readiness.recommendedActions.map((act, idx) => (
                <li key={idx} className="p-3 rounded-xl bg-surface-elevated border border-surface-border flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-white">{act.title}</p>
                    <p className="text-xs text-slate-400 mt-0.5">{act.reason}</p>
                  </div>
                  <Link to={act.path || '/dashboard'} className="btn-secondary text-xs shrink-0">Go</Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-slate-400">No urgent gaps detected. Keep practicing regularly.</p>
          )}
        </div>
      </div>

      {/* Weaknesses & Skill Provenance */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="card p-5 space-y-3">
          <h2 className="font-semibold text-white flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-400" /> Recurring Weaknesses & Keyword Gaps
          </h2>
          {readiness?.weaknesses?.length || readiness?.skillGaps?.length ? (
            <div className="space-y-2">
              {(readiness?.weaknesses || []).map((w, idx) => (
                <div key={`w-${idx}`} className="p-3 rounded-lg bg-surface border border-surface-border text-xs">
                  <p className="font-medium text-white">{w.topic} <span className="text-amber-400">({w.severity})</span></p>
                  <p className="text-slate-400 mt-1">{w.recommendedAction}</p>
                </div>
              ))}
              {(readiness?.skillGaps || []).map((g, idx) => (
                <div key={`g-${idx}`} className="p-3 rounded-lg bg-surface border border-surface-border text-xs">
                  <p className="font-medium text-white">Missing JD keyword: {g.skill}</p>
                  <p className="text-slate-400 mt-1">{g.note}</p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-400">No recurring weaknesses or keyword gaps flagged yet.</p>
          )}
        </div>

        <div className="card p-5 space-y-3">
          <h2 className="font-semibold text-white">Verified Skill Evidence ({skills.length})</h2>
          {skills.length ? (
            <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
              {skills.slice(0, 15).map((s) => (
                <div key={s.skill} className="p-3 rounded-lg bg-surface border border-surface-border flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-white truncate">{s.skill}</p>
                    <p className="text-xs text-slate-400">
                      {s.evidenceCount} source(s) • {s.freshness} • {s.evidence?.[0]?.evidenceText}
                    </p>
                  </div>
                  <span className="badge badge-brand shrink-0">{s.proficiencyScore}%</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-400">Complete an activity to record skill evidence.</p>
          )}
        </div>
      </div>
    </div>
  );
}
