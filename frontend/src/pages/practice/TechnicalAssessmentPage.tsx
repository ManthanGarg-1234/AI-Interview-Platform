import { useCallback, useEffect, useState } from 'react';
import { Clock, CheckCircle2, XCircle, Play, History, Award } from 'lucide-react';
import toast from 'react-hot-toast';
import { assessmentAPI } from '@/services/api';
import { PageHeader, SkeletonBlock } from '@/components/ui';

type Difficulty = 'Beginner' | 'Intermediate' | 'Advanced';

const isDifficulty = (value: string): value is Difficulty =>
  value === 'Beginner' || value === 'Intermediate' || value === 'Advanced';

interface AssessmentSubject {
  subject: string;
  topics?: string[];
  attempts: number;
  latestAccuracy: number | null;
  averageAccuracy: number | null;
}

interface AssessmentQuestion {
  index: number;
  topic: string;
  difficulty: Difficulty;
  questionText: string;
  options: string[];
}

interface AssessmentHistory {
  _id: string;
  subject: string;
  difficulty: Difficulty;
  weakTopics?: string[];
  accuracy: number;
  completedAt: string;
}

interface ActiveAssessment {
  _id: string;
  subject: string;
  difficulty: Difficulty;
  durationMinutes?: number;
  questions: AssessmentQuestion[];
}

interface AssessmentResult {
  subject: string;
  accuracy: number;
  correctCount: number;
  totalQuestions: number;
  weakTopics?: string[];
  review: Array<{
    questionIndex: number;
    isCorrect: boolean;
    questionText: string;
    options: string[];
    correctIndex: number;
    explanation: string;
  }>;
}

const errorMessage = (error: unknown, fallback: string): string => {
  if (typeof error !== 'object' || error === null || !('response' in error)) return fallback;
  const { response } = error;
  if (typeof response !== 'object' || response === null || !('data' in response)) return fallback;
  const { data } = response;
  if (
    typeof data === 'object' &&
    data !== null &&
    'message' in data &&
    typeof data.message === 'string'
  ) {
    return data.message;
  }
  return fallback;
};

