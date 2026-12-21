import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import {
  Briefcase, FileText, Sliders, Sparkles,
  Loader2, ChevronRight, ChevronLeft, Check
} from 'lucide-react';
import { interviewAPI, resumeAPI, userAPI } from '@/services/api';
import toast from 'react-hot-toast';
import { useEffect } from 'react';
import { PageHeader } from '@/components/ui';
import { getApiErrorMessage } from '@/lib/apiError';
import type { Variants } from 'framer-motion';
import type { SubmitHandler } from 'react-hook-form';

interface InterviewFormData {
  jobTitle: string;
  company: string;
  jobDescription: string;
  numberOfQuestions: number;
}

interface Resume {
  _id: string;
  originalName: string;
  parseStatus: string;
  isDefault: boolean;
  createdAt: string;
  parsedData?: { role?: string } | null;
}

const STEPS = ['Job Details', 'Preferences', 'Resume', 'Review'];

const STEP_TRANSITION_VARIANTS: Variants = {
  enter: (direction: number) => ({ opacity: 0, x: direction * 16 }),
  center: { opacity: 1, x: 0 },
  exit: (direction: number) => ({ opacity: 0, x: direction * -12 }),
};

const EXPERIENCE_LEVELS = [
  { value: 'entry',     label: 'Entry Level',  sub: '0–2 years' },
  { value: 'mid',       label: 'Mid Level',    sub: '3–5 years' },
  { value: 'senior',    label: 'Senior',       sub: '5–8 years' },
  { value: 'lead',      label: 'Lead / Staff', sub: '8+ years'  },
  { value: 'executive', label: 'Executive',    sub: 'C-Suite'   },
];

const QUESTION_TYPES = [
  { value: 'technical',   label: 'Technical',     color: 'brand' },
  { value: 'behavioral',  label: 'Behavioral',    color: 'violet' },
  { value: 'situational', label: 'Situational',   color: 'emerald' },
  { value: 'hr',          label: 'HR',            color: 'amber' },
  { value: 'culture_fit', label: 'Culture Fit',   color: 'rose' },
];

const INTERVIEW_MODES = [
  { value: 'standard', label: 'Standard', sub: 'Balanced pacing & depth' },
  { value: 'deep_dive', label: 'Deep Dive', sub: 'Architecture & edge cases' },
  { value: 'rapid_fire', label: 'Rapid Fire', sub: 'Concise recall & breadth' },
  { value: 'panel', label: 'Panel', sub: 'Multi-angle assessment' },
];

const INTERVIEWER_PERSONALITIES = [
  { value: 'balanced', label: 'Balanced', sub: 'Objective & clear' },
  { value: 'friendly_mentor', label: 'Friendly Mentor', sub: 'Supportive & encouraging' },
  { value: 'strict_faang', label: 'Strict FAANG', sub: 'High-bar & rigorous' },
  { value: 'pragmatic_lead', label: 'Pragmatic Lead', sub: 'Production-focused' },
];

