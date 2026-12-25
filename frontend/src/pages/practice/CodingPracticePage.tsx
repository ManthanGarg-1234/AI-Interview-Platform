import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowUpRight, Bookmark, BookmarkCheck, Check, ChevronRight, Code2, LoaderCircle, Search, RotateCcw, Lightbulb } from 'lucide-react';
import toast from 'react-hot-toast';
import { practiceAPI } from '@/services/api';
import { getApiErrorMessage } from '@/lib/apiError';

interface PracticeCategory {
  id: string;
  name: string;
  description: string;
  sheetCount: number;
  completed: number;
  total: number;
  progress: number;
  sheets?: Array<{ title: string }>;
}

interface PracticeQuestion {
  _id: string;
  title: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  sheet: string;
  topic: string;
  mode: string;
  destinations?: Array<{ platform: string; url: string }>;
  tags?: string[];
  content: string;
  practiceType: string;
  options?: Array<{ id: string; text: string }>;
  progress: { status?: string; bookmarked?: boolean; notes?: string; approachNotes?: string; timeComplexity?: string; spaceComplexity?: string };
}

interface PracticeFeedback {
  correct?: boolean;
  revealed?: boolean;
  answer?: string;
  referenceAnswer?: string;
  explanation?: string;
}

interface PracticeAnalytics {
  dsaSolvedCount: number;
  byDifficulty?: Record<'Easy' | 'Medium' | 'Hard', number>;
  revisionNeededCount: number;
  weakTopics?: Array<{ domain: string; topic: string; masteryScore: number; recommendedDifficulty: string }>;
  verifiedSolvedCount?: number;
  selfReportedSolvedCount?: number;
  similarProblems?: Array<{ _id: string; title: string; topic?: string; difficulty: string }>;
}

interface PracticeSummary {
  total?: number;
  attempted?: number;
  solved?: number;
  bookmarked?: number;
  completion?: number;
  resume?: { title: string };
}

interface PracticeHint {
  intuition: string;
  approachSteps?: string[];
  targetComplexity?: string;
}

const difficultyStyle: Record<string, string> = { Easy: 'text-emerald-300 bg-emerald-500/10', Medium: 'text-amber-300 bg-amber-500/10', Hard: 'text-rose-300 bg-rose-500/10' };
const statusLabels: Record<string, string> = { not_started: 'Not started', attempted: 'Attempted', solved: 'Solved', revision: 'Needs revision' };
type FilterKey = 'category' | 'sheet' | 'topic' | 'difficulty' | 'status' | 'platform' | 'search' | 'bookmarked';

