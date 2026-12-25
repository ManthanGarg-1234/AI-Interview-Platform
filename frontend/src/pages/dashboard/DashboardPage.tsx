import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Trophy, ClipboardList, TrendingUp, Star, Plus, ChevronRight,
  Clock, Building2, Code2, CheckCircle2, CalendarPlus, ArrowRight, Globe,
  Network, Github, BookOpen, Boxes,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { userAPI, sessionAPI } from '@/services/api';
import { useAuthStore } from '@/store/authStore';
import { useCountUp } from '@/hooks';
import { ErrorState, MetricCard, PageHeader, SkeletonBlock } from '@/components/ui';
import GamificationCard from '@/components/GamificationCard';
import ReviewQueueCard from '@/components/ReviewQueueCard';
import CommunicationRoundCard from '@/components/CommunicationRoundCard';
import SalaryNegotiationCard from '@/components/SalaryNegotiationCard';
import FlashcardsCard from '@/components/FlashcardsCard';
import { RadialBarChart, RadialBar, ResponsiveContainer } from 'recharts';
import type { FormEvent } from 'react';
import { getApiErrorMessage } from '@/lib/apiError';

interface DashboardStats {
  totalSessions?: number;
  completedSessions?: number;
  scoredSessions?: number;
  averageScore?: number;
  bestScore?: number;
  nextAction?: { reason?: string; title?: string; description?: string; path?: string; label?: string };
  recentSessions?: Array<{ _id: string; createdAt: string; overallScore?: number | null; interviewId?: { jobTitle?: string } }>;
  practice?: { attempted?: number; submissions?: number; solved?: number; needsRevision?: number; bookmarked?: number; objectiveQuestionAccuracy?: number | null };
  applicationActivity?: { total?: number; recent?: Array<{ _id: string; jobTitle: string; companyName: string; status: string }> };
}

interface CareerProfile {
  _id?: string;
  profile?: { headline?: string; readiness?: { score?: number | null } };
  languagePreferences?: { interviewLanguage?: string; explanationLanguage?: string };
}

interface PreparationTask {
  _id: string;
  title: string;
  minutes: number;
  reason?: string;
  status: 'planned' | 'completed' | string;
  resourcePath?: string;
  dueDate?: string;
}

interface PreparationPlan {
  _id: string;
  weeklyStudyHours?: number;
  tasks?: PreparationTask[];
}

interface PreparationPlanPatch {
  newTask?: { title: string; minutes: number };
  weeklyStudyHours?: number;
  taskId?: string;
  status?: string;
  dueDate?: string;
}

interface InsightResource {
  id: string;
  title: string;
  resourceType: string;
  category?: string;
  sheet?: string;
  destinations: Array<{ url: string; platform: string }>;
}

interface InterviewInsights {
  weaknesses?: Array<{
    topic: string;
    category: string;
    severity: string;
    trend: string;
    supportingObservations: number;
    firstObserved: string;
    recommendedAction: string;
  }>;
  recommendations?: Array<{ weakness: string; resources?: InsightResource[] }>;
  comparisons?: Array<{
    targetRole: string;
    interviewType: string[];
    previousScore: number;
    latestScore: number;
    change: number;
    comparableCount: number;
  }>;
}

type LanguagePreferenceKey = 'interviewLanguage' | 'explanationLanguage';

function AnimatedCounter({ value, suffix = '' }: { value?: number; suffix?: string }) {
  const displayValue = useCountUp(value, 500);
  return <>{displayValue}{suffix}</>;
}

