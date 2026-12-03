import { Link, Outlet } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { BrainCircuit, ArrowUpRight, Sparkles } from 'lucide-react';
import ThemeToggle from '@/components/ui/ThemeToggle';
import { PageTransition } from '@/components/ui';

const PREPARATION_STEPS = [
  ['01', 'Choose your target role and job description'],
  ['02', 'Practice with resume-aware AI interviews'],
  ['03', 'Turn rubric evidence into a weekly plan'],
];

export default function AuthLayout() {
  const reducedMotion = useReducedMotion();

  return (
    <div className="cp-auth-shell min-h-screen lg:grid lg:grid-cols-[minmax(0,1.05fr)_minmax(420px,0.95fr)]">
      <a className="cp-skip-link" href="#auth-main-content">Skip to authentication form</a>

      <section className="cp-auth-brand relative hidden min-h-screen flex-col justify-between overflow-hidden p-10 lg:flex xl:p-14">
        <div className="flex items-center justify-between">
          <Link to="/" className="flex items-center gap-3 text-white">
            <span className="cp-auth-logo"><BrainCircuit size={22} aria-hidden="true" /></span>
            <span className="font-display text-lg font-bold tracking-tight text-white">CareerPrep Studio</span>
          </Link>
          <ThemeToggle />
        </div>

        <motion.div
          initial={reducedMotion ? false : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reducedMotion ? 0 : 0.35, ease: 'easeOut' }}
          className="my-12 max-w-xl"
        >
          <span className="cp-auth-kicker">
            <Sparkles size={13} aria-hidden="true" /> Focused career preparation
          </span>
          <h1 className="mt-6 font-display text-4xl font-bold leading-[1.12] tracking-tight text-white xl:text-5xl">
            Make every mock interview a{' '}
            <span className="cp-auth-highlight">measurable step forward.</span>
          </h1>
          <p className="mt-5 max-w-lg text-base leading-7 text-[#D4C5B4]">
            Practice technical and behavioral questions tailored to your resume, inspect evidence-backed feedback, and keep your weekly preparation organized.
          </p>

          <div className="mt-9 grid gap-3 sm:grid-cols-3">
            {PREPARATION_STEPS.map(([number, label]) => (
              <div key={number} className="cp-auth-step">
                <span>{number}</span>
                <p>{label}</p>
              </div>
            ))}
          </div>
        </motion.div>

        <div className="flex items-center justify-between text-xs text-[#B6A493]">
          <span>CareerPrep Studio · Practice with intent.</span>
          <Link to="/" className="inline-flex items-center gap-1 text-[#E8AC4B] hover:underline">
            Explore overview <ArrowUpRight size={13} aria-hidden="true" />
          </Link>
        </div>
      </section>

      <section id="auth-main-content" className="flex min-h-screen items-center justify-center bg-surface px-5 py-10 sm:px-8 lg:px-12">
        <div className="w-full max-w-[440px]">
          <div className="mb-7 flex items-center justify-between gap-3 lg:hidden">
            <Link to="/" className="flex items-center gap-2.5 text-ink">
              <span className="cp-auth-mobile-logo"><BrainCircuit size={20} aria-hidden="true" /></span>
              <span className="font-display text-lg font-bold tracking-tight">CareerPrep Studio</span>
            </Link>
            <ThemeToggle />
          </div>

          <motion.div
            initial={reducedMotion ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reducedMotion ? 0 : 0.25, ease: 'easeOut' }}
            className="cp-auth-card"
          >
            <PageTransition><Outlet /></PageTransition>
          </motion.div>

          <p className="mt-6 text-center text-xs text-ink-muted">
            CareerPrep Studio · Evidence-based interview preparation
          </p>
        </div>
      </section>
    </div>
  );
}
