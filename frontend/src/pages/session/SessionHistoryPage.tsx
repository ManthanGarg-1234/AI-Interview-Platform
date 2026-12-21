import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { History, Clock, ChevronRight, Building2, Trophy } from 'lucide-react';
import { sessionAPI } from '@/services/api';
import { PageHeader } from '@/components/ui';

interface SessionHistoryItem {
  _id: string;
  status: string;
  overallScore: number | null;
  interviewId?: { jobTitle?: string; company?: string } | null;
  createdAt: string;
  totalTimeTaken: number;
}

const STATUS_BADGE: Record<string, string> = {
  started:     'badge-warning',
  in_progress: 'badge-warning',
  completed:   'badge-success',
  abandoned:   'badge-danger',
};

export default function SessionHistoryPage() {
  const [sessions, setSessions] = useState<SessionHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [statusFilter, setStatusFilter] = useState('all');
  const [performanceFilter, setPerformanceFilter] = useState('all');
  const [roleFilter, setRoleFilter] = useState('');

  const fetchSessions = (p = 1) => {
    setLoading(true);
    sessionAPI.getAll({ page: p, limit: 10 })
      .then(({ data }) => {
        setSessions(data.sessions || []);
        setTotalPages(data.totalPages || 1);
        setPage(p);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchSessions(); }, []);

  const filteredSessions = sessions.filter((session) => {
    if (statusFilter !== 'all' && session.status !== statusFilter) return false;
    if (roleFilter && !session.interviewId?.jobTitle?.toLowerCase().includes(roleFilter.toLowerCase())) return false;
    if (performanceFilter === 'scored' && session.overallScore == null) return false;
    if (performanceFilter === 'strong' && (session.overallScore == null || session.overallScore < 70)) return false;
    if (performanceFilter === 'developing' && (session.overallScore == null || session.overallScore < 40 || session.overallScore >= 70)) return false;
    if (performanceFilter === 'needs_work' && (session.overallScore == null || session.overallScore >= 40)) return false;
    return true;
  });

  return (
    <div className="cp-page-container cp-session-history-page space-y-6 animate-fade-in">
      <PageHeader eyebrow="Progress" title="Session history" description="Track your interview practice progress over time." />

      <div className="flex flex-wrap gap-3"><input className="form-input max-w-xs" value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} placeholder="Filter by target role" /><select className="form-input max-w-xs" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}><option value="all">All statuses</option><option value="completed">Completed</option><option value="started">Started</option><option value="in_progress">In progress</option><option value="abandoned">Abandoned</option></select><select className="form-input max-w-xs" value={performanceFilter} onChange={(e) => setPerformanceFilter(e.target.value)}><option value="all">All performance</option><option value="scored">Scored</option><option value="strong">Strong (70+)</option><option value="developing">Developing (40–69)</option><option value="needs_work">Needs improvement (&lt;40)</option></select></div>

      {loading ? (
        <div className="grid gap-4">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="card p-5 animate-pulse">
              <div className="h-4 bg-surface-border rounded w-1/4 mb-3" />
              <div className="h-3 bg-surface-border rounded w-1/3" />
            </div>
          ))}
        </div>
      ) : filteredSessions.length === 0 ? (
        <div className="card p-16 text-center">
          <History className="w-14 h-14 text-slate-600 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-white mb-2">No sessions yet</h3>
          <p className="text-slate-500 mb-6">Complete your first interview to see results here</p>
          <Link to="/interviews/new" className="btn-primary inline-flex">Start Practicing</Link>
        </div>
      ) : (
        <>
          <div className="grid gap-3">
            {filteredSessions.map((session, idx) => {
              const score = session.overallScore;
              const scoreColor = score === null ? 'text-slate-500' :
                score >= 70 ? 'text-emerald-400' : score >= 40 ? 'text-amber-400' : 'text-red-400';

              return (
                <motion.div
                  key={session._id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.04 }}
                >
                  <Link
                    to={session.status === 'completed' ? `/sessions/${session._id}/results` : '#'}
                    className="card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:border-brand-500/40 transition-all group"
                  >
                    <div className="flex items-start gap-4">
                      <div className="p-2.5 bg-brand-600/20 rounded-xl flex-shrink-0">
                        <Building2 className="w-5 h-5 text-brand-400" />
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2 mb-1">
                          <h3 className="font-semibold text-white">
                            {session.interviewId?.jobTitle || 'Unknown Role'}
                          </h3>
                          <span className={`badge ${STATUS_BADGE[session.status] || 'badge-slate'} capitalize`}>
                            {session.status.replace('_', ' ')}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                          {session.interviewId?.company && <span>{session.interviewId.company}</span>}
                          <span className="flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {new Date(session.createdAt).toLocaleDateString('en-US', {
                              month: 'short', day: 'numeric', year: 'numeric'
                            })}
                          </span>
                          {session.totalTimeTaken > 0 && (
                            <span>~{Math.ceil(session.totalTimeTaken / 60)} min</span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-4 flex-shrink-0">
                      {score !== null && score !== undefined ? (
                        <div className="text-center">
                          <p className={`text-2xl font-display font-bold ${scoreColor}`}>{score}%</p>
                          <p className="text-xs text-slate-500">overall</p>
                        </div>
                      ) : (
                        <span className="text-slate-600 text-sm">—</span>
                      )}
                      {session.status === 'completed' && (
                        <ChevronRight className="w-5 h-5 text-slate-500 group-hover:text-brand-400 transition-colors" />
                      )}
                    </div>
                  </Link>
                </motion.div>
              );
            })}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 mt-4">
              <button onClick={() => fetchSessions(page - 1)} disabled={page === 1} className="btn-secondary px-4 py-2 disabled:opacity-30">
                &larr; Prev
              </button>
              <span className="text-sm text-slate-400 px-2">Page {page} of {totalPages}</span>
              <button onClick={() => fetchSessions(page + 1)} disabled={page === totalPages} className="btn-secondary px-4 py-2 disabled:opacity-30">
                Next &rarr;
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
