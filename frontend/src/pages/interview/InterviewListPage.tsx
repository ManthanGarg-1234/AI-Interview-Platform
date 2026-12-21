import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { Plus, Briefcase, Clock, Trash2, Play, ChevronRight, Search, Loader2 } from 'lucide-react';
import { interviewAPI } from '@/services/api';
import toast from 'react-hot-toast';
import { ConfirmationDialog, PageHeader } from '@/components/ui';
import { getApiErrorMessage } from '@/lib/apiError';

type InterviewStatus = 'draft' | 'ready' | 'in_progress' | 'completed';
type GenerationStatus = 'pending' | 'generating' | 'generated' | 'failed';

interface Interview {
  _id: string;
  jobTitle?: string;
  company?: string;
  status: InterviewStatus;
  generationStatus: GenerationStatus;
  generationError?: string | null;
  experienceLevel?: string;
  numberOfQuestions?: number;
  createdAt: string;
}

const STATUS_MAP: Record<InterviewStatus, { label: string; cls: string }> = {
  draft:       { label: 'Draft',       cls: 'badge-slate'   },
  ready:       { label: 'Ready',       cls: 'badge-brand'   },
  in_progress: { label: 'In Progress', cls: 'badge-warning' },
  completed:   { label: 'Completed',   cls: 'badge-success' },
};

const GEN_MAP: Record<GenerationStatus, { label: string; cls: string }> = {
  pending:    { label: 'Pending',    cls: 'badge-slate'   },
  generating: { label: 'Generating', cls: 'badge-warning' },
  generated:  { label: 'Generated',  cls: 'badge-success' },
  failed:     { label: 'Failed',     cls: 'badge-danger'  },
};