export default function CodingPracticePage() {
  const [searchParams] = useSearchParams();
  const [summary, setSummary] = useState<PracticeSummary | null>(null);
  const [categories, setCategories] = useState<PracticeCategory[]>([]);
  const [questions, setQuestions] = useState<PracticeQuestion[]>([]);
  const [filters, setFilters] = useState(() => ({ category: searchParams.get('category') || '', sheet: searchParams.get('sheet') || '', topic: searchParams.get('topic') || '', difficulty: '', status: '', platform: '', search: '', bookmarked: false }));
  const [loading, setLoading] = useState(true);
  const [questionsLoading, setQuestionsLoading] = useState(true);
  const [questionError, setQuestionError] = useState('');
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, pages: 0 });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState<Record<string, boolean>>({});
  const [answers, setAnswers] = useState<Record<string, string | string[]>>({});
  const [feedback, setFeedback] = useState<Record<string, PracticeFeedback>>({});
  const [hints, setHints] = useState<Record<string, PracticeHint>>({});
  const [hintLoading, setHintLoading] = useState<Record<string, boolean>>({});
  const [analytics, setAnalytics] = useState<PracticeAnalytics | null>(null);
  const questionLibraryRef = useRef<HTMLElement>(null);

  useEffect(() => {
    Promise.all([practiceAPI.getDashboard(), practiceAPI.getCategories(), practiceAPI.getAnalytics().catch(() => null)])
      .then(([dashboard, categoryResponse, analyticsResponse]) => {
        setSummary(dashboard.data.data);
        setCategories(categoryResponse.data.data);
        if (analyticsResponse?.data?.analytics) setAnalytics(analyticsResponse.data.analytics);
      })
      .catch(() => setError('We could not load your preparation data. Please retry.'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    let cancelled = false;
    const params: Record<string, string | number> = { limit: 20 };
    if (filters.category) params.category = filters.category;
    if (filters.sheet) params.sheet = filters.sheet;
    if (filters.topic) params.topic = filters.topic;
    if (filters.difficulty) params.difficulty = filters.difficulty;
    if (filters.platform) params.platform = filters.platform;
    if (filters.status) params.status = filters.status;
    if (filters.search.trim()) params.search = filters.search.trim();
    if (filters.bookmarked) params.bookmarked = 'true';
    params.page = pagination.page;
    setQuestionsLoading(true);
    setQuestionError('');
    practiceAPI.getQuestions(params)
      .then(({ data }) => { if (!cancelled) { setQuestions(data.data); setPagination(data.pagination); } })
      .catch(() => { if (!cancelled) { setQuestions([]); setQuestionError('Question list failed to load. Please retry.'); } })
      .finally(() => { if (!cancelled) setQuestionsLoading(false); });
    return () => { cancelled = true; };
  }, [filters, pagination.page]);

  const selectedCategory = useMemo(() => categories.find((item) => item.id === filters.category), [categories, filters.category]);
  const setFilter = (key: FilterKey, value: string | boolean) => { setFilters((previous) => ({ ...previous, [key]: value, ...(key === 'category' ? { sheet: '' } : {}) })); setPagination((current) => ({ ...current, page: 1 })); };
  const selectPreparationPath = (categoryId: string) => {
    setFilter('category', categoryId);
    questionLibraryRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const update = async (question: PracticeQuestion, changes: Record<string, string | boolean>) => {
    setSaving((current) => ({ ...current, [question._id]: true }));
    try {
      const { data } = await practiceAPI.updateProgress(question._id, changes);
      setQuestions((current) => current.map((item) => item._id === question._id ? { ...item, progress: data.data } : item));
      const refreshed = await practiceAPI.getDashboard();
      setSummary(refreshed.data.data);
      toast.success('Practice progress saved');
    } catch (err: unknown) {
      toast.error(getApiErrorMessage(err, 'Could not save progress'));
    } finally {
      setSaving((current) => ({ ...current, [question._id]: false }));
    }
  };

  const submitAnswer = async (question: PracticeQuestion) => {
    const selectedAnswer = answers[question._id];
    const isMissing = selectedAnswer === undefined || selectedAnswer === '' || (Array.isArray(selectedAnswer) && selectedAnswer.length === 0);
    if (isMissing) {
      toast.error('Please select or enter an answer first.');
      return;
    }
    try {
      const { data } = await practiceAPI.submitAnswer(question._id, selectedAnswer);
      setFeedback((current) => ({ ...current, [question._id]: data.data }));
      setQuestions((current) => current.map((item) => item._id === question._id ? { ...item, progress: { ...item.progress, status: data.data.progress.status } } : item));
      const refreshed = await practiceAPI.getDashboard(); setSummary(refreshed.data.data);
    } catch (err: unknown) { toast.error(getApiErrorMessage(err, 'Could not check your answer')); }
  };

  const revealAnswer = async (question: PracticeQuestion) => {
    try { const { data } = await practiceAPI.revealAnswer(question._id); setFeedback((current) => ({ ...current, [question._id]: { ...data.data, revealed: true } })); }
    catch (err: unknown) { toast.error(getApiErrorMessage(err, 'Could not reveal the reference answer')); }
  };

  const fetchHint = async (question: PracticeQuestion) => {
    setHintLoading((prev) => ({ ...prev, [question._id]: true }));
    try {
      const { data } = await practiceAPI.getHint(question._id);
      setHints((prev) => ({ ...prev, [question._id]: data.hint }));
    } catch {
      toast.error('Could not load conceptual hint.');
    } finally {
      setHintLoading((prev) => ({ ...prev, [question._id]: false }));
    }
  };

  const clearFilters = () => { setFilters({ category: '', sheet: '', topic: '', difficulty: '', status: '', platform: '', search: '', bookmarked: false }); setPagination((current) => ({ ...current, page: 1 })); };
  const statItems = [
    ['Questions', summary?.total ?? '—'], ['Attempted', summary?.attempted ?? '—'],
    ['Solved', summary?.solved ?? '—'], ['Bookmarked', summary?.bookmarked ?? '—'],
  ];

  return (
    <div className="cp-coding-practice space-y-8 pb-10">
      <section className="relative overflow-hidden rounded-3xl border border-surface-border bg-gradient-to-br from-surface-card via-surface to-surface-elevated p-7 shadow-card md:p-9">
        <div className="absolute -right-16 -top-24 h-72 w-72 rounded-full bg-violet-500/10 blur-3xl" />
        <div className="relative flex flex-col gap-7 md:flex-row md:items-end md:justify-between">
          <div className="max-w-2xl">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-surface-border bg-surface-elevated px-3 py-1 text-xs font-semibold text-ink"><Code2 className="h-3.5 w-3.5" /> Placement preparation</div>
            <h2 className="text-3xl font-display font-bold text-ink md:text-4xl">Make every practice session count.</h2>
            <p className="mt-3 text-sm leading-6 text-ink-muted">Follow structured sheets, practice on trusted platforms, and keep your progress in one place.</p>
          </div>
          <div className="w-full max-w-xs rounded-2xl border border-surface-border bg-surface-card p-4 shadow-sm">
            <div className="flex items-center justify-between text-sm"><span className="text-ink-muted">Overall completion</span><strong className="text-ink">{loading ? '—' : `${summary?.completion || 0}%`}</strong></div>
            <div className="progress-bar mt-3"><div className="progress-fill" style={{ width: `${summary?.completion || 0}%` }} /></div>
            <p className="mt-2 text-xs text-ink-muted">Based on questions you mark as solved</p>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {statItems.map(([label, value]) => <div key={label} className="card p-4 md:p-5"><p className="text-xs text-slate-400">{label}</p><p className="mt-1 text-2xl font-bold text-white">{loading ? '…' : value}</p></div>)}
      </section>

      {analytics && (
        <section className="card p-5 space-y-3" aria-label="DSA mastery and weak topics">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-display font-bold text-white">Adaptive DSA Mastery & Revision</h3>
              <p className="text-xs text-slate-400">
                Solved: {analytics.dsaSolvedCount} (Easy {analytics.byDifficulty?.Easy || 0} · Medium {analytics.byDifficulty?.Medium || 0} · Hard {analytics.byDifficulty?.Hard || 0}) · Needs revision: {analytics.revisionNeededCount}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Verified objective: {analytics.verifiedSolvedCount || 0} · Self-reported: {analytics.selfReportedSolvedCount || 0}
              </p>
            </div>
            {analytics.revisionNeededCount > 0 && (
              <button type="button" onClick={() => setFilter('status', 'revision')} className="btn-secondary text-xs">
                Review {analytics.revisionNeededCount} Due Item(s)
              </button>
            )}
          </div>
          {(analytics.weakTopics?.length || 0) > 0 && (
            <div className="flex flex-wrap gap-2">
              {analytics.weakTopics?.map((t) => (
                <button key={`${t.domain}-${t.topic}`} type="button" onClick={() => setFilter('topic', t.topic)} className="badge badge-warning">
                  {t.topic} · {t.masteryScore}% ({t.recommendedDifficulty})
                </button>
              ))}
            </div>
          )}
          {(analytics.similarProblems?.length || 0) > 0 && (
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {analytics.similarProblems?.map((problem) => (
                <button
                  key={problem._id}
                  type="button"
                  onClick={() => setFilter('topic', problem.topic || '')}
                  className="rounded-lg border border-surface-border p-3 text-left text-xs text-slate-300 hover:border-brand-500/50"
                >
                  <span className="font-medium text-white">{problem.title}</span>
                  <span className="block mt-1 text-slate-500">{problem.difficulty} · {problem.topic || 'Related topic'}</span>
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      <section>
        <div className="mb-4 flex items-end justify-between gap-3"><div><h3 className="text-xl font-display font-bold text-white">Preparation paths</h3><p className="mt-1 text-sm text-slate-400">Choose a subject to explore its ordered sheets.</p></div></div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {categories.map((category) => <button key={category.id} type="button" aria-pressed={filters.category === category.id} onClick={() => selectPreparationPath(category.id)} className={`card p-5 text-left transition hover:border-brand-500/50 ${filters.category === category.id ? 'border-brand-500/60 bg-brand-600/10' : ''}`}>
            <div className="flex items-start justify-between gap-3"><div className="rounded-xl bg-brand-500/10 p-2.5 text-brand-300"><Code2 className="h-5 w-5" /></div><span className="text-xs text-slate-500">{category.sheetCount} sheets</span></div>
            <h4 className="mt-4 font-semibold text-white">{category.name}</h4><p className="mt-1 min-h-10 text-xs leading-5 text-slate-400">{category.description}</p>
            <div className="mt-4 flex items-center justify-between text-xs"><span className="text-slate-400">{category.completed}/{category.total} solved</span><span className="font-semibold text-brand-300">{category.progress}%</span></div>
            <div className="progress-bar mt-2 h-1.5"><div className="progress-fill" style={{ width: `${category.progress}%` }} /></div>
          </button>)}
        </div>
      </section>

      <section ref={questionLibraryRef} id="question-library" className="card scroll-mt-24 overflow-hidden">
        <div className="border-b border-surface-border p-5 md:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="text-xl font-display font-bold text-white">Question library</h3><p className="mt-1 text-sm text-slate-400">Practice authored questions here or open a trusted external destination.</p></div>
            <button onClick={() => setFilter('bookmarked', !filters.bookmarked)} className={`btn-secondary !px-3 !py-2 ${filters.bookmarked ? '!border-amber-500/40 !text-amber-200' : ''}`}><Bookmark className="h-4 w-4" /> Bookmarks</button></div>
          <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <label className="relative sm:col-span-2"><Search className="absolute left-3 top-3 h-4 w-4 text-slate-500" /><input aria-label="Search questions" value={filters.search} onChange={(event) => setFilter('search', event.target.value)} placeholder="Search title, topic, or tag" className="form-input !py-2.5 !pl-9" /></label>
            <select aria-label="Filter category" className="form-select !py-2.5" value={filters.category} onChange={(event) => { setFilter('category', event.target.value); setPagination((current) => ({ ...current, page: 1 })); }}><option value="">All categories</option>{categories.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
            <select aria-label="Filter sheet" className="form-select !py-2.5" value={filters.sheet} onChange={(event) => setFilter('sheet', event.target.value)} disabled={!selectedCategory}><option value="">All sheets</option>{(selectedCategory?.sheets || []).map((item) => <option key={item.title}>{item.title}</option>)}</select>
            <select aria-label="Filter difficulty" className="form-select !py-2.5" value={filters.difficulty} onChange={(event) => setFilter('difficulty', event.target.value)}><option value="">Any difficulty</option>{['Easy', 'Medium', 'Hard'].map((item) => <option key={item}>{item}</option>)}</select>
            <input aria-label="Filter topic" className="form-input !py-2.5" value={filters.topic} onChange={(event) => setFilter('topic', event.target.value)} placeholder="Topic" />
            <input aria-label="Filter platform" className="form-input !py-2.5" value={filters.platform} onChange={(event) => setFilter('platform', event.target.value)} placeholder="Platform" />
            <select aria-label="Filter status" className="form-select !py-2.5" value={filters.status} onChange={(event) => setFilter('status', event.target.value)}><option value="">Any status</option>{Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
            <button className="btn-ghost justify-start !px-2" onClick={clearFilters}><RotateCcw className="h-4 w-4" /> Clear filters</button>
          </div>
        </div>
        {questionError && <div role="alert" className="m-5 rounded-xl border border-rose-500/20 bg-rose-500/10 p-4 text-sm text-rose-200">{questionError} <button className="ml-2 underline" onClick={() => setFilters((current) => ({ ...current }))}>Retry</button></div>}
        {!questionError && error && <div role="alert" className="m-5 rounded-xl border border-rose-500/20 bg-rose-500/10 p-4 text-sm text-rose-200">{error} <button className="ml-2 underline" onClick={() => window.location.reload()}>Retry</button></div>}
        <div className="divide-y divide-surface-border">
          {questions.map((question) => <article key={question._id} className="flex flex-col gap-4 p-5 md:flex-row md:items-center md:justify-between md:px-6">
            <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h4 className="font-semibold text-white">{question.title}</h4><span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${difficultyStyle[question.difficulty]}`}>{question.difficulty}</span></div>
              <p className="mt-1 text-xs text-slate-400">{question.sheet} <ChevronRight className="inline h-3 w-3" /> {question.topic} <span className="px-1 text-slate-600">·</span> {question.mode === 'INTERNAL' ? 'HirePulseAI practice' : question.destinations?.[0]?.platform || 'Destination unavailable'}</p>
              {question.mode === 'INTERNAL' && <div className="mt-4 max-w-3xl rounded-xl border border-surface-border bg-black/10 p-4">
                <p className="whitespace-pre-wrap text-sm leading-6 text-slate-200">{question.content}</p>
                {['single_choice', 'multiple_choice'].includes(question.practiceType) && <div className="mt-3 space-y-2">{question.options?.map((option) => <label key={option.id} className="flex cursor-pointer items-start gap-2 text-sm text-slate-300"><input type={question.practiceType === 'multiple_choice' ? 'checkbox' : 'radio'} name={`answer-${question._id}`} checked={question.practiceType === 'multiple_choice' ? Array.isArray(answers[question._id]) && answers[question._id].includes(option.id) : answers[question._id] === option.id} onChange={(event) => setAnswers((current) => { const selected = current[question._id]; return { ...current, [question._id]: question.practiceType === 'multiple_choice' ? event.target.checked ? [...(Array.isArray(selected) ? selected : []), option.id] : (Array.isArray(selected) ? selected : []).filter((id) => id !== option.id) : option.id }; })} />{option.text}</label>)}</div>}
                {question.practiceType === 'numeric' && <input aria-label={`Your numerical answer for ${question.title}`} type="number" step="any" value={answers[question._id] || ''} onChange={(event) => setAnswers((current) => ({ ...current, [question._id]: event.target.value }))} className="form-input mt-3 max-w-xs !py-2" placeholder="Enter your answer" />}
                {question.practiceType === 'conceptual' && <button className="btn-secondary mt-3 !px-3 !py-2 text-xs" onClick={() => revealAnswer(question)}>Reveal reference answer</button>}
                {['single_choice', 'multiple_choice', 'numeric'].includes(question.practiceType) && <button className="btn-primary mt-3 !px-3 !py-2 text-xs" onClick={() => submitAnswer(question)}>Check answer</button>}
                {feedback[question._id] && <div className="mt-3 rounded-lg bg-white/5 p-3 text-sm text-slate-300"><p className={feedback[question._id].correct ? 'text-emerald-300' : 'text-amber-300'}>{feedback[question._id].revealed ? 'Reference answer' : feedback[question._id].correct ? 'Correct' : `Not quite. Answer: ${question.options?.find((option) => option.id === feedback[question._id].answer)?.text || feedback[question._id].answer}`}</p><p className="mt-1 whitespace-pre-wrap">{feedback[question._id].referenceAnswer || feedback[question._id].explanation}</p>{feedback[question._id].revealed && <div className="mt-3 flex flex-wrap gap-2">{[['confident', 'I understand'], ['unsure', 'Still unsure'], ['needs_review', 'Review later']].map(([value, label]) => <button key={value} className="btn-secondary !px-3 !py-2 text-xs" onClick={() => update(question, { selfAssessment: value })}>{label}</button>)}</div>}</div>}
              </div>}
              <textarea aria-label={`Personal notes for ${question.title}`} defaultValue={question.progress.notes} onBlur={(event) => { if (event.target.value !== question.progress.notes) update(question, { notes: event.target.value }); }} placeholder="Add a private note…" className="form-input mt-2 max-w-lg !min-h-0 !py-2 text-xs" maxLength={5000} />
              <div className="mt-2 grid sm:grid-cols-3 gap-2 max-w-2xl">
                <input aria-label={`Approach notes for ${question.title}`} defaultValue={question.progress.approachNotes || ''} onBlur={(event) => { if (event.target.value !== (question.progress.approachNotes || '')) update(question, { approachNotes: event.target.value }); }} placeholder="Approach / pattern..." className="form-input !min-h-0 !py-1.5 text-xs" maxLength={5000} />
                <input aria-label={`Time complexity for ${question.title}`} defaultValue={question.progress.timeComplexity || ''} onBlur={(event) => { if (event.target.value !== (question.progress.timeComplexity || '')) update(question, { timeComplexity: event.target.value }); }} placeholder="Time (e.g. O(N))" className="form-input !min-h-0 !py-1.5 text-xs" maxLength={100} />
                <input aria-label={`Space complexity for ${question.title}`} defaultValue={question.progress.spaceComplexity || ''} onBlur={(event) => { if (event.target.value !== (question.progress.spaceComplexity || '')) update(question, { spaceComplexity: event.target.value }); }} placeholder="Space (e.g. O(1))" className="form-input !min-h-0 !py-1.5 text-xs" maxLength={100} />
              </div>
              {hints[question._id] && (
                <div className="mt-2 max-w-2xl rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs space-y-1">
                  <p className="font-semibold text-amber-300">Conceptual Hint</p>
                  <p className="text-slate-200">{hints[question._id]?.intuition}</p>
                  {(hints[question._id]?.approachSteps?.length || 0) > 0 && (
                    <ul className="list-disc pl-4 text-slate-300">{hints[question._id]?.approachSteps?.map((step, i) => <li key={i}>{step}</li>)}</ul>
                  )}
                  {hints[question._id]?.targetComplexity && <p className="text-slate-400">Target: {hints[question._id]?.targetComplexity}</p>}
                </div>
              )}
              <div className="mt-2 flex flex-wrap items-center gap-2"><span className="badge-slate !py-0.5">{statusLabels[question.progress.status || 'not_started']}</span>{question.tags?.slice(0, 3).map((tag) => <span key={tag} className="text-[11px] text-slate-500">#{tag}</span>)}</div>
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <button type="button" disabled={hintLoading[question._id]} onClick={() => fetchHint(question)} className="btn-secondary !px-2.5 !py-2 !text-xs" title="Get AI conceptual hint">
                <Lightbulb className="h-3.5 w-3.5 text-amber-400" /> {hintLoading[question._id] ? 'Hint...' : 'AI Hint'}
              </button>
              {question.destinations?.filter((item) => { try { return new URL(item.url).protocol === 'https:'; } catch { return false; } }).map((destination) => <a key={destination.url} href={destination.url} target="_blank" rel="noopener noreferrer" className="btn-primary !px-3 !py-2 !text-xs">Practice <ArrowUpRight className="h-3.5 w-3.5" /></a>)}
              {question.mode !== 'INTERNAL' && <select aria-label={`Set status for ${question.title}`} className="form-select !w-auto !py-2 !text-xs" value={question.progress.status} disabled={saving[question._id]} onChange={(event) => update(question, { status: event.target.value })}>{Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>}
              <button title={question.progress.bookmarked ? 'Remove bookmark' : 'Bookmark question'} aria-label={question.progress.bookmarked ? 'Remove bookmark' : 'Bookmark question'} disabled={saving[question._id]} onClick={() => update(question, { bookmarked: !question.progress.bookmarked })} className="rounded-lg border border-surface-border p-2 text-amber-300 hover:bg-surface-hover">{question.progress.bookmarked ? <BookmarkCheck className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}</button>
              {question.progress.status === 'solved' && <Check aria-label="Solved" className="h-4 w-4 text-emerald-300" />}
            </div>
          </article>)}
          {!questions.length && !questionError && <div className="px-6 py-14 text-center">{questionsLoading ? <LoaderCircle className="mx-auto h-6 w-6 animate-spin text-brand-300" /> : <><Code2 className="mx-auto h-8 w-8 text-slate-600" /><h4 className="mt-3 font-semibold text-white">No published questions here yet</h4><p className="mt-1 text-sm text-slate-400">Choose another subject or clear filters. New practice questions can be added through the seed catalog.</p></>}</div>}
        </div>
        {!questionError && pagination.pages > 1 && <div className="flex items-center justify-between border-t border-surface-border px-5 py-4 text-sm text-slate-400"><span>{pagination.total} questions · page {pagination.page} of {pagination.pages}</span><div className="flex gap-2"><button className="btn-secondary !px-3 !py-2" disabled={pagination.page <= 1 || questionsLoading} onClick={() => setPagination((current) => ({ ...current, page: current.page - 1 }))}>Previous</button><button className="btn-secondary !px-3 !py-2" disabled={pagination.page >= pagination.pages || questionsLoading} onClick={() => setPagination((current) => ({ ...current, page: current.page + 1 }))}>Next</button></div></div>}
      </section>
      {summary?.resume && <div className="text-xs text-slate-500">Last active: {summary.resume.title}</div>}
    </div>
  );
}