export default function NewInterviewPage() {
  const reducedMotion = useReducedMotion();
  const navigate = useNavigate();
  const [creationRequestId, setCreationRequestId] = useState(() => {
    try {
      const savedId = sessionStorage.getItem('cp-interview-creation-request');
      if (savedId) return savedId;
      const newId = crypto.randomUUID();
      sessionStorage.setItem('cp-interview-creation-request', newId);
      return newId;
    } catch {
      return crypto.randomUUID();
    }
  });
  const [step, setStep] = useState(0);
  const [stepDirection, setStepDirection] = useState(1);
  const [resumes, setResumes] = useState<Resume[]>([]);
  const [selectedResume, setSelectedResume] = useState<string | null>(null);
  const [selectedTypes, setSelectedTypes] = useState<string[]>(['technical', 'behavioral']);
  const [experienceLevel, setExperienceLevel] = useState('mid');
  const [difficulty, setDifficulty] = useState('intermediate');
  const [interviewMode, setInterviewMode] = useState('standard');
  const [interviewerPersonality, setInterviewerPersonality] = useState('balanced');
  const [adaptiveDifficultyEnabled, setAdaptiveDifficultyEnabled] = useState(true);
  const [durationMinutes, setDurationMinutes] = useState(30);
  const [interviewLanguage, setInterviewLanguage] = useState('English');
  const [explanationLanguage, setExplanationLanguage] = useState('English');
  const [createdInterviewId, setCreatedInterviewId] = useState<string | null>(null);
  const [generationError, setGenerationError] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);

  const { register, handleSubmit, watch, formState: { errors } } = useForm<InterviewFormData>({
    defaultValues: { numberOfQuestions: 10 }
  });

  const jobTitle = watch('jobTitle');
  const jobDescription = watch('jobDescription');
  const company = watch('company');
  const numberOfQuestions = watch('numberOfQuestions');

  const rotateCreationRequestId = () => {
    const nextRequestId = crypto.randomUUID();
    setCreationRequestId(nextRequestId);
    try {
      sessionStorage.setItem('cp-interview-creation-request', nextRequestId);
      sessionStorage.removeItem('cp-interview-creation-form');
    } catch { /* session storage is optional */ }
  };

  useEffect(() => {
    Promise.all([resumeAPI.getAll(), userAPI.getProfile()]).then(([resumeData, profileData]) => {
      setResumes(resumeData.data.resumes || []);
      const prefs = profileData.data.user?.languagePreferences || {};
      setInterviewLanguage(prefs.interviewLanguage || 'English');
      setExplanationLanguage(prefs.explanationLanguage || 'English');
    });
  }, []);

  const toggleType = (type: string) => {
    setSelectedTypes((prev) =>
      prev.includes(type)
        ? prev.length > 1 ? prev.filter((t) => t !== type) : prev
        : [...prev, type]
    );
  };

  const onSubmit: SubmitHandler<InterviewFormData> = async (formData) => {
    if (isCreating || isGenerating) return;
    setIsCreating(true);
    setGenerationError('');
    try {
      await userAPI.updateLanguagePreferences({ interviewLanguage, explanationLanguage }).catch(() => {});
      let interviewId = createdInterviewId;
      if (!interviewId) {
        const createPayload = {
          ...formData,
          experienceLevel,
          questionTypes: selectedTypes,
          resumeId: selectedResume,
          difficulty, interviewMode, interviewerPersonality, adaptiveDifficultyEnabled,
          durationMinutes, interviewLanguage, explanationLanguage,
        };
        let requestId = creationRequestId;
        try {
          const currentForm = JSON.stringify(createPayload);
          const previousForm = sessionStorage.getItem('cp-interview-creation-form');
          if (previousForm && previousForm !== currentForm) {
            requestId = crypto.randomUUID();
            setCreationRequestId(requestId);
            sessionStorage.setItem('cp-interview-creation-request', requestId);
          }
          sessionStorage.setItem('cp-interview-creation-form', currentForm);
        } catch { /* the backend request still works without session storage */ }
        const { data: createData } = await interviewAPI.create({ ...createPayload, creationRequestId: requestId });
        interviewId = createData.interview._id;
        setCreatedInterviewId(interviewId);
        if (createData.interview.generationStatus === 'generated' || createData.interview.questions?.length) {
          setCreatedInterviewId(null);
          rotateCreationRequestId();
          navigate(`/interviews/${interviewId}/session`);
          return;
        }
      }

      setIsGenerating(true);
      toast.loading('AI is generating your questions...', { id: 'gen' });

      await interviewAPI.generateQuestions(interviewId);

      setCreatedInterviewId(null);
      rotateCreationRequestId();
      toast.success('Questions are ready. Your interview is starting.', { id: 'gen' });
      navigate(`/interviews/${interviewId}/session`);
    } catch (err) {
      const message = getApiErrorMessage(err, 'Interview setup failed. Please try again.');
      setGenerationError(message);
      toast.error(message, { id: 'gen' });
    } finally {
      setIsCreating(false);
      setIsGenerating(false);
    }
  };

  const canProceed = () => {
    if (step === 0) return jobTitle?.trim().length > 0 && jobDescription?.trim().length >= 50;
    return true;
  };

  return (
    <div className="cp-interview-setup max-w-2xl mx-auto animate-fade-in">
      <PageHeader className="mb-7" eyebrow="Interview practice" title="Build an interview" description="Set the role, interview style, and resume context for your next practice session." />
      {/* Step indicator */}
      <nav aria-label="Interview setup progress">
        <ol className="cp-setup-steps flex items-center gap-2 mb-8">
        {STEPS.map((label, i) => (
          <li key={label} aria-current={i === step ? 'step' : undefined} aria-label={`${label}, ${i === step ? 'current step' : i < step ? 'completed' : 'upcoming'}`} className="flex items-center gap-2 flex-1">
            <div className={`cp-setup-step-indicator flex items-center justify-center w-8 h-8 rounded-full text-xs font-bold transition-all duration-300
              ${i < step ? 'bg-emerald-500 text-white' : i === step ? 'bg-brand-500 text-white shadow-glow' : 'bg-surface-border text-slate-500'}`}>
              {i < step ? <Check className="w-4 h-4" /> : i + 1}
            </div>
            <span className={`cp-setup-step-label text-xs font-medium hidden sm:block ${i === step ? 'text-white' : 'text-slate-500'}`}>{label}</span>
            {i < STEPS.length - 1 && (
              <div className={`flex-1 h-0.5 rounded-full ${i < step ? 'bg-emerald-500' : 'bg-surface-border'}`} />
            )}
          </li>
        ))}
        </ol>
      </nav>

      <form onSubmit={handleSubmit(onSubmit)}>
        <AnimatePresence mode="wait" custom={stepDirection}>
          {/* ── Step 0: Job Details ──────────────────────── */}
          {step === 0 && (
            <motion.div key="step0"
              custom={stepDirection} variants={STEP_TRANSITION_VARIANTS}
              initial={reducedMotion ? false : 'enter'} animate="center" exit={reducedMotion ? undefined : 'exit'}
              transition={{ duration: reducedMotion ? 0 : 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="card cp-setup-panel cp-setup-panel-job p-8 space-y-5"
            >
              <div className="flex items-center gap-3 mb-2">
                <div className="p-2 bg-brand-600/20 rounded-xl"><Briefcase className="w-5 h-5 text-brand-400" /></div>
                <h3 className="text-xl font-display font-bold text-white">Job Details</h3>
              </div>

              <div>
                <label htmlFor="job-title" className="form-label">Job Title *</label>
                <input id="job-title" aria-invalid={Boolean(errors.jobTitle)} aria-describedby={errors.jobTitle ? 'job-title-error' : undefined} type="text" className="form-input" placeholder="e.g. Senior React Developer"
                  {...register('jobTitle', { required: 'Job title is required' })} />
                {errors.jobTitle && <p id="job-title-error" className="form-error" role="alert">{errors.jobTitle.message}</p>}
              </div>

              <div>
                <label htmlFor="company" className="form-label">Company (optional)</label>
                <input id="company" type="text" className="form-input" placeholder="e.g. Google, Microsoft..."
                  {...register('company')} />
              </div>

              <div>
                <label htmlFor="job-description" className="form-label">
                  Job Description *
                  <span className="text-slate-500 font-normal ml-2 text-xs">
                    (min. 50 chars — {jobDescription?.length ?? 0}/5000)
                  </span>
                </label>
                <textarea id="job-description" aria-invalid={Boolean(errors.jobDescription)} aria-describedby={errors.jobDescription ? 'job-description-error' : undefined} maxLength={5000} className="form-textarea h-40" placeholder="Paste the full job description here. The more detail, the better the questions..."
                  {...register('jobDescription', {
                    required: 'Job description is required',
                    minLength: { value: 50, message: 'Please provide at least 50 characters' },
                  })}
                />
                {errors.jobDescription && <p id="job-description-error" className="form-error" role="alert">{errors.jobDescription.message}</p>}
              </div>
            </motion.div>
          )}

          {/* ── Step 1: Preferences ──────────────────────── */}
          {step === 1 && (
            <motion.div key="step1"
              custom={stepDirection} variants={STEP_TRANSITION_VARIANTS}
              initial={reducedMotion ? false : 'enter'} animate="center" exit={reducedMotion ? undefined : 'exit'}
              transition={{ duration: reducedMotion ? 0 : 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="card cp-setup-panel cp-setup-panel-preferences p-8 space-y-6"
            >
              <div className="flex items-center gap-3 mb-2">
                <div className="p-2 bg-accent-500/10 rounded-xl"><Sliders className="w-5 h-5 text-[var(--cp-accent-ink)]" /></div>
                <h3 className="text-xl font-display font-bold text-white">Preferences</h3>
              </div>

              <div>
                <label className="form-label">Experience Level</label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mt-2">
                  {EXPERIENCE_LEVELS.map(({ value, label, sub }) => (
                    <button key={value} type="button"
                      aria-pressed={experienceLevel === value}
                      onClick={() => setExperienceLevel(value)}
                      className={`p-3 rounded-xl border text-left transition-all duration-200 ${
                        experienceLevel === value
                          ? 'border-brand-500 bg-brand-600/20 text-white'
                          : 'border-surface-border bg-surface hover:border-slate-500 text-slate-400'
                      }`}
                    >
                      <p className="text-sm font-semibold">{label}</p>
                      <p className="text-xs text-slate-500 mt-0.5">{sub}</p>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="form-label">Question Types <span className="text-slate-500 text-xs">(select all that apply)</span></label>
                <div className="flex flex-wrap gap-2 mt-2">
                  {QUESTION_TYPES.map(({ value, label }) => (
                    <button key={value} type="button"
                      aria-pressed={selectedTypes.includes(value)}
                      onClick={() => toggleType(value)}
                      className={`px-4 py-2 rounded-full text-sm font-medium border transition-all ${
                        selectedTypes.includes(value)
                          ? 'bg-brand-600/30 border-brand-500 text-brand-300'
                          : 'border-surface-border text-slate-400 hover:border-slate-500'
                      }`}
                    >
                      {selectedTypes.includes(value) && <Check className="w-3 h-3 inline mr-1" />}
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="form-label">Number of Questions: <span className="text-brand-400 font-bold">{numberOfQuestions}</span></label>
                <input aria-label="Number of questions" type="range" min="3" max="20" step="1" className="w-full accent-brand-500 mt-2"
                  {...register('numberOfQuestions', { valueAsNumber: true })} />
                <div className="flex justify-between text-xs text-slate-500 mt-1"><span>3</span><span>20</span></div>
              </div>
              <div className="grid sm:grid-cols-2 gap-4"><label><span className="form-label">Interview difficulty</span><select className="form-input" value={difficulty} onChange={(e) => setDifficulty(e.target.value)}><option value="beginner">Beginner</option><option value="intermediate">Intermediate</option><option value="advanced">Advanced</option></select></label><label><span className="form-label">Duration: {durationMinutes} minutes</span><input aria-label="Interview duration in minutes" type="range" min="10" max="90" step="5" className="w-full accent-brand-500 mt-3" value={durationMinutes} onChange={(e) => setDurationMinutes(Number(e.target.value))} /></label><label><span className="form-label">Interview language</span><select className="form-input" value={interviewLanguage} onChange={(e) => setInterviewLanguage(e.target.value)}>{['English', 'Hindi', 'Punjabi'].map((language) => <option key={language}>{language}</option>)}</select></label><label><span className="form-label">Feedback language</span><select className="form-input" value={explanationLanguage} onChange={(e) => setExplanationLanguage(e.target.value)}>{['English', 'Hindi', 'Punjabi'].map((language) => <option key={language}>{language}</option>)}</select></label></div>

              <div>
                <label className="form-label">Interview Mode</label>
                <div className="grid grid-cols-2 gap-2 mt-2">
                  {INTERVIEW_MODES.map(({ value, label, sub }) => (
                    <button key={value} type="button" aria-pressed={interviewMode === value} onClick={() => setInterviewMode(value)}
                      className={`p-3 rounded-xl border text-left transition-all ${interviewMode === value ? 'border-brand-500 bg-brand-600/20 text-white' : 'border-surface-border bg-surface hover:border-slate-500 text-slate-400'}`}>
                      <p className="text-sm font-semibold">{label}</p>
                      <p className="text-xs text-slate-500 mt-0.5">{sub}</p>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="form-label">Interviewer Personality</label>
                <div className="grid grid-cols-2 gap-2 mt-2">
                  {INTERVIEWER_PERSONALITIES.map(({ value, label, sub }) => (
                    <button key={value} type="button" aria-pressed={interviewerPersonality === value} onClick={() => setInterviewerPersonality(value)}
                      className={`p-3 rounded-xl border text-left transition-all ${interviewerPersonality === value ? 'border-brand-500 bg-brand-600/20 text-white' : 'border-surface-border bg-surface hover:border-slate-500 text-slate-400'}`}>
                      <p className="text-sm font-semibold">{label}</p>
                      <p className="text-xs text-slate-500 mt-0.5">{sub}</p>
                    </button>
                  ))}
                </div>
              </div>

              <label className="flex items-center justify-between gap-3 p-3 rounded-xl border border-surface-border bg-surface cursor-pointer">
                <span>
                  <span className="block text-sm font-semibold text-white">Adaptive difficulty</span>
                  <span className="block text-xs text-slate-400">Adjust follow-up depth based on your answers</span>
                </span>
                <input type="checkbox" className="h-4 w-4 accent-brand-500" checked={adaptiveDifficultyEnabled} onChange={(e) => setAdaptiveDifficultyEnabled(e.target.checked)} />
              </label>
            </motion.div>
          )}

          {/* ── Step 2: Resume ────────────────────────────── */}
          {step === 2 && (
            <motion.div key="step2"
              custom={stepDirection} variants={STEP_TRANSITION_VARIANTS}
              initial={reducedMotion ? false : 'enter'} animate="center" exit={reducedMotion ? undefined : 'exit'}
              transition={{ duration: reducedMotion ? 0 : 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="card cp-setup-panel cp-setup-panel-resume p-8 space-y-4"
            >
              <div className="flex items-center gap-3 mb-2">
                <div className="p-2 bg-emerald-600/20 rounded-xl"><FileText className="w-5 h-5 text-emerald-400" /></div>
                <h3 className="text-xl font-display font-bold text-white">Select Resume <span className="text-slate-500 text-sm font-normal">(optional)</span></h3>
              </div>
              <p className="text-slate-400 text-sm">Linking a resume helps AI generate more personalized questions based on your experience.</p>

              <div className="space-y-2">
                <button type="button"
                  aria-pressed={!selectedResume}
                  onClick={() => setSelectedResume(null)}
                  className={`w-full p-4 rounded-xl border text-left transition-all ${
                    !selectedResume ? 'border-brand-500 bg-brand-600/20' : 'border-surface-border bg-surface hover:border-slate-500'
                  }`}
                >
                  <p className="text-sm font-medium text-white">No resume — generic questions</p>
                  <p className="text-xs text-slate-500 mt-1">AI generates questions based on job description only</p>
                </button>

                {resumes.map((r) => (
                  <button key={r._id} type="button"
                    aria-pressed={selectedResume === r._id}
                    onClick={() => setSelectedResume(r._id)}
                    className={`w-full p-4 rounded-xl border text-left transition-all ${
                      selectedResume === r._id ? 'border-brand-500 bg-brand-600/20' : 'border-surface-border bg-surface hover:border-slate-500'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <FileText className={`w-5 h-5 flex-shrink-0 ${selectedResume === r._id ? 'text-brand-400' : 'text-slate-500'}`} />
                      <div>
                        <p className="text-sm font-medium text-white">{r.originalName}</p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {r.parseStatus === 'parsed' ? 'Text extracted' : r.parseStatus === 'failed' ? 'Parse failed' : 'Pending'}
                          {r.isDefault && <span className="ml-2 badge-brand badge text-xs">Default</span>}
                          <span className="ml-2">Uploaded {new Date(r.createdAt).toLocaleDateString()}</span>
                          {r.parsedData?.role && <span className="ml-2">· Target role: {r.parsedData.role}</span>}
                        </p>
                      </div>
                    </div>
                  </button>
                ))}

                {resumes.length === 0 && (
                  <p className="text-sm text-slate-500 text-center py-4">No resumes uploaded yet. <a href="/resumes" className="text-brand-400">Upload one →</a></p>
                )}
              </div>
            </motion.div>
          )}

          {/* ── Step 3: Review ────────────────────────────── */}
          {step === 3 && (
            <motion.div key="step3"
              custom={stepDirection} variants={STEP_TRANSITION_VARIANTS}
              initial={reducedMotion ? false : 'enter'} animate="center" exit={reducedMotion ? undefined : 'exit'}
              transition={{ duration: reducedMotion ? 0 : 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="card cp-setup-panel cp-setup-panel-review p-8 space-y-5"
            >
              <div className="flex items-center gap-3 mb-2">
                <div className="p-2 bg-amber-600/20 rounded-xl"><Sparkles className="w-5 h-5 text-amber-400" /></div>
                <h3 className="text-xl font-display font-bold text-white">Review & Generate</h3>
              </div>

              {[
                { label: 'Job Title', value: jobTitle },
                { label: 'Company', value: company || 'Not specified' },
                { label: 'Experience Level', value: EXPERIENCE_LEVELS.find((l) => l.value === experienceLevel)?.label },
                { label: 'Question Types', value: selectedTypes.join(', ') },
                { label: 'Number of Questions', value: numberOfQuestions },
                { label: 'Difficulty', value: difficulty },
                { label: 'Interview Mode', value: INTERVIEW_MODES.find((m) => m.value === interviewMode)?.label || interviewMode },
                { label: 'Interviewer Personality', value: INTERVIEWER_PERSONALITIES.find((p) => p.value === interviewerPersonality)?.label || interviewerPersonality },
                { label: 'Adaptive Difficulty', value: adaptiveDifficultyEnabled ? 'Enabled' : 'Disabled' },
                { label: 'Duration', value: `${durationMinutes} minutes` },
                { label: 'Interview Language', value: interviewLanguage },
                { label: 'Feedback Language', value: explanationLanguage },
                { label: 'Resume', value: resumes.find((r) => r._id === selectedResume)?.originalName || 'None selected' },
              ].map(({ label, value }) => (
                <div key={label} className="cp-setup-review-row flex justify-between items-start py-3 border-b border-surface-border last:border-0">
                  <span className="text-slate-400 text-sm">{label}</span>
                  <span className="text-white text-sm font-medium text-right max-w-xs">{value}</span>
                </div>
              ))}

              <div className="cp-setup-ai-note p-4 rounded-xl bg-brand-600/10 border border-brand-500/30">
                <p className="text-brand-300 text-sm">
                  🤖 AI will generate <strong>{numberOfQuestions}</strong> personalized questions using Groq AI. This usually takes 5–15 seconds.
                </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Navigation */}
        {generationError && (
          <p className="mt-4 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-200" role="alert">
            {generationError}
            {createdInterviewId && <span className="block mt-1 text-red-100/80">Your interview draft and original settings are saved. Retry generation without creating another draft.</span>}
          </p>
        )}
        <div className="cp-setup-actions flex items-center justify-between mt-6">
          <button type="button" onClick={() => { setStepDirection(-1); setStep((s) => s - 1); }} disabled={step === 0}
            className="btn-secondary disabled:opacity-30">
            <ChevronLeft className="w-4 h-4" /> Back
          </button>

          {step < STEPS.length - 1 ? (
            <button type="button" onClick={() => { setStepDirection(1); setStep((s) => s + 1); }} disabled={!canProceed()}
              className="btn-primary disabled:opacity-50">
              Next <ChevronRight className="w-4 h-4" />
            </button>
          ) : (
            <button type="submit" disabled={isCreating || isGenerating} className="btn-primary">
              {isCreating || isGenerating
                ? <><Loader2 className="w-4 h-4 animate-spin" /> {isGenerating ? 'Generating...' : 'Creating...'}</>
                : <><Sparkles className="w-4 h-4" /> {createdInterviewId ? 'Retry generation' : 'Generate & Start'}</>}
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