export default function InterviewListPage() {
  const reducedMotion = useReducedMotion();
  const navigate = useNavigate();
  const [interviews, setInterviews] = useState<Interview[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [deleting, setDeleting] = useState<string | null>(null);
  const [retrying, setRetrying] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Interview | null>(null);

  useEffect(() => {
    try {
      sessionStorage.removeItem('cp-interview-creation-request');
      sessionStorage.removeItem('cp-interview-creation-form');
    } catch { /* session storage is optional */ }
    interviewAPI.getAll({})
      .then(({ data }) => setInterviews(data.interviews || []))
      .catch(() => toast.error('Failed to load interviews'))
      .finally(() => setLoading(false));
  }, []);

  const handleDelete = async () => {
    const id = deleteTarget?._id;
    if (!id) return;
    setDeleting(id);
    try {
      await interviewAPI.delete(id);
      setInterviews((prev) => prev.filter((i) => i._id !== id));
      toast.success('Interview deleted');
    } catch {
      toast.error('Failed to delete interview');
    } finally {
      setDeleting(null);
      setDeleteTarget(null);
    }
  };

  const handleRetryGeneration = async (interviewId: string) => {
    if (retrying) return;
    setRetrying(interviewId);
    setInterviews((previous) => previous.map((interview) => interview._id === interviewId
      ? { ...interview, generationStatus: 'generating', generationError: null }
      : interview));
    try {
      await interviewAPI.generateQuestions(interviewId);
      navigate(`/interviews/${interviewId}/session`);
    } catch (error) {
      const message = getApiErrorMessage(error, 'Question generation failed. Please retry.');
      setInterviews((previous) => previous.map((interview) => interview._id === interviewId
        ? { ...interview, generationStatus: 'failed', generationError: message }
        : interview));
      toast.error(message);
    } finally {
      setRetrying(null);
    }
  };

  const filtered = interviews.filter(
    (i) =>
      i.jobTitle?.toLowerCase().includes(search.toLowerCase()) ||
      i.company?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="cp-page-container cp-interview-list-page space-y-6 animate-fade-in">
      {/* Header */}
      <PageHeader eyebrow="Practice" title="My interviews" description={`${interviews.length} interview${interviews.length !== 1 ? 's' : ''} created`} action={<Link to="/interviews/new" className="btn-primary flex-shrink-0">
          <Plus className="w-4 h-4" /> New Interview
        </Link>} />

      {/* Search */}
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
        <input
          type="text"
          placeholder="Search by title or company..."
          className="form-input pl-10"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {/* List */}
      {loading ? (
        <div className="grid gap-4">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="card p-6 animate-pulse">
              <div className="h-4 bg-surface-border rounded w-1/3 mb-3" />
              <div className="h-3 bg-surface-border rounded w-1/2" />
            </div>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="card p-16 text-center">
          <Briefcase className="w-14 h-14 text-slate-600 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-white mb-2">
            {search ? 'No results found' : 'No interviews yet'}
          </h3>
          <p className="text-slate-500 mb-6">
            {search ? 'Try a different search term' : 'Create your first AI-powered mock interview'}
          </p>
          {!search && (
            <Link to="/interviews/new" className="btn-primary inline-flex">
              <Plus className="w-4 h-4" /> Create Interview
            </Link>
          )}
        </div>
      ) : (
        <div className="grid gap-4">
          <AnimatePresence initial={false}>
          {filtered.map((interview, idx) => {
            const statusInfo = STATUS_MAP[interview.status] || STATUS_MAP.draft;
            const genInfo = GEN_MAP[interview.generationStatus] || GEN_MAP.pending;
            const canStart = interview.status === 'ready';
            const canRetryGeneration = ['pending', 'failed'].includes(interview.generationStatus) && interview.status === 'draft';

            return (
              <motion.div
                key={interview._id}
                layout={!reducedMotion}
                initial={reducedMotion ? false : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reducedMotion ? undefined : { opacity: 0, y: -8, scale: 0.99 }}
                whileHover={reducedMotion ? undefined : { y: -2 }}
                whileTap={reducedMotion ? undefined : { scale: 0.995 }}
                transition={{ delay: reducedMotion ? 0 : Math.min(idx * 0.035, 0.21), duration: reducedMotion ? 0 : 0.22, ease: [0.22, 1, 0.36, 1] }}
                className="card p-6 hover:border-brand-500/40 transition-colors duration-200"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-start gap-4">
                    <div className="p-3 bg-brand-600/20 rounded-xl flex-shrink-0">
                      <Briefcase className="w-5 h-5 text-brand-400" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <h3 className="font-semibold text-white">{interview.jobTitle}</h3>
                        <span className={statusInfo.cls}>{statusInfo.label}</span>
                        <span className={genInfo.cls}>{genInfo.label}</span>
                      </div>
                      {interview.company && (
                        <p className="text-slate-400 text-sm">{interview.company}</p>
                      )}
                      {interview.generationStatus === 'failed' && (
                        <p className="mt-2 text-sm text-red-300" role="status">
                          {interview.generationError || 'Question generation failed. Your draft is saved and can be retried.'}
                        </p>
                      )}
                      <div className="flex items-center gap-4 mt-2 text-xs text-slate-500">
                        <span className="capitalize">{interview.experienceLevel} level</span>
                        <span>•</span>
                        <span>{interview.numberOfQuestions} questions</span>
                        <span>•</span>
                        <span className="flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {new Date(interview.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-shrink-0">
                    <button
                      onClick={() => setDeleteTarget(interview)}
                      disabled={deleting === interview._id}
                      className="btn-danger p-2 aspect-square"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                    {canRetryGeneration ? (
                      <button
                        type="button"
                        onClick={() => handleRetryGeneration(interview._id)}
                        disabled={Boolean(retrying)}
                        className="btn-primary disabled:opacity-60"
                      >
                        {retrying === interview._id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
                        {retrying === interview._id ? 'Retrying...' : 'Retry generation'}
                      </button>
                    ) : canStart ? (
                      <Link to={`/interviews/${interview._id}/session`} className="btn-primary">
                        <Play className="w-4 h-4" /> Start
                      </Link>
                    ) : (
                      <Link to={`/interviews/${interview._id}/session`} className="btn-secondary">
                        View <ChevronRight className="w-4 h-4" />
                      </Link>
                    )}
                  </div>
                </div>
              </motion.div>
            );
          })}
          </AnimatePresence>
        </div>
      )}
      <ConfirmationDialog open={Boolean(deleteTarget)} title="Delete this interview?" description={`“${deleteTarget?.jobTitle || 'This interview'}” and its configuration will be removed. This action cannot be undone.`} confirmLabel="Delete interview" busy={Boolean(deleting)} onCancel={() => setDeleteTarget(null)} onConfirm={handleDelete} />
    </div>
  );
}
