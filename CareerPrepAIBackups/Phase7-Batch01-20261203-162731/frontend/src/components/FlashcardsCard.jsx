import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Check, Shuffle, RotateCcw, Sparkles } from 'lucide-react';
import { ProgressBar } from '@/components/ui';

const FLASHCARDS = [
  { id: 'hr-1', category: 'HR', question: 'Tell me about yourself.', answer: 'Use a concise present-past-future story: your current focus, relevant experience, and why this role is the logical next step.' },
  { id: 'hr-2', category: 'HR', question: 'Why do you want to work here?', answer: 'Connect the company mission and role requirements to specific skills, experiences, and outcomes you want to contribute.' },
  { id: 'hr-3', category: 'HR', question: 'What are your salary expectations?', answer: 'Give a researched range, explain the factors behind it, and signal flexibility based on the complete compensation package.' },
  { id: 'Technical-1', category: 'Technical', question: 'How do you debug a production issue?', answer: 'Stabilize impact first, gather logs and metrics, reproduce safely, isolate the change, ship a small fix, and document prevention.' },
  { id: 'technical-2', category: 'Technical', question: 'How do you evaluate a technical tradeoff?', answer: 'Clarify constraints, compare options against measurable criteria, identify risks, make the decision reversible where possible, and communicate it.' },
  { id: 'technical-3', category: 'Technical', question: 'How would you improve a slow API?', answer: 'Measure first, inspect database and network timings, optimize the dominant bottleneck, add targeted caching or indexing, then verify with realistic load.' },
  { id: 'behavioral-1', category: 'Behavioral', question: 'Tell me about a difficult disagreement.', answer: 'Describe the context, explain how you listened and aligned on evidence, state the action you took, and share the outcome or lesson.' },
  { id: 'behavioral-2', category: 'Behavioral', question: 'Tell me about a failure.', answer: 'Choose a real but bounded example, own your part, explain the correction, and show the process change that prevented repetition.' },
  { id: 'behavioral-3', category: 'Behavioral', question: 'How do you prioritize competing work?', answer: 'Align on impact and urgency, make dependencies visible, communicate tradeoffs early, and revisit priorities as new information arrives.' },
];

const STORAGE_KEY = 'careerprep-flashcard-progress';

function shuffled(items) {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [result[index], result[swapIndex]] = [result[swapIndex], result[index]];
  }
  return result;
}

