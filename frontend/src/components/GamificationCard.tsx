import { useEffect, useState } from 'react';
import { Flame, Trophy, Medal, Sparkles } from 'lucide-react';
import api from '@/lib/axios';
import { ErrorState, SkeletonBlock } from '@/components/ui';
import { getApiErrorMessage } from '@/lib/apiError';

interface GamificationStats {
  xpIntoLevel: number;
  xpForNextLevel: number;
  streakCount: number;
  level: number;
  xp: number;
  activeToday: boolean;
  badges?: Array<{ id: string; name: string; description: string }>;
}

interface LeaderboardEntry {
  id: string;
  rank: number;
  name: string;
  streakCount: number;
  xp: number;
}

export default function GamificationCard() {
  const [stats, setStats] = useState<GamificationStats | null>(null);
  const [leaders, setLeaders] = useState<LeaderboardEntry[]>([]);
  const [myRank, setMyRank] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function load() {
    setLoading(true);
    setError('');
    try {
      const [meRes, lbRes] = await Promise.all([
        api.get('/gamification/me'),
        api.get('/gamification/leaderboard?limit=5'),
      ]);
      setStats(meRes.data as GamificationStats);
      setLeaders(lbRes.data.items || []);
      setMyRank(lbRes.data.currentUserRank || null);
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, 'Could not load streaks and leaderboard.'));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  if (loading) {
    return (
      <div className="card p-5 flex items-center gap-3">
        <SkeletonBlock className="h-5 w-48" />
      </div>
    );
  }

  if (error) {
    return <ErrorState title="Progress & leaderboard unavailable" message={error} onRetry={load} />;
  }

  if (!stats) return null;

  const progressPct = Math.min(
    100,
    Math.round(((stats.xpIntoLevel || 0) / Math.max(1, stats.xpForNextLevel || 250)) * 100),
  );

  return (
    <section className="grid grid-cols-1 gap-4 lg:grid-cols-2" aria-label="Practice streak and leaderboard">
      <article className="card p-5 sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-ink-muted">
              <Flame size={13} className="text-[var(--cp-accent-ink)]" aria-hidden="true" /> Daily streak
            </span>
            <p className="mt-2 font-display text-3xl font-bold text-ink">
              {stats.streakCount}{' '}
              <span className="text-base font-semibold text-ink-muted">
                {stats.streakCount === 1 ? 'day' : 'days'}
              </span>
            </p>
          </div>
          <div className="text-right">
            <span className="text-xs font-medium text-ink-muted">Level {stats.level}</span>
            <p className="mt-1 font-display text-xl font-bold tabular-nums text-ink">
              {stats.xp} <span className="text-xs font-semibold text-ink-muted">XP</span>
            </p>
          </div>
        </div>

        <div className="mt-5">
          <div className="mb-2 flex justify-between gap-3 text-xs text-ink-muted">
            <span>{stats.activeToday ? "Today's streak secured" : 'Complete 1 item today to keep your streak'}</span>
            <span className="shrink-0 font-mono tabular-nums">{stats.xpIntoLevel}/{stats.xpForNextLevel} XP</span>
          </div>
          <div className="progress-bar">
            <div className="progress-fill" style={{ width: `${progressPct}%` }} />
          </div>
        </div>

        <div className="mt-5 border-t border-surface-border pt-4">
          <div className="mb-2.5 flex items-center gap-2 text-xs font-semibold text-ink">
            <Medal size={14} className="text-[var(--cp-accent-ink)]" aria-hidden="true" />
            Badges ({stats.badges?.length || 0})
          </div>
          {stats.badges?.length ? (
            <div className="flex flex-wrap gap-2">
              {stats.badges.map((badge) => (
                <span key={badge.id} title={badge.description} className="badge badge-warning">
                  {badge.name}
                </span>
              ))}
            </div>
          ) : (
            <p className="text-xs leading-5 text-ink-muted">
              Solve a coding question or complete a mock interview to unlock your first badge.
            </p>
          )}
        </div>
      </article>

      <article className="card p-5 sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-ink-muted">
              <Trophy size={13} className="text-[var(--cp-primary)]" aria-hidden="true" /> Peer consistency
            </span>
            <h3 className="mt-1 font-display text-base font-bold text-ink">Leaderboard</h3>
          </div>
          {myRank && <span className="badge badge-brand">Your rank #{myRank}</span>}
        </div>
        <div className="space-y-2">
          {leaders.length ? (
            leaders.map((row) => (
              <div
                key={row.id}
                className={`flex items-center justify-between gap-3 rounded-lg border px-3 py-2.5 text-sm ${
                  row.rank === myRank
                    ? 'border-[var(--cp-primary)] bg-[var(--cp-primary-soft)]'
                    : 'border-surface-border bg-surface'
                }`}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="w-6 shrink-0 text-center font-mono text-xs font-bold text-ink-muted">#{row.rank}</span>
                  <span className="truncate font-semibold text-ink">{row.name}</span>
                  <span className="shrink-0 text-xs font-medium text-[var(--cp-accent-ink)]">{row.streakCount}d</span>
                </div>
                <span className="shrink-0 font-mono text-xs font-bold tabular-nums text-ink">{row.xp} XP</span>
              </div>
            ))
          ) : (
            <div className="rounded-lg border border-dashed border-surface-border px-3 py-7 text-center text-xs text-ink-muted">
              <Sparkles size={16} className="mx-auto mb-2 text-[var(--cp-primary)]" aria-hidden="true" />
              Leaderboard entries will appear here as practice sessions are completed.
            </div>
          )}
        </div>
      </article>
    </section>
  );
}
