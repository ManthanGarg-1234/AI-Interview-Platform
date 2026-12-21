import { useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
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

const STORAGE_KEY = 'hirepulse-flashcard-progress';

type Category = 'All' | 'HR' | 'Technical' | 'Behavioral';
type Flashcard = (typeof FLASHCARDS)[number];
type CardProgress = Record<string, 'got-it' | 'review'>;

function shuffled<T>(items: T[]): T[] {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [result[index], result[swapIndex]] = [result[swapIndex], result[index]];
  }
  return result;
}

export default function FlashcardsCard() {
  const reducedMotion = useReducedMotion();
  const [category, setCategory] = useState<Category>('All');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [shuffleVersion, setShuffleVersion] = useState(0);
  const categoryTabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [progress, setProgress] = useState<CardProgress>(() => {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') as CardProgress; } catch { return {}; }
  });

  const categories: Category[] = ['All', 'HR', 'Technical', 'Behavioral'];
  const filteredCards = useMemo(() => {
    const cards = category === 'All' ? FLASHCARDS : FLASHCARDS.filter((item) => item.category === category);
    return shuffle ? shuffled(cards) : cards;
  }, [category, shuffle, shuffleVersion]);
  const card = filteredCards[currentIndex] || filteredCards[0];
  const completed = filteredCards.filter((item) => progress[item.id] === 'got-it').length;
  const percentage = filteredCards.length ? Math.round((completed / filteredCards.length) * 100) : 0;

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(progress)); } catch { /* optional */ }
  }, [progress]);

  function navigate(direction: number) {
    if (!filteredCards.length) return;
    setCurrentIndex((index) => (index + direction + filteredCards.length) % filteredCards.length);
    setFlipped(false);
  }

  function markCard(status: 'got-it' | 'review') {
    if (!card) return;
    setProgress((current) => ({ ...current, [card.id]: status }));
    navigate(1);
  }

  const keyboardActions = useRef({ navigate, markCard, flip: () => {} });
  keyboardActions.current = {
    navigate,
    markCard,
    flip: () => setFlipped((value) => !value),
  };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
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

  function selectCategory(nextCategory: Category) {
    setCategory(nextCategory);
    setCurrentIndex(0);
    setFlipped(false);
  }

  function handleCategoryKeyDown(event: ReactKeyboardEvent<HTMLButtonElement>, index: number) {
    let nextIndex;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % categories.length;
    if (event.key === 'ArrowLeft') nextIndex = (index - 1 + categories.length) % categories.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = categories.length - 1;
    if (nextIndex === undefined) return;

    event.preventDefault();
    selectCategory(categories[nextIndex]);
    categoryTabRefs.current[nextIndex]?.focus();
  }

  return (
    <section className="card overflow-hidden p-5 sm:p-6" aria-labelledby="flashcards-title">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-[var(--cp-primary-soft)] text-[var(--cp-primary-soft-ink)]">
              <Sparkles size={17} aria-hidden="true" />
            </span>
            <h2 id="flashcards-title" className="font-display text-lg font-bold text-ink">Interview flashcards</h2>
          </div>
          <p className="mt-1.5 text-sm text-ink-muted">Quick active recall practice between mock sessions.</p>
        </div>
        <button
          type="button"
          className={`btn-secondary !min-h-9 !px-3 text-xs ${shuffle ? '!border-[var(--cp-primary)] !bg-[var(--cp-primary-soft)] !text-[var(--cp-primary-soft-ink)]' : ''}`}
          onClick={() => { setShuffle((value) => !value); setShuffleVersion((value) => value + 1); setCurrentIndex(0); setFlipped(false); }}
          aria-pressed={shuffle}
        >
          <Shuffle size={14} aria-hidden="true" /> {shuffle ? 'Shuffle on' : 'Shuffle'}
        </button>
      </div>

      <div className="mt-4 flex flex-wrap gap-2" role="tablist" aria-label="Flashcard categories">
        {categories.map((item, index) => (
          <button
            key={item}
            ref={(element) => { categoryTabRefs.current[index] = element; }}
            type="button"
            role="tab"
            id={`flashcard-tab-${item.toLowerCase()}`}
            aria-controls="flashcard-category-panel"
            aria-selected={category === item}
            tabIndex={category === item ? 0 : -1}
            onKeyDown={(event) => handleCategoryKeyDown(event, index)}
            onClick={() => selectCategory(item)}
            className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              category === item
                ? 'border-[var(--cp-primary)] bg-[var(--cp-primary-soft)] text-[var(--cp-primary-soft-ink)]'
                : 'border-surface-border text-ink-muted hover:bg-surface-hover'
            }`}
          >
            {item}
          </button>
        ))}
      </div>

      <div id="flashcard-category-panel" role="tabpanel" aria-labelledby={`flashcard-tab-${category.toLowerCase()}`} tabIndex={0} className="mt-5 outline-none">
        <ProgressBar value={percentage} label={`${completed} of ${filteredCards.length} mastered`} />

        {card ? (
          <>
            <div className="relative mt-4 min-h-[200px]" aria-live="polite">
              <AnimatePresence mode="wait" initial={false}>
                <motion.button
                  key={`${card.id}-${flipped}`}
                  type="button"
                  className="w-full min-h-[200px] rounded-xl border border-surface-border bg-surface p-6 text-left flex flex-col justify-between transition-colors hover:border-[rgb(var(--cp-border-strong))]"
                  initial={reducedMotion ? false : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reducedMotion ? undefined : { opacity: 0, y: -4 }}
                  transition={{ duration: reducedMotion ? 0 : 0.16 }}
                  onClick={() => setFlipped((value) => !value)}
                  aria-label={flipped ? 'Show question' : 'Show answer'}
                >
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--cp-primary)]">
                    {flipped ? 'Suggested Structure' : card.category}
                  </span>
                  <span className="my-4 block font-display text-lg font-semibold leading-7 text-ink sm:text-xl">
                    {flipped ? card.answer : card.question}
                  </span>
                  <span className="text-xs text-ink-muted">
                    {flipped ? 'Click or press Space to flip back' : 'Click or press Space to reveal guidance'}
                  </span>
                </motion.button>
              </AnimatePresence>
            </div>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex gap-2">
                <button type="button" className="btn-secondary !min-h-9 !px-3" onClick={() => navigate(-1)} aria-label="Previous flashcard">
                  <ArrowLeft size={15} aria-hidden="true" />
                </button>
                <button type="button" className="btn-secondary !min-h-9 !px-3" onClick={() => navigate(1)} aria-label="Next flashcard">
                  <ArrowRight size={15} aria-hidden="true" />
                </button>
              </div>
              <div className="flex gap-2">
                <button type="button" className="btn-secondary !min-h-9 text-xs" onClick={() => markCard('review')}>
                  <RotateCcw size={14} aria-hidden="true" /> Review again <span className="sr-only">(keyboard shortcut 2)</span>
                </button>
                <button type="button" className="btn-primary !min-h-9 text-xs" onClick={() => markCard('got-it')}>
                  <Check size={14} aria-hidden="true" /> Got it <span className="sr-only">(keyboard shortcut 1)</span>
                </button>
              </div>
            </div>
            <p className="mt-3 text-center text-[11px] text-ink-muted">
              Card {currentIndex + 1} of {filteredCards.length} · Arrow keys to navigate · Space to flip · 1/2 to rate
            </p>
          </>
        ) : (
          <p className="py-10 text-center text-sm text-ink-muted">No flashcards available for this category.</p>
        )}
      </div>
    </section>
  );
}