export default function TechnicalAssessmentPage() {
  const [subjects, setSubjects] = useState<AssessmentSubject[]>([]);
  const [history, setHistory] = useState<AssessmentHistory[]>([]);
  const [loading, setLoading] = useState(true);
  const [difficulty, setDifficulty] = useState<Difficulty>('Intermediate');
  const [configSubject, setConfigSubject] = useState<AssessmentSubject | null>(null);
  const [selectedTopics, setSelectedTopics] = useState<string[]>([]);
  const [questionCount, setQuestionCount] = useState(4);
  const [active, setActive] = useState<ActiveAssessment | null>(null);
  const [selected, setSelected] = useState<Record<number, number>>({});
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<AssessmentResult | null>(null);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const [subRes, histRes] = await Promise.all([
        assessmentAPI.getSubjects(),
        assessmentAPI.getHistory(),
      ]);
      setSubjects(subRes.data.subjects || []);
      setHistory(histRes.data.assessments || []);
    } catch {
      toast.error('Could not load technical assessments.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadOverview(); }, [loadOverview]);

  useEffect(() => {
    if (!active || secondsLeft <= 0) return undefined;
    const timer = setInterval(() => {
      setSecondsLeft((s) => Math.max(0, s - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [active, secondsLeft]);

  const openConfiguration = (subject: AssessmentSubject) => {
    setConfigSubject(subject);
    setSelectedTopics([]);
    setQuestionCount(4);
  };

  const toggleTopic = (topic: string) => {
    setSelectedTopics((current) => (
      current.includes(topic)
        ? current.filter((item) => item !== topic)
        : [...current, topic]
    ));
  };

  const handleStart = async () => {
    if (!configSubject) return;
    setResult(null);
    try {
      const { data } = await assessmentAPI.start({
        subject: configSubject.subject,
        difficulty,
        topics: selectedTopics,
        questionCount,
      });
      setActive(data.assessment);
      setConfigSubject(null);
      setSelected({});
      setSecondsLeft((data.assessment.durationMinutes || questionCount * 2) * 60);
    } catch (error) {
      toast.error(errorMessage(error, 'Could not start assessment.'));
    }
  };

  const handleSubmit = async () => {
    if (!active || submitting) return;
    setSubmitting(true);
    try {
      const answers = (active.questions || []).map((q) => ({
        questionIndex: q.index,
        selectedIndex: selected[q.index] ?? null,
      }));
      const { data } = await assessmentAPI.submit(active._id, answers);
      setResult(data.result);
      setActive(null);
      loadOverview();
      toast.success(`Assessment scored: ${data.result.accuracy}%`);
    } catch (error) {
      toast.error(errorMessage(error, 'Could not submit assessment.'));
    } finally {
      setSubmitting(false);
    }
  };

  const formatTimer = (sec: number) => `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <PageHeader
          eyebrow="Core CS & Systems"
          title="Technical Knowledge Assessments"
          description="Timed topic-wise quizzes across DBMS, OS, Computer Networks, OOP, SQL, and System Design."
        />
        {!active && !configSubject && (
          <label className="flex items-center gap-2 text-xs">
            <span className="text-slate-400">Default difficulty:</span>
            <select className="form-select !py-2 text-xs" value={difficulty} onChange={(e) => {
              if (isDifficulty(e.target.value)) setDifficulty(e.target.value);
            }}>
              {['Beginner', 'Intermediate', 'Advanced'].map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
          </label>
        )}
      </div>

      {configSubject && !active && (
        <section className="card p-5 space-y-4" aria-label={`${configSubject.subject} assessment setup`}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold text-white">Configure {configSubject.subject}</h2>
              <p className="text-xs text-slate-400">Choose topics, level, and question quantity before starting.</p>
            </div>
            <button type="button" className="btn-secondary text-xs" onClick={() => setConfigSubject(null)}>Cancel</button>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <label className="space-y-1">
              <span className="form-label">Difficulty level</span>
              <select className="form-select" value={difficulty} onChange={(e) => {
                if (isDifficulty(e.target.value)) setDifficulty(e.target.value);
              }}>
                {['Beginner', 'Intermediate', 'Advanced'].map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
            </label>
            <label className="space-y-1">
              <span className="form-label">Question quantity</span>
              <select className="form-select" value={questionCount} onChange={(e) => setQuestionCount(Number(e.target.value))}>
                {[4, 6, 8].map((count) => <option key={count} value={count}>{count} questions</option>)}
              </select>
            </label>
          </div>

          <fieldset className="space-y-2">
            <legend className="form-label">Topics</legend>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={`btn-secondary text-xs ${selectedTopics.length === 0 ? 'border-brand-500 text-brand-300' : ''}`} onClick={() => setSelectedTopics([])}>
                All topics
              </button>
              {(configSubject.topics || []).map((topic) => (
                <button
                  type="button"
                  key={topic}
                  className={`btn-secondary text-xs ${selectedTopics.includes(topic) ? 'border-brand-500 text-brand-300' : ''}`}
                  aria-pressed={selectedTopics.includes(topic)}
                  onClick={() => toggleTopic(topic)}
                >
                  {topic}
                </button>
              ))}
            </div>
            <p className="text-xs text-slate-500">
              {selectedTopics.length
                ? `${selectedTopics.length} topic(s) selected. Fresh questions are generated when the static topic pool is too small.`
                : 'Questions will cover every topic in this subject.'}
            </p>
          </fieldset>

          <div className="flex justify-end">
            <button type="button" onClick={handleStart} className="btn-primary text-xs">
              <Play className="w-3.5 h-3.5" /> Start {questionCount}-question assessment
            </button>
          </div>
        </section>
      )}

      {/* Active Timed Assessment */}
      {active && (
        <section className="card p-6 space-y-5" aria-label="Active technical assessment">
          <div className="flex items-center justify-between gap-3 border-b border-surface-border pb-4">
            <div>
              <h2 className="text-lg font-display font-bold text-white">{active.subject} Assessment</h2>
              <p className="text-xs text-slate-400">{active.difficulty} • {active.questions.length} questions</p>
            </div>
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-surface-elevated border border-surface-border text-sm font-mono text-white">
              <Clock className="w-4 h-4 text-brand-400" />
              {formatTimer(secondsLeft)}
            </div>
          </div>

          <div className="space-y-5">
            {active.questions.map((q) => (
              <div key={q.index} className="p-4 rounded-xl bg-surface border border-surface-border space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-brand-400">Q{q.index + 1} · {q.topic}</span>
                  <span className="badge badge-slate text-xs">{q.difficulty}</span>
                </div>
                <p className="text-sm font-medium text-white">{q.questionText}</p>
                <div className="space-y-2">
                  {q.options.map((opt, optIdx) => (
                    <label key={optIdx} className="flex items-center gap-2.5 text-sm text-slate-300 cursor-pointer">
                      <input
                        type="radio"
                        name={`q-${q.index}`}
                        checked={selected[q.index] === optIdx}
                        onChange={() => setSelected((prev) => ({ ...prev, [q.index]: optIdx }))}
                      />
                      <span>{opt}</span>
                    </label>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => setActive(null)} className="btn-secondary">Cancel</button>
            <button type="button" onClick={handleSubmit} disabled={submitting} className="btn-primary">
              {submitting ? 'Grading...' : 'Submit Assessment'}
            </button>
          </div>
        </section>
      )}

      {/* Graded Result */}
      {result && (
        <section className="card p-6 space-y-4 border border-brand-500/30" aria-label="Assessment results">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-display font-bold text-white flex items-center gap-2">
                <Award className="w-5 h-5 text-brand-400" /> {result.subject} Result: {result.accuracy}%
              </h2>
              <p className="text-xs text-slate-400">
                {result.correctCount} of {result.totalQuestions} correct
                {result.weakTopics && result.weakTopics.length > 0 && ` • Weak topics flagged: ${result.weakTopics.join(', ')}`}
              </p>
            </div>
            <button type="button" onClick={() => setResult(null)} className="btn-secondary text-xs">Close Review</button>
          </div>
          <div className="space-y-3">
            {result.review.map((item) => (
              <div key={item.questionIndex} className="p-4 rounded-xl bg-surface border border-surface-border space-y-2 text-xs">
                <p className="font-semibold text-white flex items-center gap-2">
                  {item.isCorrect ? <CheckCircle2 className="w-4 h-4 text-emerald-400" /> : <XCircle className="w-4 h-4 text-rose-400" />}
                  {item.questionText}
                </p>
                <p className="text-slate-300">
                  Correct answer: <strong>{item.options[item.correctIndex]}</strong>
                </p>
                <p className="text-slate-400">{item.explanation}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Subject Cards */}
      {!active && !configSubject && (
        loading ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[0, 1, 2, 3, 4, 5].map((i) => <SkeletonBlock key={i} className="h-36" />)}
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {subjects.map((s) => (
              <div key={s.subject} className="card p-5 flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-semibold text-white">{s.subject}</h3>
                    {s.latestAccuracy != null && <span className="badge badge-brand">{s.latestAccuracy}%</span>}
                  </div>
                  <p className="text-xs text-slate-400 mt-1">
                    {s.attempts > 0 ? `${s.attempts} attempt(s) · Avg ${s.averageAccuracy}%` : 'Not attempted yet'}
                  </p>
                </div>
                <p className="text-xs text-slate-500">{(s.topics || []).slice(0, 3).join(' • ')}</p>
                <button type="button" onClick={() => openConfiguration(s)} className="btn-primary text-xs justify-center">
                  <Play className="w-3.5 h-3.5" /> Configure & Start
                </button>
              </div>
            ))}
          </div>
        )
      )}

      {/* History */}
      {history.length > 0 && !active && (
        <section className="card p-5 space-y-3">
          <h2 className="text-base font-semibold text-white flex items-center gap-2">
            <History className="w-4 h-4 text-brand-400" /> Recent Assessment History
          </h2>
          <div className="space-y-2">
            {history.slice(0, 8).map((h) => (
              <div key={h._id} className="p-3 rounded-lg bg-surface border border-surface-border flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <span className="font-medium text-white">{h.subject}</span>
                  <span className="text-slate-400 ml-2">({h.difficulty})</span>
                  {h.weakTopics && h.weakTopics.length > 0 && (
                    <span className="text-amber-400 ml-2">Weak: {h.weakTopics.join(', ')}</span>
                  )}
                </div>
                <div className="flex items-center gap-3">
                  <span className="badge badge-brand">{h.accuracy}%</span>
                  <span className="text-slate-500">{new Date(h.completedAt).toLocaleDateString()}</span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
