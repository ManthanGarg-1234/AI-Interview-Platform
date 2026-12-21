import { useState, useEffect, useCallback } from 'react';
import { LifeBuoy, Send, StickyNote, RefreshCw, AlertCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import {
  getAdminSupportCases,
  getAdminSupportCase,
  updateAdminSupportCase,
  replyAdminSupportCase,
  addAdminSupportNote,
} from '@/services/admin.service';
import { getApiErrorMessage } from '@/lib/apiError';
import type { FormEvent } from 'react';

interface SupportMessage {
  _id?: string;
  senderRole: string;
  senderName?: string;
  body: string;
}

interface SupportNote {
  _id?: string;
  adminName?: string;
  note: string;
}

interface SupportCase {
  _id: string;
  subject: string;
  severity: string;
  category: string;
  status: string;
  userId?: { name?: string; email?: string } | null;
  messages?: SupportMessage[];
  internalNotes?: SupportNote[];
}

const STATUS_OPTIONS = ['open', 'in_progress', 'waiting_user', 'resolved', 'closed'];
const SEVERITY_OPTIONS = ['low', 'medium', 'high', 'critical'];

export default function AdminSupportPage() {
  const [cases, setCases] = useState<SupportCase[]>([]);
  const [selected, setSelected] = useState<SupportCase | null>(null);
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [replyText, setReplyText] = useState('');
  const [noteText, setNoteText] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadCases = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await getAdminSupportCases({ status: statusFilter });
      setCases(data.cases || []);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load support cases.'));
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => { loadCases(); }, [loadCases]);

  const selectCase = async (id: string) => {
    try {
      const detail = await getAdminSupportCase(id);
      setSelected(detail);
    } catch {
      toast.error('Failed to load case details.');
    }
  };

  const handleStatusChange = async (nextStatus: string) => {
    if (!selected) return;
    try {
      const updated = await updateAdminSupportCase(selected._id, { status: nextStatus });
      setSelected((prev) => prev ? { ...prev, status: updated.status } : prev);
      toast.success(`Case marked ${nextStatus}`);
      loadCases();
    } catch {
      toast.error('Failed to update case status.');
    }
  };

  const handleSendReply = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!selected || !replyText.trim()) return;
    setSubmitting(true);
    try {
      const updated = await replyAdminSupportCase(selected._id, replyText.trim());
      setSelected((prev) => prev ? { ...prev, messages: updated.messages, status: updated.status } : prev);
      setReplyText('');
      toast.success('Reply sent to candidate.');
      loadCases();
    } catch {
      toast.error('Failed to send reply.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddNote = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!selected || !noteText.trim()) return;
    setSubmitting(true);
    try {
      const updated = await addAdminSupportNote(selected._id, noteText.trim());
      setSelected((prev) => prev ? { ...prev, internalNotes: updated.internalNotes } : prev);
      setNoteText('');
      toast.success('Internal note added.');
    } catch {
      toast.error('Failed to add internal note.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink">Support Cases</h1>
          <p className="mt-1 text-sm text-ink-muted">Investigate and resolve candidate support requests with full audit trail.</p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="form-input h-9 text-sm"
            aria-label="Filter support cases by status"
          >
            <option value="all">All statuses</option>
            {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
          </select>
          <button type="button" onClick={loadCases} className="btn-secondary inline-flex items-center gap-1.5 h-9 px-3 text-sm">
            <RefreshCw size={14} aria-hidden="true" /> Refresh
          </button>
        </div>
      </div>

      {error && (
        <div role="alert" className="card flex items-center gap-2 border-red-500/30 bg-red-500/10 p-4 text-sm text-red-600">
          <AlertCircle size={16} aria-hidden="true" /> {error}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="card divide-y divide-[rgb(var(--cp-border))] lg:col-span-5">
          {loading ? (
            <div className="p-6 text-sm text-ink-muted">Loading support cases...</div>
          ) : cases.length === 0 ? (
            <div className="p-8 text-center">
              <LifeBuoy size={28} className="mx-auto mb-2 text-ink-subtle" aria-hidden="true" />
              <p className="text-sm font-medium text-ink">No support cases found</p>
              <p className="mt-1 text-xs text-ink-muted">Cases submitted by candidates will appear here.</p>
            </div>
          ) : (
            cases.map((c) => (
              <button
                key={c._id}
                type="button"
                onClick={() => selectCase(c._id)}
                className={`w-full p-4 text-left transition hover:bg-[var(--cp-surface-2)] ${selected?._id === c._id ? 'bg-[var(--cp-surface-2)]' : ''}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-sm font-semibold text-ink">{c.subject}</span>
                  <span className="badge text-[10px] uppercase">{c.severity}</span>
                </div>
                <p className="mt-1 truncate text-xs text-ink-muted">
                  {c.userId?.name || 'Candidate'} · {c.category} · {c.status.replace('_', ' ')}
                </p>
              </button>
            ))
          )}
        </div>

        <div className="card p-6 lg:col-span-7">
          {!selected ? (
            <div className="py-12 text-center text-sm text-ink-muted">Select a support case to inspect messages and internal notes.</div>
          ) : (
            <div className="space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[rgb(var(--cp-border))] pb-4">
                <div>
                  <h2 className="font-display text-lg font-bold text-ink">{selected.subject}</h2>
                  <p className="text-xs text-ink-muted">
                    {selected.userId?.name} ({selected.userId?.email}) · Category: {selected.category}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={selected.status}
                    onChange={(e) => handleStatusChange(e.target.value)}
                    className="form-input h-8 text-xs"
                    aria-label="Update case status"
                  >
                    {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
                  </select>
                  <select
                    value={selected.severity}
                    onChange={(e) => updateAdminSupportCase(selected._id, { severity: e.target.value }).then((u) => setSelected((p) => p ? { ...p, severity: u.severity } : p))}
                    className="form-input h-8 text-xs"
                    aria-label="Update case severity"
                  >
                    {SEVERITY_OPTIONS.map((sev) => <option key={sev} value={sev}>{sev}</option>)}
                  </select>
                </div>
              </div>

              <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
                {(selected.messages || []).map((m, idx) => (
                  <div key={m._id || idx} className={`rounded-xl p-3 text-sm ${m.senderRole === 'admin' ? 'bg-[var(--cp-brand-soft)]/30 ml-6' : 'bg-[var(--cp-surface-2)] mr-6'}`}>
                    <p className="text-[11px] font-semibold text-ink-muted">{m.senderName || m.senderRole}</p>
                    <p className="mt-1 whitespace-pre-wrap text-ink">{m.body}</p>
                  </div>
                ))}
              </div>

              <form onSubmit={handleSendReply} className="flex gap-2">
                <input
                  type="text"
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Reply to candidate..."
                  className="form-input flex-1 text-sm"
                />
                <button type="submit" disabled={submitting} className="btn-primary inline-flex items-center gap-1.5 px-4 text-sm">
                  <Send size={14} aria-hidden="true" /> Send
                </button>
              </form>

              <div className="border-t border-[rgb(var(--cp-border))] pt-4 space-y-3">
                <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-ink-muted">
                  <StickyNote size={13} aria-hidden="true" /> Internal Admin Notes
                </p>
                {(selected.internalNotes || []).map((n, i) => (
                  <div key={n._id || i} className="rounded-lg bg-[var(--cp-surface-2)] px-3 py-2 text-xs">
                    <span className="font-semibold text-ink">{n.adminName || 'Admin'}:</span>{' '}
                    <span className="text-ink-muted">{n.note}</span>
                  </div>
                ))}
                <form onSubmit={handleAddNote} className="flex gap-2">
                  <input
                    type="text"
                    value={noteText}
                    onChange={(e) => setNoteText(e.target.value)}
                    placeholder="Add internal investigation note..."
                    className="form-input flex-1 text-xs"
                  />
                  <button type="submit" disabled={submitting} className="btn-secondary px-3 text-xs">Add Note</button>
                </form>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
