import { lazy, Suspense, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  ArrowRight, ArrowUpRight, BarChart3, BrainCircuit, CheckCircle2,
  Code2, FileText, ListChecks, LockKeyhole, Play, ShieldCheck,
  Sparkles, Target, Timer, UserRoundCheck, Zap,
} from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import ThemeToggle from '@/components/ui/ThemeToggle';

const StudioScene = lazy(() => import('@/components/visuals/StudioScene'));

const DEMO_PROFILES = [
  {
    id: 'software-engineer',
    label: 'Software Engineer',
    role: 'Software Engineer',
    context: 'Backend systems · System design',
    question: 'Walk through a production bottleneck you resolved and explain how you verified the trade-offs.',
    answer: 'We introduced Redis read-through caching with a 60-second TTL and write-time invalidation, reducing p95 database latency from 420ms to 38ms.',
    strength: 'Quantified impact + clear invalidation strategy',
    nextFocus: 'Explain cache stampede mitigation under burst load',
    score: 82,
  },
  {
    id: 'data-analyst',
    label: 'Data Analyst',
    role: 'Data Analyst',
    context: 'Metrics · Stakeholder communication',
    question: 'Describe a dashboard you built that changed a business decision. What evidence did you use?',
    answer: 'I analyzed funnel drop-off by cohort, found a 23% abandonment spike after onboarding, and proposed a simplified activation flow that lifted completion by 14%.',
    strength: 'Clear problem, evidence, and business outcome',
    nextFocus: 'Add the validation method and stakeholder response',
    score: 78,
  },
  {
    id: 'product-manager',
    label: 'Product Manager',
    role: 'Product Manager',
    context: 'Strategy · Product discovery',
    question: 'Tell me about a product decision you made with incomplete data. How did you reduce the risk?',
    answer: 'I ran a two-week concierge test with 12 users, used a weighted opportunity score, and launched a narrow MVP before expanding the feature.',
    strength: 'Risk reduction + experiment-led decision',
    nextFocus: 'Explain the success metric and rollback criteria',
    score: 85,
  },
  {
    id: 'devops-engineer',
    label: 'DevOps Engineer',
    role: 'DevOps Engineer',
    context: 'Reliability · Cloud operations',
    question: 'How did you improve reliability for a service with frequent deployment failures?',
    answer: 'I added canary deployments, rollback guards, and SLO-based alerts. Failed deployments dropped by 41% and recovery time improved from 28 minutes to 9.',
    strength: 'Concrete reliability metrics + safe rollout design',
    nextFocus: 'Discuss failure-domain isolation and observability gaps',
    score: 80,
  },
];

const PERSONALIZATION_FLOW = [
  {
    icon: FileText,
    title: 'Resume + target role',
    desc: 'Connect your actual experience to the job you want.',
  },
  {
    icon: BrainCircuit,
    title: 'Personalized questions',
    desc: 'Practice prompts grounded in your projects and role.',
  },
  {
    icon: ShieldCheck,
    title: 'Evidence-based feedback',
    desc: 'See which answer excerpts support every rubric score.',
  },
  {
    icon: Target,
    title: 'A focused next action',
    desc: 'Turn every weakness into a practical retry or study task.',
  },
];

const CAPABILITIES = [
  {
    icon: FileText,
    title: 'Resume-grounded interviews',
    desc: 'Turn your uploaded PDF resume and target job description into focused questions that probe your real projects and role fit.',
    tone: 'bg-[var(--cp-primary-soft)] text-[var(--cp-primary-soft-ink)]',
  },
  {
    icon: BarChart3,
    title: 'Evidence-led rubric scoring',
    desc: 'Inspect exact excerpts from your answers, missing concepts, STAR breakdowns, and flag any inaccurate feedback while preserving history.',
    tone: 'bg-[var(--cp-accent-soft)] text-[var(--cp-accent-ink)]',
  },
  {
    icon: BrainCircuit,
    title: 'Adaptive follow-up probes',
    desc: 'Receive bounded, context-aware follow-up questions that deepen strong answers or clarify gaps without repeating earlier prompts.',
    tone: 'bg-[var(--cp-info-soft)] text-[var(--cp-info-ink)]',
  },
  {
    icon: Code2,
    title: 'Structured coding practice',
    desc: 'Work through DSA, SQL, Core CS, and company-aligned sheets with objective checks, revision queues, and bookmarking.',
    tone: 'bg-[var(--cp-success-soft)] text-[var(--cp-success-ink)]',
  },
  {
    icon: ListChecks,
    title: 'Connected preparation roadmap',
    desc: 'Convert recurring interview weaknesses and revision items into a realistic weekly study schedule you control.',
    tone: 'bg-[var(--cp-primary-soft)] text-[var(--cp-primary-soft-ink)]',
  },
  {
    icon: UserRoundCheck,
    title: 'Profile & role-gap readiness',
    desc: 'Track project evidence, ATS keyword alignment against target job descriptions, and communication or negotiation practice.',
    tone: 'bg-[var(--cp-accent-soft)] text-[var(--cp-accent-ink)]',
  },
];