export default function FlashcardsCard() {
  const reducedMotion = useReducedMotion();
  const [category, setCategory] = useState('All');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [shuffleVersion, setShuffleVersion] = useState(0);
  const [progress, setProgress] = useState(() => {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}'); } catch { return {}; }
  });

  const categories = ['All', 'HR', 'Technical', 'Behavioral'];
  const filteredCards = useMemo(() => {
    const cards = category === 'All' ? FLASHCARDS : FLASHCARDS.filter((item) => item.category === category);
    return shuffle ? shuffled(cards) : cards;
  }, [category, shuffle, shuffleVersion]);
  const card = filteredCards[currentIndex] || filteredCards[0];
  const completed = filteredCards.filter((item) => progress[item.id] === 'got-it').length;
  const percentage = filteredCards.length ? Math.round((completed / filteredCards.length) * 100) : 0;

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(progress)); } catch { /* storage can be unavailable */ }
  }, [progress]);

  const keyboardActions = useRef({ navigate: () => {}, markCard: () => {}, flip: () => {} });
  keyboardActions.current = {
    navigate,
    markCard,
    flip: () => setFlipped((value) => !value),
  };

  useEffect(() => {
    const onKeyDown = (event) => {
      const target = event.target;
      if (target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return;
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.key === 'ArrowRight') keyboardActions.current.navigate(1);
      if (event.key === 'ArrowLeft') keyboardActions.current.navigate(-1);
      if (event.key === ' ') { event.preventDefault(); keyboardActions.current.flip(); }
      if (event.key === '1') keyboardActions.current.markCard('got-it');
      if (event.key === '2') keyboardActions.current.markCard('review');
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  function navigate(direction) {
    if (!filteredCards.length) return;
    setCurrentIndex((index) => (index + direction + filteredCards.length) % filteredCards.length);
    setFlipped(false);
  }

  function markCard(status) {
    if (!card) return;
    setProgress((current) => ({ ...current, [card.id]: status }));
    navigate(1);
  }

  function selectCategory(nextCategory) {
    setCategory(nextCategory);
    setCurrentIndex(0);
    setFlipped(false);
  }

  return (
    <section className="cp-flashcards card overflow-hidden p-5 sm:p-6" aria-labelledby="flashcards-title">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-cyan-500/10 text-cyan-600"><Sparkles size={18} aria-hidden="true" /></span>
            <h2 id="flashcards-title" className="font-display text-lg font-semibold text-slate-900">Interview flashcards</h2>
          </div>
          <p className="mt-2 text-sm text-slate-500">Quick recall practice for your next conversation.</p>
        </div>
        <button type="button" className={`btn-ghost ${shuffle ? 'bg-brand-500/10 text-brand-600 dark:text-brand-300' : ''}`} onClick={() => { setShuffle((value) => !value); setShuffleVersion((value) => value + 1); setCurrentIndex(0); setFlipped(false); }} aria-pressed={shuffle}>
          <Shuffle size={15} aria-hidden="true" /> {shuffle ? 'Shuffle on' : 'Shuffle'}
        </button>
      </div>

      <div className="mt-5 flex flex-wrap gap-2" role="tablist" aria-label="Flashcard categories">
        {categories.map((item) => <button key={item} type="button" role="tab" aria-selected={category === item} onClick={() => selectCategory(item)} className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${category === item ? 'border-brand-500 bg-brand-500/10 text-brand-700 dark:text-brand-300' : 'border-surface-border text-slate-500 hover:bg-surface-hover'}`}>{item}</button>)}
      </div>

      <div className="mt-5"><ProgressBar value={percentage} label={`${completed} of ${filteredCards.length} mastered`} /></div>

      {card ? (
        <>
          <div className="relative mt-5 min-h-[220px] [perspective:1200px]" aria-live="polite">
            <AnimatePresence mode="wait" initial={false}>
              <motion.button
                key={`${card.id}-${flipped}`}
                type="button"
                className="cp-flashcard-face absolute inset-0 h-full w-full rounded-2xl border border-surface-border bg-surface-card p-6 text-left shadow-sm [transform-style:preserve-3d]"
                initial={reducedMotion ? false : { opacity: 0, rotateY: flipped ? -90 : 90 }}
                animate={{ opacity: 1, rotateY: 0 }}
                exit={reducedMotion ? undefined : { opacity: 0, rotateY: flipped ? 90 : -90 }}
                transition={{ duration: reducedMotion ? 0 : 0.28 }}
                drag={reducedMotion ? false : 'x'}
                dragConstraints={{ left: 0, right: 0 }}
                onDragEnd={(_, info) => { if (info.offset.x > 70) navigate(-1); if (info.offset.x < -70) navigate(1); }}
                onClick={() => setFlipped((value) => !value)}
                aria-label={flipped ? 'Show question' : 'Show answer'}
              >
                <span className="text-xs font-semibold uppercase tracking-[.14em] text-brand-600">{flipped ? 'Answer' : card.category}</span>
                <span className="mt-5 block font-display text-xl font-semibold leading-8 text-slate-900">{flipped ? card.answer : card.question}</span>
                <span className="absolute bottom-5 left-6 text-xs text-slate-500">{flipped ? 'Click or press Space to flip back' : 'Click or press Space to reveal answer'}</span>
              </motion.button>
            </AnimatePresence>
          </div>
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex gap-2">
              <button type="button" className="btn-secondary !px-3" onClick={() => navigate(-1)} aria-label="Previous flashcard"><ArrowLeft size={16} /></button>
              <button type="button" className="btn-secondary !px-3" onClick={() => navigate(1)} aria-label="Next flashcard"><ArrowRight size={16} /></button>
            </div>
            <div className="flex gap-2">
              <button type="button" className="btn-ghost text-xs" onClick={() => markCard('review')}><RotateCcw size={14} /> Review again <span className="sr-only">(keyboard shortcut 2)</span></button>
              <button type="button" className="btn-primary text-xs" onClick={() => markCard('got-it')}><Check size={14} /> Got it <span className="sr-only">(keyboard shortcut 1)</span></button>
            </div>
          </div>
          <p className="mt-3 text-center text-[11px] text-slate-500">Card {currentIndex + 1} of {filteredCards.length} · Arrow keys to navigate · Space to flip · 1/2 to rate</p>
        </>
      ) : <p className="py-12 text-center text-sm text-slate-500">No flashcards available for this category.</p>}
    </section>
  );
}
