import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Send, Sparkles, Plus, CheckCircle2, XCircle, Loader2, MessageSquare } from 'lucide-react';
import toast from 'react-hot-toast';
import { copilotAPI } from '@/services/api';
import { PageHeader } from '@/components/ui';
import { getApiErrorMessage } from '@/lib/apiError';

interface CopilotMessage {
  _id?: string;
  role: 'user' | 'assistant' | string;
  content: string;
  suggestedActions?: Array<{ path: string; label: string }>;
}

interface CopilotConversation {
  _id: string;
  title: string;
  messages?: CopilotMessage[];
  pendingAction?: {
    status: string;
    tasks?: Array<{ title: string; minutes: number; reason: string }>;
  };
}

interface CopilotContextSummary {
  overallReadiness?: number | null;
  targetRoles?: string[];
}

export default function CareerCopilotPage() {
  const [conversations, setConversations] = useState<CopilotConversation[]>([]);
  const [activeConv, setActiveConv] = useState<CopilotConversation | null>(null);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [contextSummary, setContextSummary] = useState<CopilotContextSummary | null>(null);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const loadSidebar = useCallback(async () => {
    try {
      const [sugRes, listRes] = await Promise.all([
        copilotAPI.getSuggestions(),
        copilotAPI.listConversations(),
      ]);
      setSuggestions(sugRes.data.suggestedPrompts || []);
      setContextSummary(sugRes.data.contextSummary || null);
      setConversations(listRes.data.conversations || []);
    } catch {
      // Non-blocking initial load
    }
  }, []);

  useEffect(() => { loadSidebar(); }, [loadSidebar]);

  const openConversation = async (id: string) => {
    try {
      const { data } = await copilotAPI.getConversation(id);
      setActiveConv(data.conversation);
    } catch {
      toast.error('Could not load conversation.');
    }
  };

  const startNewChat = () => {
    setActiveConv(null);
    setInput('');
  };

  const handleSend = async (promptText?: string) => {
    const text = (promptText ?? input).trim();
    if (!text || sending) return;
    setSending(true);
    if (!promptText) setInput('');
    try {
      const { data } = await copilotAPI.chat({
        conversationId: activeConv?._id,
        message: text,
      });
      setActiveConv(data.conversation);
      loadSidebar();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Ask Pulse request failed.'));
    } finally {
      setSending(false);
    }
  };

  const handleConfirmAction = async (decision: 'confirm' | 'reject') => {
    if (!activeConv?._id || confirming) return;
    setConfirming(true);
    try {
      const { data } = await copilotAPI.confirmAction(activeConv._id, decision);
      toast.success(data.message);
      await openConversation(activeConv._id);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Could not apply action.'));
    } finally {
      setConfirming(false);
    }
  };

  const pendingTasks = activeConv?.pendingAction?.status === 'pending'
    ? activeConv.pendingAction.tasks || []
    : [];

  return (
    <div className="space-y-5 animate-fade-in">
      <PageHeader
        eyebrow="Career Intelligence"
        title="Ask Pulse"
        description="Grounded in your persisted interview evaluations, resume ATS results, DSA progress, and placement readiness."
      />

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-5">
        {/* Conversations sidebar */}
        <aside className="card p-4 space-y-4 lg:col-span-1">
          <button type="button" onClick={startNewChat} className="btn-primary w-full justify-center text-sm">
            <Plus className="w-4 h-4" /> New Strategy Chat
          </button>

          {contextSummary && (
            <div className="p-3 rounded-xl bg-surface-elevated border border-surface-border text-xs space-y-1">
              <p className="font-semibold text-white">Live Context Loaded</p>
              <p className="text-slate-400">
                Readiness: {contextSummary.overallReadiness != null ? `${contextSummary.overallReadiness}%` : 'Baseline needed'}
              </p>
              {contextSummary.targetRoles && contextSummary.targetRoles.length > 0 && (
                <p className="text-slate-400 truncate">Target: {contextSummary.targetRoles.join(', ')}</p>
              )}
            </div>
          )}

          <div className="space-y-1.5">
            <p className="text-xs uppercase tracking-wide text-slate-400 px-1">Recent Threads</p>
            {conversations.length === 0 ? (
              <p className="text-xs text-slate-500 px-1">No conversations yet.</p>
            ) : (
              conversations.map((c) => (
                <button
                  key={c._id}
                  type="button"
                  onClick={() => openConversation(c._id)}
                  className={`w-full text-left p-2.5 rounded-lg text-xs transition-colors flex items-center gap-2 ${
                    activeConv?._id === c._id
                      ? 'bg-brand-600/20 text-white border border-brand-500/40'
                      : 'text-slate-300 hover:bg-surface-hover'
                  }`}
                >
                  <MessageSquare className="w-3.5 h-3.5 shrink-0 text-brand-400" />
                  <span className="truncate">{c.title}</span>
                </button>
              ))
            )}
          </div>
        </aside>

        {/* Chat area */}
        <section className="card p-5 lg:col-span-3 flex flex-col min-h-[540px]">
          <div className="flex-1 space-y-4 overflow-y-auto max-h-[460px] pr-1">
            {!activeConv?.messages?.length ? (
              <div className="py-8 space-y-4">
                <div className="text-center space-y-1">
                  <Sparkles className="w-8 h-8 text-brand-400 mx-auto" />
                  <h2 className="text-base font-semibold text-white">Ask Pulse about your career</h2>
                  <p className="text-xs text-slate-400">Try one of these evidence-grounded prompts:</p>
                </div>
                <div className="grid sm:grid-cols-2 gap-2.5">
                  {suggestions.map((prompt, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleSend(prompt)}
                      className="p-3 rounded-xl border border-surface-border bg-surface hover:border-brand-500/50 text-left text-xs text-slate-200 transition-colors"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              activeConv.messages.map((msg, idx) => (
                <div key={msg._id || idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[85%] rounded-2xl p-3.5 text-sm space-y-2 ${
                    msg.role === 'user'
                      ? 'bg-brand-600/25 border border-brand-500/30 text-white'
                      : 'bg-surface-elevated border border-surface-border text-slate-200'
                  }`}>
                    <p className="whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                    {msg.suggestedActions && msg.suggestedActions.length > 0 && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        {msg.suggestedActions.map((act, i) => (
                          <Link key={i} to={act.path} className="badge badge-brand hover:underline">
                            {act.label} →
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Pending Learning Plan Action Confirmation */}
          {pendingTasks.length > 0 && (
            <div className="mt-4 p-4 rounded-xl border border-amber-500/40 bg-amber-500/10 space-y-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-amber-300">
                  Proposed Learning Plan Tasks (Requires Your Confirmation)
                </p>
                <ul className="mt-2 space-y-1.5 text-xs text-slate-200">
                  {pendingTasks.map((t, i) => (
                    <li key={i}>• <strong>{t.title}</strong> ({t.minutes} min) — {t.reason}</li>
                  ))}
                </ul>
              </div>
              <div className="flex items-center gap-2">
                <button type="button" disabled={confirming} onClick={() => handleConfirmAction('confirm')} className="btn-primary text-xs">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Add to Weekly Plan
                </button>
                <button type="button" disabled={confirming} onClick={() => handleConfirmAction('reject')} className="btn-secondary text-xs">
                  <XCircle className="w-3.5 h-3.5" /> Dismiss
                </button>
              </div>
            </div>
          )}

          {/* Input */}
          <form
            onSubmit={(e) => { e.preventDefault(); handleSend(); }}
            className="mt-4 pt-3 border-t border-surface-border flex items-center gap-2"
          >
            <input
              type="text"
              className="form-input flex-1"
              placeholder="Ask about your readiness, weak topics, resume gaps, or study plan..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              maxLength={2000}
              disabled={sending}
            />
            <button type="submit" disabled={sending || !input.trim()} className="btn-primary shrink-0">
              {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              Send
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