export default function DashboardPage() {
  const { user } = useAuthStore();

  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loadingStats, setLoadingStats] = useState(true);
  const [statsError, setStatsError] = useState('');

  const [careerProfile, setCareerProfile] = useState<CareerProfile | null>(null);
  const [profileError, setProfileError] = useState('');

  const [plan, setPlan] = useState<PreparationPlan | null>(null);
  const [planLoading, setPlanLoading] = useState(true);
  const [planError, setPlanError] = useState('');
  const [planBusy, setPlanBusy] = useState(false);
  const [showTaskForm, setShowTaskForm] = useState(false);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskMinutes, setNewTaskMinutes] = useState('30');

  const [interviewInsights, setInterviewInsights] = useState<InterviewInsights | null>(null);
  const [insightsError, setInsightsError] = useState('');

  const [languagePrefs, setLanguagePrefs] = useState({
    interviewLanguage: 'English',
    explanationLanguage: 'English',
  });
  const [savingLang, setSavingLang] = useState(false);

  const loadDashboardStats = useCallback(async () => {
    setLoadingStats(true);
    setStatsError('');
    try {
      const { data } = await userAPI.getDashboard();
      setStats(data.data);
    } catch (err) {
      setStatsError(getApiErrorMessage(err, 'Could not load your interview summary.'));
    } finally {
      setLoadingStats(false);
    }
  }, []);

  const loadProfile = useCallback(async () => {
    setProfileError('');
    try {
      const { data } = await userAPI.getProfile();
      setCareerProfile(data.user);
      setLanguagePrefs({
        interviewLanguage: data.user?.languagePreferences?.interviewLanguage || 'English',
        explanationLanguage: data.user?.languagePreferences?.explanationLanguage || 'English',
      });
    } catch (err) {
      setProfileError(getApiErrorMessage(err, 'Could not load profile preferences.'));
    }
  }, []);

  const loadPlan = useCallback(async () => {
    setPlanLoading(true);
    setPlanError('');
    try {
      const { data } = await userAPI.getPreparationPlan();
      setPlan(data.plan);
    } catch (err) {
      setPlanError(getApiErrorMessage(err, 'Could not load your preparation plan.'));
    } finally {
      setPlanLoading(false);
    }
  }, []);

  const loadInsights = useCallback(async () => {
    setInsightsError('');
    try {
      const { data } = await sessionAPI.getInsights({});
      setInterviewInsights(data.data);
    } catch (err) {
      setInsightsError(getApiErrorMessage(err, 'Could not load recurring interview insights.'));
    }
  }, []);

  useEffect(() => {
    loadDashboardStats();
    loadProfile();
    loadPlan();
    loadInsights();
  }, [loadDashboardStats, loadProfile, loadPlan, loadInsights]);

  const updatePlan = async (patch: PreparationPlanPatch) => {
    if (!plan) return false;
    setPlanBusy(true);
    try {
      const { data } = await userAPI.updatePreparationPlan(plan._id, patch);
      setPlan(data.plan);
      return true;
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Could not update your preparation plan.'));
      return false;
    } finally {
      setPlanBusy(false);
    }
  };

  const handleAddTask = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const title = newTaskTitle.trim();
    if (!title) return;
    const ok = await updatePlan({ newTask: { title, minutes: Number(newTaskMinutes) || 30 } });
    if (ok) {
      setNewTaskTitle('');
      setNewTaskMinutes('30');
      setShowTaskForm(false);
      toast.success('Preparation task added.');
    }
  };

  const handleLanguageChange = async (key: LanguagePreferenceKey, value: string) => {
    const previous = languagePrefs;
    const next = { ...languagePrefs, [key]: value };
    setLanguagePrefs(next);
    setSavingLang(true);
    try {
      await userAPI.updateLanguagePreferences({ [key]: value });
      toast.success('AI language preference updated.');
    } catch (err) {
      setLanguagePrefs(previous);
      toast.error(getApiErrorMessage(err, 'Could not save language preference.'));
    } finally {
      setSavingLang(false);
    }
  };

  const scoreData = [
    {
      name: 'Score',
      value: Number(stats?.averageScore) || 0,
      fill: 'var(--cp-primary)',
    },
  ];

  return (
    <motion.div
      className="cp-dashboard-page cp-page-container space-y-7"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.2 }}
    >
      {/* 1. Primary Action & Studio Greeting */}
      <PageHeader
        eyebrow="Studio Overview"
        title={`Good day, ${user?.name?.split(' ')[0] || 'Candidate'}`}
        description="Start a role-tailored interview, follow your weekly study plan, and inspect evidence from past sessions."
        action={
          <>
            <Link to="/resumes" className="btn-secondary">
              Upload Resume
            </Link>
            <Link to="/interviews/new" className="btn-primary">
              <Plus className="h-4 w-4" aria-hidden="true" />
              New Interview
            </Link>
          </>
        }
      />

      {/* Primary Start / Continue Banner */}
      <section className="card p-5 sm:p-6 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="space-y-1">
          <p className="text-xs font-bold uppercase tracking-wider text-[var(--cp-primary)]">
            {stats?.nextAction?.reason || 'Your next best career-preparation step'}
          </p>
          <h2 className="font-display text-lg font-bold text-ink">
            {stats?.nextAction?.title || 'Configure your first role-specific mock interview'}
          </h2>
          <p className="text-sm text-ink-muted">
            {stats?.nextAction?.description || 'Link a parsed resume and paste a job description to generate grounded technical and behavioral questions.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5 shrink-0">
          <Link to="/interviews" className="btn-secondary text-sm">
            My Interviews
          </Link>
          <Link to={stats?.nextAction?.path || '/interviews/new'} className="btn-primary text-sm">
            {stats?.nextAction?.label || 'Start Interview'} <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </section>

      {/* 2. Next Recommended Preparation Action (Weekly Plan & Spaced Repetition) */}
      <section className="space-y-4" aria-label="Recommended preparation actions">
        {planError ? (
          <ErrorState
            title="Preparation plan could not be loaded"
            message={planError}
            onRetry={loadPlan}
            retryLabel="Retry plan"
          />
        ) : (
          <div className="card p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-base font-bold text-ink">This week’s preparation plan</h2>
                <p className="text-xs text-ink-muted">
                  Prioritized from your revision items and latest interview evidence.
                </p>
              </div>
              <div className="flex items-center gap-3">
                <label className="flex items-center gap-2 text-xs font-medium text-ink-muted">
                  Study goal
                  <select
                    aria-label="Weekly study hours"
                    className="form-input !min-h-9 !w-auto !py-1 text-xs"
                    disabled={planBusy || planLoading}
                    value={plan?.weeklyStudyHours || 5}
                    onChange={(e) => updatePlan({ weeklyStudyHours: Number(e.target.value) })}
                  >
                    {[1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20].map((n) => (
                      <option key={n} value={n}>{n} hrs/wk</option>
                    ))}
                  </select>
                </label>
                <button
                  type="button"
                  onClick={() => setShowTaskForm((v) => !v)}
                  className="btn-secondary !min-h-9 !px-3 text-xs"
                >
                  <CalendarPlus size={14} aria-hidden="true" /> Add task
                </button>
              </div>
            </div>

            {showTaskForm && (
              <form onSubmit={handleAddTask} className="rounded-lg border border-surface-border bg-surface p-4 flex flex-col sm:flex-row gap-3 items-end">
                <label className="flex-1 w-full">
                  <span className="form-label text-xs">Task title</span>
                  <input
                    type="text"
                    required
                    maxLength={180}
                    placeholder="e.g., Practice two graph traversal problems"
                    value={newTaskTitle}
                    onChange={(e) => setNewTaskTitle(e.target.value)}
                    className="form-input !min-h-9 text-sm"
                  />
                </label>
                <label className="w-full sm:w-32">
                  <span className="form-label text-xs">Minutes</span>
                  <input
                    type="number"
                    min={5}
                    max={240}
                    value={newTaskMinutes}
                    onChange={(e) => setNewTaskMinutes(e.target.value)}
                    className="form-input !min-h-9 text-sm"
                  />
                </label>
                <div className="flex gap-2">
                  <button type="submit" disabled={planBusy || !newTaskTitle.trim()} className="btn-primary !min-h-9 text-xs">
                    Save task
                  </button>
                  <button type="button" onClick={() => setShowTaskForm(false)} className="btn-ghost !min-h-9 text-xs">
                    Cancel
                  </button>
                </div>
              </form>
            )}

            {planLoading ? (
              <div className="space-y-2.5">
                <SkeletonBlock className="h-14 w-full" />
                <SkeletonBlock className="h-14 w-full" />
              </div>
            ) : plan?.tasks?.length ? (
              <div className="space-y-2.5">
                {plan.tasks.map((task) => (
                  <div
                    key={task._id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-surface-border bg-surface p-4"
                  >
                    <div className="min-w-0">
                      <p className={`text-sm font-semibold ${task.status === 'completed' ? 'text-[var(--cp-success-ink)] line-through' : 'text-ink'}`}>
                        {task.title}
                      </p>
                      <p className="mt-1 text-xs text-ink-muted">
                        {task.minutes} min · {task.reason}
                      </p>
                      {task.resourcePath && (
                        <Link className="mt-1 inline-block text-xs font-semibold text-[var(--cp-primary)] hover:underline" to={task.resourcePath}>
                          Open related preparation →
                        </Link>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      {task.status === 'planned' && (
                        <button
                          type="button"
                          disabled={planBusy}
                          className="btn-secondary !min-h-8 !px-3 !py-1 text-xs"
                          onClick={() => updatePlan({ taskId: task._id, status: 'completed' })}
                        >
                          <CheckCircle2 size={13} aria-hidden="true" /> Complete
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={planBusy}
                        aria-label={`Reschedule ${task.title} to tomorrow`}
                        className="btn-ghost !min-h-8 !px-2.5 !py-1 text-xs"
                        onClick={() => {
                          const date = new Date(task.dueDate || Date.now());
                          date.setDate(date.getDate() + 1);
                          updatePlan({ taskId: task._id, dueDate: date.toISOString() });
                        }}
                      >
                        +1 day
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-ink-muted">
                No recurring weaknesses recorded yet. Complete practice items or an interview to generate evidence-based tasks.
              </p>
            )}
          </div>
        )}

        <ReviewQueueCard />
      </section>

      {/* 3. Interview Progress & Metrics */}
      {statsError ? (
        <ErrorState
          title="Interview summary could not be loaded"
          message={statsError}
          onRetry={loadDashboardStats}
          retryLabel="Retry summary"
        />
      ) : (
        <section className="space-y-4" aria-label="Interview progress">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard
              icon={ClipboardList}
              label="Total Interviews"
              tone="brand"
              value={loadingStats ? <SkeletonBlock className="mt-1 h-8 w-16" /> : <AnimatedCounter value={stats?.totalSessions ?? 0} />}
              detail="All started sessions"
            />
            <MetricCard
              icon={Trophy}
              label="Completed"
              tone="green"
              value={loadingStats ? <SkeletonBlock className="mt-1 h-8 w-16" /> : <AnimatedCounter value={stats?.completedSessions ?? 0} />}
              detail="Evaluated sessions"
            />
            <MetricCard
              icon={TrendingUp}
              label="Average Score"
              tone="brand"
              value={loadingStats ? <SkeletonBlock className="mt-1 h-8 w-20" /> : stats?.scoredSessions ? <AnimatedCounter value={stats.averageScore} suffix="%" /> : '—'}
              detail={`${stats?.scoredSessions || 0} scored sessions`}
            />
            <MetricCard
              icon={Star}
              label="Best Score"
              tone="amber"
              value={loadingStats ? <SkeletonBlock className="mt-1 h-8 w-20" /> : stats?.scoredSessions ? <AnimatedCounter value={stats.bestScore} suffix="%" /> : '—'}
              detail="Highest session score"
            />
          </div>

          {/* 4. Recent Performance & Evidence */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="card flex flex-col items-center justify-center p-6">
              <h3 className="text-sm font-semibold text-ink-muted mb-2">Average Performance</h3>
              <ResponsiveContainer width="100%" height={160}>
                <RadialBarChart innerRadius="62%" outerRadius="92%" data={scoreData} startAngle={90} endAngle={-270}>
                  <RadialBar
                    background={{ fill: 'rgb(var(--cp-surface-elevated))' }}
                    dataKey="value"
                    cornerRadius={8}
                  />
                </RadialBarChart>
              </ResponsiveContainer>
              <p className="font-display text-3xl font-bold text-[var(--cp-primary)] -mt-3">
                {loadingStats ? '…' : stats?.scoredSessions ? `${stats.averageScore}%` : '—'}
              </p>
              <p className="text-xs text-ink-muted mt-1">Across scored interviews</p>
            </div>

            <div className="card p-6 lg:col-span-2">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-display text-base font-bold text-ink">Recent Sessions</h3>
                <Link to="/sessions" className="btn-ghost !min-h-8 !px-2.5 text-xs">
                  View all <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>

              {loadingStats ? (
                <div className="space-y-3" aria-label="Loading recent interviews">
                  {[0, 1, 2].map((index) => <SkeletonBlock key={index} className="h-16 w-full" />)}
                </div>
              ) : !stats?.recentSessions?.length ? (
                <div className="py-8 text-center">
                  <ClipboardList className="mx-auto mb-2.5 h-9 w-9 text-ink-subtle" aria-hidden="true" />
                  <p className="font-semibold text-ink">No completed interviews yet</p>
                  <p className="mt-1 text-sm text-ink-muted">Start a mock interview to track your progress here.</p>
                  <Link to="/interviews/new" className="btn-primary mt-4 inline-flex text-sm">
                    Start practicing
                  </Link>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {stats.recentSessions.map((session) => (
                    <Link
                      key={session._id}
                      to={`/sessions/${session._id}/results`}
                      className="flex items-center justify-between rounded-lg border border-surface-border bg-surface p-3.5 transition-colors hover:bg-surface-hover"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[var(--cp-primary-soft)] text-[var(--cp-primary-soft-ink)]">
                          <Building2 className="h-4 w-4" aria-hidden="true" />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-ink">
                            {session.interviewId?.jobTitle || 'Mock Interview'}
                          </p>
                          <p className="mt-0.5 flex items-center gap-1 text-xs text-ink-muted">
                            <Clock className="h-3 w-3" aria-hidden="true" />
                            {new Date(session.createdAt).toLocaleDateString()}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2.5 shrink-0">
                        <span className={`badge ${session.overallScore == null ? 'badge-slate' : session.overallScore >= 70 ? 'badge-success' : session.overallScore >= 40 ? 'badge-warning' : 'badge-danger'}`}>
                          {session.overallScore == null ? 'Not scored' : `${session.overallScore}%`}
                        </span>
                        <ChevronRight className="h-4 w-4 text-ink-muted" aria-hidden="true" />
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Coding Practice Snapshot */}
          <section className="card space-y-4 p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-base font-bold text-ink">Coding practice snapshot</h3>
                <p className="text-xs text-ink-muted">
                  Based on saved progress; accuracy reflects your latest objective submissions.
                </p>
              </div>
              <Link to="/student/coding-practice" className="btn-secondary !min-h-8 !px-3 text-xs">
                Open coding practice <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
              {[
                ['Attempted', stats?.practice?.attempted ?? 0],
                ['Submissions', stats?.practice?.submissions ?? 0],
                ['Solved', stats?.practice?.solved ?? 0],
                ['Needs revision', stats?.practice?.needsRevision ?? 0],
                ['Bookmarked', stats?.practice?.bookmarked ?? 0],
                ['Accuracy', stats?.practice?.objectiveQuestionAccuracy == null ? '—' : `${stats.practice.objectiveQuestionAccuracy}%`],
              ].map(([label, value]) => (
                <div key={label} className="rounded-lg border border-surface-border bg-surface p-3.5">
                  <p className="font-display text-xl font-bold text-ink">
                    {loadingStats ? <SkeletonBlock className="h-6 w-12" /> : value}
                  </p>
                  <p className="text-xs text-ink-muted">{label}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="card space-y-4 p-5 sm:p-6" aria-labelledby="application-activity-heading">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 id="application-activity-heading" className="font-display text-base font-bold text-ink">Job application activity</h3>
                <p className="text-xs text-ink-muted">
                  {stats?.applicationActivity?.total ?? 0} opportunities tracked from your saved records.
                </p>
              </div>
              <Link to="/applications" className="btn-secondary !min-h-8 !px-3 text-xs">
                Open tracker <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
            {loadingStats ? (
              <SkeletonBlock className="h-16 w-full" />
            ) : stats?.applicationActivity?.recent?.length ? (
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {stats.applicationActivity.recent.map((application) => (
                  <Link key={application._id} to="/applications" className="rounded-lg border border-surface-border bg-surface p-3.5 transition-colors hover:bg-surface-hover">
                    <p className="truncate text-sm font-semibold text-ink">{application.jobTitle}</p>
                    <p className="mt-1 truncate text-xs text-ink-muted">{application.companyName}</p>
                    <p className="mt-2 text-xs font-medium capitalize text-[var(--cp-primary)]">{application.status}</p>
                  </Link>
                ))}
              </div>
            ) : (
              <p className="rounded-lg border border-dashed border-surface-border p-4 text-sm text-ink-muted">
                No applications tracked yet. Add one to connect job progress with your preparation.
              </p>
            )}
          </section>
        </section>
      )}

      {/* Evidence & Trends */}
      {insightsError ? (
        <ErrorState
          title="Interview insights unavailable"
          message={insightsError}
          onRetry={loadInsights}
          retryLabel="Retry insights"
        />
      ) : (
        <section className="card p-5 sm:p-6 space-y-4">
          <div>
            <h3 className="font-display text-base font-bold text-ink">Interview evidence &amp; recurring topics</h3>
            <p className="text-xs text-ink-muted">
              Recurring patterns require evidence from at least two completed interviews. Comparisons pair compatible role and interview types.
            </p>
          </div>
          {interviewInsights?.weaknesses?.length ? (
            <div className="grid gap-3 md:grid-cols-2">
              {interviewInsights.weaknesses.slice(0, 4).map((item) => (
                <article key={`${item.topic}-${item.category}`} className="rounded-lg border border-surface-border bg-surface p-4 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-semibold text-sm text-ink">{item.topic}</p>
                    <span className="badge badge-warning">{item.severity} · {item.trend}</span>
                  </div>
                  <p className="text-xs text-ink-muted">
                    {item.supportingObservations} observations · {item.category} rubric · since {new Date(item.firstObserved).toLocaleDateString()}
                  </p>
                  <p className="text-xs leading-relaxed text-ink">{item.recommendedAction}</p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {interviewInsights.recommendations
                      ?.find((r) => r.weakness === item.topic)
                      ?.resources?.map((resource) =>
                        resource.resourceType === 'external-practice-link'
                          ? resource.destinations.map((destination) => (
                              <a
                                key={`${resource.id}-${destination.url}`}
                                href={destination.url}
                                target="_blank"
                                rel="noreferrer"
                                className="btn-secondary !min-h-8 !px-2.5 !py-1 text-xs"
                              >
                                {resource.title} · {destination.platform}
                              </a>
                            ))
                          : (
                            <Link
                              key={resource.id}
                              to={`/student/coding-practice?category=${resource.category ?? ''}&sheet=${encodeURIComponent(resource.sheet ?? '')}`}
                              className="btn-secondary !min-h-8 !px-2.5 !py-1 text-xs"
                            >
                              {resource.title}
                            </Link>
                          )
                      )}
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <p className="text-sm text-ink-muted">
              Complete evaluated interviews to surface recurring topics and comparable score trends.
            </p>
          )}
          {(interviewInsights?.comparisons?.length ?? 0) > 0 && (
            <div className="border-t border-surface-border pt-3 space-y-1">
              <h4 className="text-xs font-bold uppercase tracking-wider text-ink-muted">Comparable session changes</h4>
              {interviewInsights?.comparisons?.slice(0, 3).map((comparison) => (
                <p key={`${comparison.targetRole}-${comparison.interviewType.join(',')}`} className="text-sm text-ink">
                  {comparison.targetRole} · {comparison.interviewType.join(', ')}: {comparison.previousScore}% → {comparison.latestScore}%{' '}
                  ({comparison.change > 0 ? '+' : ''}{comparison.change} pts across {comparison.comparableCount} sessions)
                </p>
              ))}
            </div>
          )}
        </section>
      )}

      {/* 5. Profile Callout & AI Language Preferences */}
      {profileError ? (
        <ErrorState
          title="Profile preferences could not be loaded"
          message={profileError}
          onRetry={loadProfile}
          retryLabel="Retry profile"
        />
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          <Link to="/profile" className="card-hover flex items-center justify-between gap-4 p-5 sm:p-6">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[var(--cp-primary)]">Career Profile</p>
              <p className="mt-1 font-display text-base font-bold text-ink">
                {careerProfile?.profile?.headline || 'Complete your professional profile'}
              </p>
              <p className="mt-1 text-xs text-ink-muted">
                {careerProfile?.profile?.readiness?.score != null
                  ? `Readiness score: ${careerProfile.profile.readiness.score}/100`
                  : 'Add projects, skills, and target roles to compute readiness.'}
              </p>
            </div>
            <ChevronRight className="h-5 w-5 shrink-0 text-ink-muted" aria-hidden="true" />
          </Link>

          <section className="card p-5 sm:p-6 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-base font-bold text-ink">AI Interview &amp; Feedback Languages</h3>
                <p className="text-xs text-ink-muted">Applied to AI-generated interview questions and feedback.</p>
              </div>
              <span className="badge badge-slate" title="Interface text is currently available in English only">
                <Globe size={12} aria-hidden="true" /> UI: English only
              </span>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {([
                ['interviewLanguage', 'Interview question language'],
                ['explanationLanguage', 'Feedback language'],
              ] as Array<[LanguagePreferenceKey, string]>).map(([key, label]) => (
                <label key={key}>
                  <span className="form-label text-xs">{label}</span>
                  <select
                    className="form-input !min-h-9 text-sm"
                    disabled={savingLang}
                    value={languagePrefs[key]}
                    onChange={(e) => handleLanguageChange(key, e.target.value)}
                  >
                    {['English', 'Hindi', 'Punjabi'].map((language) => (
                      <option key={language} value={language}>{language}</option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* 6. Secondary Learning Tools */}
      <section className="space-y-4" aria-label="Additional preparation tools">
        <FlashcardsCard />
        <GamificationCard />
        <div className="grid gap-5 lg:grid-cols-2">
          <CommunicationRoundCard defaultRole={careerProfile?.profile?.headline || 'Software Engineer'} />
          <SalaryNegotiationCard defaultRole={careerProfile?.profile?.headline || 'Software Engineer'} />
        </div>
      </section>

      {/* Quick Navigation */}
      <section className="card p-5 sm:p-6">
        <h3 className="font-display text-base font-bold text-ink mb-4">Quick Actions</h3>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[
            { to: '/interviews/new', icon: Plus, label: 'Create Interview', desc: 'Set up a tailored mock session' },
            { to: '/resumes', icon: ClipboardList, label: 'Resume & ATS', desc: 'Upload PDF and check role fit' },
            { to: '/sessions', icon: TrendingUp, label: 'Session History', desc: 'Compare past scores & feedback' },
            { to: '/student/coding-practice', icon: Code2, label: 'Coding Practice', desc: 'Solve DSA, SQL, and CS sets' },
            { to: '/system-design', icon: Network, label: 'System Design Studio', desc: 'Build and evaluate architectures' },
            { to: '/github', icon: Github, label: 'GitHub Portfolio', desc: 'Analyze selected repositories' },
            { to: '/story-bank', icon: BookOpen, label: 'STAR Story Bank', desc: 'Prepare behavioral experiences' },
            { to: '/preparation-packs', icon: Boxes, label: 'Role Packs', desc: 'Personalized role preparation' },
          ].map(({ to, icon: Icon, label, desc }) => (
            <Link
              key={to}
              to={to}
              className="flex items-center gap-3.5 rounded-lg border border-surface-border bg-surface p-3.5 transition-colors hover:bg-surface-hover"
            >
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-[var(--cp-primary-soft)] text-[var(--cp-primary-soft-ink)]">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-ink">{label}</p>
                <p className="truncate text-xs text-ink-muted">{desc}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>
    </motion.div>
  );
}