const WORKFLOW = [
  {
    step: '01',
    title: 'Set your target role and context',
    desc: 'Paste a job description, select question categories and difficulty, and optionally attach your parsed resume.',
  },
  {
    step: '02',
    title: 'Practice in a calm interview studio',
    desc: 'Answer at your pace by typing or dictating, use STAR prompts for behavioral rounds, and request live AI follow-up cues.',
  },
  {
    step: '03',
    title: 'Review evidence and plan next steps',
    desc: 'Examine rubric scores grounded in your exact words, retry weak questions, and feed gaps into your weekly study plan.',
  },
];

export default function LandingPage() {
  const reducedMotion = useReducedMotion();
  const { isAuthenticated } = useAuthStore();
  const [selectedRole, setSelectedRole] = useState(DEMO_PROFILES[0].id);
  const [demoRun, setDemoRun] = useState(0);
  const shouldLoadStudioScene = typeof window !== 'undefined'
    && window.matchMedia('(min-width: 768px)').matches
    && !reducedMotion;
  const primaryHref = isAuthenticated ? '/dashboard' : '/register';
  const primaryLabel = isAuthenticated ? 'Open Studio workspace' : 'Build my interview plan';
  const activeProfile = DEMO_PROFILES.find(({ id }) => id === selectedRole) || DEMO_PROFILES[0];

  return (
    <div className="min-h-screen bg-surface text-ink">
      <a className="cp-skip-link" href="#landing-main">Skip to main content</a>

      {/* Navigation */}
      <header className="sticky top-0 z-40 border-b border-surface-border bg-surface-card/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex min-w-0 items-center gap-3 text-decoration-none" aria-label="HirePulseAI home">
            <span className="cp-landing-logo grid h-9 w-9 shrink-0 place-items-center rounded-lg">
              <BrainCircuit size={19} aria-hidden="true" />
            </span>
            <span className="min-w-0">
              <span className="block truncate font-display text-base font-bold tracking-tight text-ink">
                Hire<span className="text-[var(--cp-primary)]">PulseAI</span>
              </span>
              <span className="hidden text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-muted sm:block">
                Interview Preparation
              </span>
            </span>
          </Link>

          <nav aria-label="Primary navigation" className="flex shrink-0 items-center gap-2 sm:gap-3">
            <a href="#capabilities" className="hidden text-sm font-medium text-ink-muted transition-colors hover:text-ink md:inline-block px-2 py-1">
              Capabilities
            </a>
            <a href="#workflow" className="hidden text-sm font-medium text-ink-muted transition-colors hover:text-ink md:inline-block px-2 py-1">
              How it works
            </a>
            <ThemeToggle />
            {isAuthenticated ? (
              <Link to="/dashboard" className="btn-primary !min-h-9 !px-3.5 text-sm">
                Workspace <ArrowUpRight size={15} aria-hidden="true" />
              </Link>
            ) : (
              <>
                <Link to="/login" className="btn-ghost !min-h-9 !px-3 text-sm">
                  Sign in
                </Link>
                <Link to="/register" className="btn-primary !min-h-9 !px-4 text-sm">
                  Get started <ArrowRight size={15} aria-hidden="true" />
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>

      <main id="landing-main">
        {/* Hero */}
        <section className="mx-auto max-w-7xl px-4 pb-16 pt-12 sm:px-6 sm:pb-24 sm:pt-20 lg:px-8">
          <div className="grid items-center gap-12 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16">
            <motion.div
              initial={reducedMotion ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: reducedMotion ? 0 : 0.35 }}
              className="max-w-2xl"
            >
              <span className="badge badge-brand mb-5 inline-flex items-center gap-1.5">
                <Sparkles size={13} aria-hidden="true" /> Personalized interview preparation
              </span>
              <h1 className="font-display text-4xl font-bold leading-[1.1] tracking-tight text-ink sm:text-5xl lg:text-[3.35rem]">
                Prepare for the interview
                <br />
                <span className="text-[var(--cp-primary)]">you’ll actually have.</span>
              </h1>
              <p className="mt-5 max-w-xl text-base leading-7 text-ink-muted sm:text-lg">
                Turn your resume and target job description into role-specific questions, evidence-backed feedback, and a focused plan for your next improvement.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link to={primaryHref} className="btn-primary px-6 py-3 text-sm">
                  {primaryLabel} <ArrowRight size={16} aria-hidden="true" />
                </Link>
                {!isAuthenticated && (
                  <a href="#sample-interview" className="btn-secondary px-6 py-3 text-sm">
                    <Play size={15} aria-hidden="true" /> Try a sample interview
                  </a>
                )}
              </div>

              <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-ink-muted">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck size={15} className="text-[var(--cp-primary)]" aria-hidden="true" />
                  Explainable rubric evaluations
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 size={15} className="text-[var(--cp-primary)]" aria-hidden="true" />
                  Evidence excerpts &amp; STAR guidance
                </span>
              </div>
            </motion.div>

            {/* Studio Preview Card */}
            <motion.div
              initial={reducedMotion ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: reducedMotion ? 0 : 0.4, delay: reducedMotion ? 0 : 0.08 }}
              id="sample-interview"
              className="cp-landing-studio card relative overflow-hidden p-5 sm:p-6"
              aria-label="Preview of an interview session and feedback view"
            >
              <div className="mb-4 flex flex-wrap gap-2" role="tablist" aria-label="Choose a sample role">
                {DEMO_PROFILES.map((profile) => (
                  <button
                    key={profile.id}
                    type="button"
                    role="tab"
                    aria-selected={selectedRole === profile.id}
                    onClick={() => setSelectedRole(profile.id)}
                    className={`cp-role-tab rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                      selectedRole === profile.id
                        ? 'border-[var(--cp-primary)] bg-[var(--cp-primary-soft)] text-[var(--cp-primary-soft-ink)]'
                        : 'border-surface-border text-ink-muted hover:border-[var(--cp-primary)] hover:text-ink'
                    }`}
                  >
                    {profile.label}
                  </button>
                ))}
              </div>

              <div className="cp-landing-visual mb-5" aria-hidden="true">
                {shouldLoadStudioScene ? (
                  <Suspense fallback={<div className="cp-studio-fallback" />}>
                    <StudioScene />
                  </Suspense>
                ) : (
                  <div className="cp-studio-fallback" />
                )}
              </div>

              <div className="flex items-center justify-between border-b border-surface-border pb-4">
                <div className="flex items-center gap-3">
                  <span className="grid h-9 w-9 place-items-center rounded-lg bg-[var(--cp-primary-soft)] text-[var(--cp-primary-soft-ink)]">
                    <BrainCircuit size={18} aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-ink">{activeProfile.role} Interview</p>
                    <p className="text-xs text-ink-muted">{activeProfile.context}</p>
                  </div>
                </div>
                <span className="badge badge-success">Session Ready</span>
              </div>

              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={`${selectedRole}-${demoRun}`}
                  initial={reducedMotion ? false : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reducedMotion ? undefined : { opacity: 0, y: -6 }}
                  transition={{ duration: reducedMotion ? 0 : 0.22, ease: [0.22, 1, 0.36, 1] }}
                  className="py-5 space-y-4"
                >
                  <div className="flex items-center justify-between text-xs font-medium text-ink-muted">
                    <span>Question 02 of 08</span>
                    <span className="font-mono">02:14 elapsed</span>
                  </div>
                  <div className="progress-bar" aria-hidden="true">
                    <motion.div
                      className="progress-fill"
                      initial={reducedMotion ? false : { width: 0 }}
                      animate={{ width: '38%' }}
                      transition={{ duration: reducedMotion ? 0 : 0.55, delay: reducedMotion ? 0 : 0.12 }}
                    />
                  </div>

                  <h2 className="font-display text-lg font-semibold leading-snug text-ink sm:text-xl">
                    {activeProfile.question}
                  </h2>

                  <div className="rounded-lg border border-surface-border bg-surface p-3.5 text-xs leading-relaxed text-ink-muted">
                    <p className="mb-1.5 font-semibold uppercase tracking-wider text-ink-subtle">Candidate answer excerpt</p>
                    <p className="text-ink">“{activeProfile.answer}”</p>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="rounded-lg border border-surface-border bg-[var(--cp-success-soft)] p-3">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--cp-success-ink)]">Strength evidenced</p>
                      <p className="mt-1 text-xs font-medium text-ink">{activeProfile.strength}</p>
                    </div>
                    <div className="rounded-lg border border-surface-border bg-[var(--cp-accent-soft)] p-3">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--cp-accent-ink)]">Next focus</p>
                      <p className="mt-1 text-xs font-medium text-ink">{activeProfile.nextFocus}</p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <p className="text-xs text-ink-muted">
                      <span className="font-semibold text-ink">{activeProfile.score}% evidence score</span> · grounded in your answer
                    </p>
                    <button
                      type="button"
                      onClick={() => setDemoRun((value) => value + 1)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--cp-primary)] hover:underline"
                    >
                      <Play size={13} aria-hidden="true" /> Replay demo
                    </button>
                  </div>
                </motion.div>
              </AnimatePresence>
            </motion.div>
          </div>
        </section>

        {/* Personalization flow */}
        <section className="border-t border-surface-border bg-surface-card py-14 sm:py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <p className="cp-eyebrow">Personalized from your context</p>
              <h2 className="font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">
                From your experience to your next best interview move
              </h2>
            </div>

            <div className="cp-personalization-flow mt-10 grid gap-4 md:grid-cols-4">
              {PERSONALIZATION_FLOW.map(({ icon: Icon, title, desc }, index) => (
                <motion.article
                  key={title}
                  initial={reducedMotion ? false : { opacity: 0, y: 14 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.25 }}
                  transition={{ duration: reducedMotion ? 0 : 0.28, delay: reducedMotion ? 0 : index * 0.06 }}
                  className="card relative p-5"
                >
                  <span className="mb-4 grid h-10 w-10 place-items-center rounded-lg bg-[var(--cp-primary-soft)] text-[var(--cp-primary-soft-ink)]">
                    <Icon size={20} aria-hidden="true" />
                  </span>
                  <p className="text-[11px] font-bold uppercase tracking-widest text-[var(--cp-primary)]">0{index + 1}</p>
                  <h3 className="mt-2 font-display text-base font-semibold text-ink">{title}</h3>
                  <p className="mt-2 text-sm leading-6 text-ink-muted">{desc}</p>
                </motion.article>
              ))}
            </div>
          </div>
        </section>

        {/* Capabilities */}
        <section id="capabilities" className="border-t border-surface-border bg-surface-card py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <p className="cp-eyebrow">Connected studio</p>
              <h2 className="font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">
                Every stage of interview prep in one coherent system
              </h2>
              <p className="mt-3 text-sm leading-6 text-ink-muted sm:text-base">
                Instead of scattered notes and generic prompts, HirePulseAI connects your resume, mock sessions, coding sheets, and revision queue.
              </p>
            </div>

            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {CAPABILITIES.map(({ icon: Icon, title, desc, tone }) => (
                <article key={title} className="card-hover p-6">
                  <span className={`mb-4 grid h-10 w-10 place-items-center rounded-lg ${tone}`}>
                    <Icon size={20} aria-hidden="true" />
                  </span>
                  <h3 className="font-display text-base font-semibold text-ink">{title}</h3>
                  <p className="mt-2 text-sm leading-6 text-ink-muted">{desc}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Workflow */}
        <section id="workflow" className="border-t border-surface-border bg-surface py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <p className="cp-eyebrow">Workflow</p>
              <h2 className="font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">
                From job description to measurable improvement
              </h2>
            </div>

            <div className="mt-10 grid gap-5 md:grid-cols-3">
              {WORKFLOW.map(({ step, title, desc }) => (
                <article key={step} className="card p-6">
                  <span className="font-mono text-xs font-bold tracking-widest text-[var(--cp-primary)]">
                    STEP {step}
                  </span>
                  <h3 className="mt-3 font-display text-base font-semibold text-ink">{title}</h3>
                  <p className="mt-2 text-sm leading-6 text-ink-muted">{desc}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Outcome-focused evidence */}
        <section className="border-t border-surface-border bg-surface-card py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="grid items-center gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
              <motion.div
                initial={reducedMotion ? false : { opacity: 0, x: -16 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true, amount: 0.25 }}
                transition={{ duration: reducedMotion ? 0 : 0.32 }}
              >
                <p className="cp-eyebrow">Turn feedback into progress</p>
                <h2 className="font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">
                  Know exactly what to improve after every answer
                </h2>
                <p className="mt-4 text-sm leading-6 text-ink-muted sm:text-base">
                  HirePulseAI does not stop at a score. It connects your exact words to a rubric, identifies the missing signal, and creates the next action you should take.
                </p>
                <div className="mt-6 inline-flex items-center gap-2 rounded-full border border-surface-border bg-surface px-3 py-2 text-xs font-semibold text-ink-muted">
                  <Zap size={14} className="text-[var(--cp-primary)]" aria-hidden="true" />
                  Evidence → Gap → Next action
                </div>
              </motion.div>

              <div className="grid gap-4">
                {[
                  {
                    label: 'Evidence',
                    title: 'Your answer is the source of truth',
                    text: '“Reduced p95 database latency from 420ms to 38ms.”',
                    tone: 'border-[var(--cp-success)]/30 bg-[var(--cp-success-soft)]',
                    color: 'text-[var(--cp-success-ink)]',
                  },
                  {
                    label: 'Gap',
                    title: 'The missing signal becomes visible',
                    text: 'You showed impact, but did not explain cache stampede protection.',
                    tone: 'border-[var(--cp-warning)]/30 bg-[var(--cp-warning-soft)]',
                    color: 'text-[var(--cp-warning-ink)]',
                  },
                  {
                    label: 'Next action',
                    title: 'One practical improvement to try',
                    text: 'Retry with a 30-second answer on burst-load mitigation.',
                    tone: 'border-[var(--cp-info)]/30 bg-[var(--cp-info-soft)]',
                    color: 'text-[var(--cp-info-ink)]',
                  },
                ].map((item, index) => (
                  <motion.article
                    key={item.label}
                    initial={reducedMotion ? false : { opacity: 0, x: 18 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true, amount: 0.25 }}
                    transition={{ duration: reducedMotion ? 0 : 0.27, delay: reducedMotion ? 0 : index * 0.07 }}
                    className={`rounded-xl border p-5 ${item.tone}`}
                  >
                    <p className={`text-[11px] font-bold uppercase tracking-widest ${item.color}`}>{item.label}</p>
                    <h3 className="mt-2 font-display text-base font-semibold text-ink">{item.title}</h3>
                    <p className="mt-2 text-sm leading-6 text-ink-muted">{item.text}</p>
                  </motion.article>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Audience */}
        <section className="border-t border-surface-border bg-surface py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <p className="cp-eyebrow">Built around your interview goal</p>
              <h2 className="font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">
                A preparation system for every interview stage
              </h2>
            </div>
            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {[
                ['Placement candidates', 'Practice role-specific technical and HR rounds before campus interviews.'],
                ['Career switchers', 'Translate transferable experience into credible, role-focused answers.'],
                ['Experienced engineers', 'Deepen system design, trade-off, and leadership evidence.'],
                ['Behavioral interviewers', 'Build structured STAR answers with measurable outcomes.'],
              ].map(([title, desc], index) => (
                <motion.article
                  key={title}
                  initial={reducedMotion ? false : { opacity: 0, y: 12 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.25 }}
                  transition={{ duration: reducedMotion ? 0 : 0.25, delay: reducedMotion ? 0 : index * 0.05 }}
                  className="card-hover p-5"
                >
                  <span className="font-mono text-xs font-bold text-[var(--cp-primary)]">0{index + 1}</span>
                  <h3 className="mt-3 font-display text-base font-semibold text-ink">{title}</h3>
                  <p className="mt-2 text-sm leading-6 text-ink-muted">{desc}</p>
                </motion.article>
              ))}
            </div>
          </div>
        </section>

        {/* Trust */}
        <section className="border-t border-surface-border bg-surface-card py-14 sm:py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="grid gap-5 md:grid-cols-3">
              {[
                {
                  icon: ShieldCheck,
                  title: 'Transparent by design',
                  text: 'Every score is connected to an answer excerpt, missing concept, and suggested improvement.',
                },
                {
                  icon: LockKeyhole,
                  title: 'Your context stays yours',
                  text: 'Resume and interview history remain available through your account and privacy controls.',
                },
                {
                  icon: Timer,
                  title: 'Built for focused practice',
                  text: 'Short sessions, retry queues, and weekly plans help you improve without endless study.',
                },
              ].map(({ icon: Icon, title, text }) => (
                <article key={title} className="flex gap-4 rounded-xl border border-surface-border bg-surface p-5">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-[var(--cp-primary-soft)] text-[var(--cp-primary-soft-ink)]">
                    <Icon size={19} aria-hidden="true" />
                  </span>
                  <div>
                    <h3 className="font-display text-base font-semibold text-ink">{title}</h3>
                    <p className="mt-1.5 text-sm leading-6 text-ink-muted">{text}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section className="border-t border-surface-border bg-surface py-16 sm:py-20">
          <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
            <div className="text-center">
              <p className="cp-eyebrow">Questions, answered</p>
              <h2 className="font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">
                Before you start your first interview
              </h2>
            </div>
            <div className="mt-10 space-y-3">
              {[
                ['Does HirePulseAI use my resume?', 'Yes. Resume-grounded interviews connect questions to your projects, skills, and target role.'],
                ['How does evidence-based scoring work?', 'The rubric links feedback to exact answer excerpts, then identifies missing concepts and the next improvement.'],
                ['Can I practice behavioral and technical rounds?', 'Yes. You can configure question categories, difficulty, and role context for technical, behavioral, HR, and situational rounds.'],
                ['Can I retry weak questions?', 'Yes. Weak answers can be revisited through the revision queue and converted into focused practice tasks.'],
              ].map(([question, answer]) => (
                <details key={question} className="cp-faq-card group rounded-xl border border-surface-border bg-surface-card p-5">
                  <summary className="cursor-pointer list-none font-display text-sm font-semibold text-ink">
                    {question}
                    <span className="float-right text-[var(--cp-primary)] transition-transform group-open:rotate-45" aria-hidden="true">+</span>
                  </summary>
                  <p className="mt-3 text-sm leading-6 text-ink-muted">{answer}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* Closing CTA */}
        <section className="border-t border-surface-border bg-surface-card py-14 sm:py-16">
          <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
            <div className="rounded-2xl bg-[#292321] px-6 py-10 text-center text-[#F7F1E8] sm:px-12 sm:py-14">
              <h2 className="font-display text-2xl font-bold tracking-tight text-[#F7F1E8] sm:text-3xl">
                Turn preparation into a repeatable advantage.
              </h2>
              <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-[#D4C5B4]">
                Build your role-specific plan, practice with real evidence, and know what to improve next.
              </p>
              <div className="mt-7 flex flex-wrap justify-center gap-3">
                <Link to={primaryHref} className="btn-primary">
                  {primaryLabel} <ArrowRight size={16} aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <div className="cp-mobile-sticky md:hidden">
        <Link to={primaryHref} className="btn-primary w-full justify-center">
          {primaryLabel} <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </div>

      <footer className="border-t border-surface-border bg-surface px-4 pb-24 pt-7 sm:px-6 md:pb-7 lg:px-8">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 sm:flex-row">
          <Link to="/" className="flex items-center gap-2 font-display text-sm font-bold text-ink">
            <BrainCircuit size={18} className="text-[var(--cp-primary)]" aria-hidden="true" />
            HirePulseAI
          </Link>
          <p className="text-xs text-ink-muted">
            © {new Date().getFullYear()} HirePulseAI. Structured interview preparation.
          </p>
          <nav aria-label="Legal" className="flex items-center gap-4 text-xs text-ink-muted">
            <Link to="/privacy" className="hover:text-ink">Privacy</Link>
            <Link to="/terms" className="hover:text-ink">Terms</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
