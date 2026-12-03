import { lazy, Suspense } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import {
  ArrowRight, ArrowUpRight, BarChart3, BrainCircuit, CheckCircle2,
  Code2, FileText, ListChecks, ShieldCheck, Sparkles, UserRoundCheck,
} from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import ThemeToggle from '@/components/ui/ThemeToggle';

const StudioScene = lazy(() => import('@/components/visuals/StudioScene'));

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
  const primaryHref = isAuthenticated ? '/dashboard' : '/register';
  const primaryLabel = isAuthenticated ? 'Open Studio workspace' : 'Start preparing free';

  return (
    <div className="min-h-screen bg-surface text-ink">
      <a className="cp-skip-link" href="#landing-main">Skip to main content</a>

      {/* Navigation */}
      <header className="sticky top-0 z-40 border-b border-surface-border bg-surface-card/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex min-w-0 items-center gap-3 text-decoration-none" aria-label="CareerPrep Studio home">
            <span className="cp-landing-logo grid h-9 w-9 shrink-0 place-items-center rounded-lg">
              <BrainCircuit size={19} aria-hidden="true" />
            </span>
            <span className="min-w-0">
              <span className="block truncate font-display text-base font-bold tracking-tight text-ink">
                CareerPrep <span className="text-[var(--cp-primary)]">Studio</span>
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
                <Sparkles size={13} aria-hidden="true" /> CareerPrep Studio
              </span>
              <h1 className="font-display text-4xl font-bold leading-[1.1] tracking-tight text-ink sm:text-5xl lg:text-[3.35rem]">
                Prepare with clarity.
                <br />
                <span className="text-[var(--cp-primary)]">Practice with real evidence.</span>
              </h1>
              <p className="mt-5 max-w-xl text-base leading-7 text-ink-muted sm:text-lg">
                Turn your resume and target job description into structured mock interviews, rubric-based feedback grounded in your answers, and a focused preparation plan.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link to={primaryHref} className="btn-primary px-6 py-3 text-sm">
                  {primaryLabel} <ArrowRight size={16} aria-hidden="true" />
                </Link>
                {!isAuthenticated && (
                  <Link to="/login" className="btn-secondary px-6 py-3 text-sm">
                    Sign in to continue
                  </Link>
                )}
              </div>

              <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-ink-muted">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck size={15} className="text-[var(--cp-primary)]" aria-hidden="true" />
                  Transparent AI rubric evaluations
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
              className="cp-landing-studio card relative overflow-hidden p-5 sm:p-6"
              aria-label="Preview of an interview session and feedback view"
            >
              <div className="cp-landing-visual mb-5" aria-hidden="true">
                <Suspense fallback={<div className="cp-studio-fallback" />}>
                  <StudioScene />
                </Suspense>
              </div>

              <div className="flex items-center justify-between border-b border-surface-border pb-4">
                <div className="flex items-center gap-3">
                  <span className="grid h-9 w-9 place-items-center rounded-lg bg-[var(--cp-primary-soft)] text-[var(--cp-primary-soft-ink)]">
                    <BrainCircuit size={18} aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-ink">Interview Studio</p>
                    <p className="text-xs text-ink-muted">Backend Engineer · Technical &amp; Behavioral</p>
                  </div>
                </div>
                <span className="badge badge-success">Session Ready</span>
              </div>

              <div className="py-5 space-y-4">
                <div className="flex items-center justify-between text-xs font-medium text-ink-muted">
                  <span>Question 02 of 08</span>
                  <span className="font-mono">02:14 elapsed</span>
                </div>
                <div className="progress-bar" aria-hidden="true">
                  <div className="progress-fill" style={{ width: '38%' }} />
                </div>

                <h2 className="font-display text-lg font-semibold leading-snug text-ink sm:text-xl">
                  Walk through a production caching bottleneck you resolved and how you verified the trade-offs.
                </h2>

                <div className="rounded-lg border border-surface-border bg-surface p-3.5 text-xs leading-relaxed text-ink-muted">
                  <p className="mb-1.5 font-semibold uppercase tracking-wider text-ink-subtle">Candidate answer excerpt</p>
                  <p className="text-ink">
                    “We added Redis read-through caching with a 60-second TTL and invalidated keys on write, cutting p95 database latency from 420ms to 38ms.”
                  </p>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-lg border border-surface-border bg-[var(--cp-success-soft)] p-3">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--cp-success-ink)]">Strength evidenced</p>
                    <p className="mt-1 text-xs font-medium text-ink">Quantified latency impact &amp; invalidation strategy</p>
                  </div>
                  <div className="rounded-lg border border-surface-border bg-[var(--cp-accent-soft)] p-3">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--cp-accent-ink)]">Next focus</p>
                    <p className="mt-1 text-xs font-medium text-ink">Discuss cache stampede mitigation under burst load</p>
                  </div>
                </div>
              </div>
            </motion.div>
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
                Instead of scattered notes and generic prompts, CareerPrep Studio connects your resume, mock sessions, coding sheets, and revision queue.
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

        {/* Closing CTA */}
        <section className="border-t border-surface-border bg-surface-card py-14 sm:py-16">
          <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
            <div className="rounded-2xl bg-[#292321] px-6 py-10 text-center text-[#F7F1E8] sm:px-12 sm:py-14">
              <h2 className="font-display text-2xl font-bold tracking-tight text-[#F7F1E8] sm:text-3xl">
                Build a deliberate interview practice routine.
              </h2>
              <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-[#D4C5B4]">
                Upload your resume, run role-specific mock sessions, and inspect concrete feedback after every answer.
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

      <footer className="border-t border-surface-border bg-surface px-4 py-7 sm:px-6 lg:px-8">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 sm:flex-row">
          <Link to="/" className="flex items-center gap-2 font-display text-sm font-bold text-ink">
            <BrainCircuit size={18} className="text-[var(--cp-primary)]" aria-hidden="true" />
            CareerPrep Studio
          </Link>
          <p className="text-xs text-ink-muted">
            © {new Date().getFullYear()} CareerPrep Studio. Structured interview preparation.
          </p>
        </div>
      </footer>
    </div>
  );
}
