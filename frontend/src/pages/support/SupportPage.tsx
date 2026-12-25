import { useEffect, useState, type FormEvent } from 'react';
import { LifeBuoy, Plus, Send } from 'lucide-react';
import toast from 'react-hot-toast';
import { supportAPI } from '@/services/api';
import { PageHeader } from '@/components/ui';

interface SupportMessage { senderRole: string; senderName?: string; body: string; createdAt?: string }
interface SupportCase { _id: string; subject: string; category: string; severity: string; status: string; messages?: SupportMessage[] }

export default function SupportPage() {
  const [cases, setCases] = useState<SupportCase[]>([]);
  const [selected, setSelected] = useState<SupportCase | null>(null);
  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState('technical');
  const [severity, setSeverity] = useState('medium');
  const [message, setMessage] = useState('');
  const [reply, setReply] = useState('');
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await supportAPI.getAll();
      setCases(data.cases || []);
    } catch {
      toast.error('Could not load support tickets.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const create = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!subject.trim() || !message.trim()) {
      toast.error('Subject and message are required.');
      return;
    }
    try {
      const { data } = await supportAPI.create({ subject, category, severity, message });
      setCases((current) => [data.supportCase, ...current]);
      setSelected(data.supportCase);
      setSubject('');
      setMessage('');
      toast.success('Support ticket created.');
    } catch {
      toast.error('Could not create support ticket.');
    }
  };

  const sendReply = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selected || !reply.trim()) return;
    try {
      const { data } = await supportAPI.reply(selected._id, reply.trim());
      setSelected(data.supportCase);
      setCases((current) => current.map((item) => item._id === data.supportCase._id ? data.supportCase : item));
      setReply('');
      toast.success('Response sent.');
    } catch {
      toast.error('Could not send response.');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Account help" title="Support Center" description="Create tickets and continue conversations with the HirePulse support team." />
      <div className="grid gap-5 lg:grid-cols-12">
        <aside className="card p-4 lg:col-span-4">
          <form onSubmit={create} className="space-y-3">
            <p className="flex items-center gap-2 text-sm font-semibold text-ink"><Plus className="h-4 w-4" />New ticket</p>
            <input aria-label="Support subject" value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={160} className="form-input" placeholder="Subject" />
            <select aria-label="Support category" value={category} onChange={(e) => setCategory(e.target.value)} className="form-input">
              {['account', 'interview', 'resume', 'billing', 'technical', 'other'].map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
            <select aria-label="Support priority" value={severity} onChange={(e) => setSeverity(e.target.value)} className="form-input">
              {['low', 'medium', 'high', 'critical'].map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
            <textarea aria-label="Support message" value={message} onChange={(e) => setMessage(e.target.value)} maxLength={4000} rows={4} className="form-textarea" placeholder="Describe the issue" />
            <button type="submit" className="btn-primary w-full text-xs">Create ticket</button>
          </form>
          <div className="mt-5 space-y-2 border-t border-surface-border pt-4">
            {loading ? <p className="text-xs text-ink-muted">Loading tickets...</p> : cases.length === 0 ? <p className="text-xs text-ink-muted">No support tickets yet.</p> : cases.map((item) => (
              <button key={item._id} type="button" onClick={() => setSelected(item)} className={`w-full rounded-lg border p-3 text-left ${selected?._id === item._id ? 'border-brand-500/50' : 'border-surface-border'}`}>
                <p className="truncate text-sm font-semibold text-ink">{item.subject}</p>
                <p className="mt-1 text-xs text-ink-muted">{item.category} · {item.status}</p>
              </button>
            ))}
          </div>
        </aside>
        <section className="card p-5 lg:col-span-8">
          {!selected ? (
            <div className="py-16 text-center"><LifeBuoy className="mx-auto h-8 w-8 text-brand-400" /><p className="mt-3 text-sm text-ink-muted">Select or create a ticket to view the conversation.</p></div>
          ) : (
            <div className="space-y-4">
              <div><h2 className="font-semibold text-ink">{selected.subject}</h2><p className="mt-1 text-xs text-ink-muted">{selected.category} · {selected.severity} · {selected.status}</p></div>
              <div className="max-h-96 space-y-3 overflow-y-auto">
                {(selected.messages || []).map((item, index) => (
                  <div key={index} className={`rounded-xl p-3 ${item.senderRole === 'candidate' ? 'ml-8 bg-surface-elevated' : 'mr-8 border border-surface-border'}`}>
                    <p className="text-[11px] font-semibold text-ink-muted">{item.senderName || item.senderRole}</p>
                    <p className="mt-1 whitespace-pre-wrap text-sm text-ink">{item.body}</p>
                  </div>
                ))}
              </div>
              <form onSubmit={sendReply} className="flex gap-2">
                <textarea aria-label="Reply to support ticket" value={reply} onChange={(e) => setReply(e.target.value)} maxLength={4000} rows={2} className="form-textarea flex-1" placeholder="Write a response..." />
                <button type="submit" className="btn-primary self-end text-xs"><Send className="h-4 w-4" />Send</button>
              </form>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
