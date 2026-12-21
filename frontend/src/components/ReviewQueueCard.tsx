import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import api from '@/lib/axios';
import { ErrorState, SkeletonBlock } from '@/components/ui';
import { getApiErrorMessage } from '@/lib/apiError';

interface ReviewQueueItem {
  source: 'interview' | 'practice';
  sessionId?: string;
  answerId?: string;
  progressId?: string;
  jobTitle?: string;
  questionText?: string;
  title?: string;
  category?: string;
  srStage: number;
  intervalDays: number;
  bookmarked: boolean;
}

interface ReviewQueueCardProps {
  onSelectItem?: (item: ReviewQueueItem) => void;
}

export default function ReviewQueueCard({ onSelectItem }: ReviewQueueCardProps) {
  const [queue, setQueue] = useState<{ dueCount: number; items: ReviewQueueItem[] }>({ dueCount: 0, items: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyKey, setBusyKey] = useState('');

  const loadQueue = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/review-queue');
      setQueue(res.data?.data || { dueCount: 0, items: [] });
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, 'Could not load your spaced repetition queue.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadQueue();
  }, [loadQueue]);

  async function handleCompleteReview(item: ReviewQueueItem, passed: boolean) {
    if (item.source !== 'interview') {
      if (onSelectItem) onSelectItem(item);
      return;
    }
    const key = `${item.sessionId}-${item.answerId}`;
    setBusyKey(key);
    try {
      await api.post('/review-queue/complete', {
        sessionId: item.sessionId,
        answerId: item.answerId,
        score: passed ? 85 : 40,
      });
      await loadQueue();
      toast.success(passed ? 'Review recorded; interval extended.' : 'Scheduled for 2-day retry.');
    } catch (err: unknown) {
      toast.error(getApiErrorMessage(err, 'Could not record review.'));
    } finally {
      setBusyKey('');
    }
  }

  if (loading) {
    return (
      <div className="card p-5 space-y-2.5">
        <SkeletonBlock className="h-5 w-56" />
        <SkeletonBlock className="h-12 w-full" />
      </div>
    );
  }

  if (error) {
    return <ErrorState title="Spaced repetition queue unavailable" message={error} onRetry={loadQueue} />;
  }

  return (
    <section className="card p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-base font-bold text-ink">Spaced Repetition Queue (2d / 7d / 21d)</h3>
          <p className="text-xs text-ink-muted">
            Bookmarked or low-scoring questions resurface at 2, 7, and 21 days until mastered.
          </p>
        </div>
        <span className="badge badge-brand">{queue.dueCount} Due</span>
      </div>

      {!queue.items?.length ? (
        <p className="text-xs text-ink-muted">No questions due for spaced repetition right now.</p>
      ) : (
        <div className="space-y-2.5">
          {queue.items.map((item, idx) => {
            const key = `${item.sessionId || item.progressId}-${item.answerId || idx}`;
            const label = item.source === 'interview'
              ? `${item.jobTitle}: ${item.questionText}`
              : `${item.title} (${item.category || 'practice'})`;

            return (
              <div
                key={key}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-surface-border bg-surface p-3.5 text-xs"
              >
                <div className="space-y-1 min-w-0">
                  <p className="font-semibold text-ink">{label}</p>
                  <p className="text-ink-muted">
                    Stage {item.srStage} ({item.intervalDays}d interval) · {item.bookmarked ? 'Bookmarked' : 'Weak answer'}
                  </p>
                </div>

                {item.source === 'interview' ? (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={busyKey === key}
                      onClick={() => handleCompleteReview(item, true)}
                      className="btn-primary !min-h-8 !px-3 !py-1 text-xs"
                    >
                      Recalled Well
                    </button>
                    <button
                      type="button"
                      disabled={busyKey === key}
                      onClick={() => handleCompleteReview(item, false)}
                      className="btn-secondary !min-h-8 !px-3 !py-1 text-xs"
                    >
                      Needs 2d Retry
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => onSelectItem && onSelectItem(item)}
                    className="btn-secondary !min-h-8 !px-3 !py-1 text-xs shrink-0"
                  >
                    Open in Practice
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
