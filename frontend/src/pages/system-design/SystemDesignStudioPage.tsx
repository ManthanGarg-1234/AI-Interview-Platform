import { useEffect, useState } from 'react';
import { Network, Plus, Save, Send, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { phase3API } from '@/services/api';
import { PageHeader, SkeletonBlock } from '@/components/ui';

const COMPONENTS = [
  { type: 'client', label: 'Client' },
  { type: 'load_balancer', label: 'Load Balancer' },
  { type: 'application', label: 'Application Server' },
  { type: 'database', label: 'Database' },
  { type: 'cache', label: 'Cache' },
  { type: 'queue', label: 'Message Queue' },
  { type: 'object_storage', label: 'Object Storage' },
  { type: 'external', label: 'External Service' },
] as const;

type Node = { id: string; type: typeof COMPONENTS[number]['type']; label: string; x: number; y: number; notes: string };
type Edge = { id: string; from: string; to: string; protocol: string; label: string };

export default function SystemDesignStudioPage() {
  const [problems, setProblems] = useState<Array<{ key: string; title: string; prompt: string; functionalRequirements: string[]; nonFunctionalRequirements: string[] }>>([]);
  const [sessions, setSessions] = useState<Array<{ _id: string; title: string; status: string; updatedAt: string }>>([]);
  const [active, setActive] = useState<{ _id: string; title: string; prompt: string; status: string; functionalRequirements: string[]; nonFunctionalRequirements: string[]; nodes: Node[]; edges: Edge[]; estimations: Record<string, unknown>; apiDesign: unknown[]; databaseDesign: Record<string, unknown>; evaluation?: Record<string, unknown> } | null>(null);
  const [nodes, setNodes] = useState<Node[]>([]);
  const [edges, setEdges] = useState<Edge[]>([]);
  const [fromId, setFromId] = useState('');
  const [toId, setToId] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    Promise.all([phase3API.systemDesign.getProblems(), phase3API.systemDesign.getSessions()])
      .then(([p, s]) => {
        setProblems(p.data.problems || []);
        setSessions(s.data.sessions || []);
      })
      .catch(() => toast.error('Could not load system design studio.'))
      .finally(() => setLoading(false));
  }, []);

  const createSession = async (problemKey: string) => {
    try {
      const { data } = await phase3API.systemDesign.createSession({ problemKey });
      setActive(data.session);
      setNodes(data.session.nodes || []);
      setEdges(data.session.edges || []);
      setSessions((current) => [data.session, ...current]);
      toast.success('System design session created');
    } catch (error) {
      toast.error('Could not create the session.');
    }
  };

  const openSession = async (id: string) => {
    try {
      const { data } = await phase3API.systemDesign.getSession(id);
      setActive(data.session);
      setNodes(data.session.nodes || []);
      setEdges(data.session.edges || []);
    } catch {
      toast.error('Could not open the session.');
    }
  };

  const addNode = (component: typeof COMPONENTS[number]) => {
    if (!active) return;
    setNodes((current) => [...current, {
      id: crypto.randomUUID(),
      type: component.type,
      label: component.label,
      x: 40 + (current.length % 4) * 170,
      y: 50 + (current.length % 3) * 120,
      notes: '',
    }]);
  };

  const connectNodes = () => {
    if (!fromId || !toId || fromId === toId) {
      toast.error('Choose two different components.');
      return;
    }
    setEdges((current) => [...current, { id: crypto.randomUUID(), from: fromId, to: toId, protocol: 'HTTPS', label: '' }]);
  };

  const save = async () => {
    if (!active) return;
    setSaving(true);
    try {
      await phase3API.systemDesign.updateSession(active._id, { nodes, edges });
      toast.success('Architecture saved');
    } catch {
      toast.error('Could not save architecture.');
    } finally {
      setSaving(false);
    }
  };

  const evaluate = async () => {
    if (!active) return;
    setSaving(true);
    try {
      await save();
      const { data } = await phase3API.systemDesign.evaluate(active._id);
      setActive(data.session);
      toast.success('System design evaluation completed');
    } catch {
      toast.error('Could not evaluate the session.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="space-y-4"><PageHeader eyebrow="Advanced Interview" title="System Design Studio" /><SkeletonBlock className="h-96" /></div>;

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Advanced Interview" title="System Design Studio" description="Design, connect, explain, and evaluate production architectures." />
      {!active ? (
        <section className="grid gap-4 md:grid-cols-3">
          {problems.map((problem) => (
            <button key={problem.key} type="button" onClick={() => createSession(problem.key)} className="card p-5 text-left hover:border-brand-500/50">
              <Network className="h-5 w-5 text-brand-400" />
              <h2 className="mt-3 font-semibold text-white">{problem.title}</h2>
              <p className="mt-2 text-sm text-slate-400">{problem.prompt}</p>
              <span className="mt-4 inline-flex text-xs font-semibold text-brand-400">Start design</span>
            </button>
          ))}
        </section>
      ) : (
        <>
          <section className="card p-5">
            <h2 className="font-semibold text-white">{active.title}</h2>
            <p className="mt-2 text-sm text-slate-400">{active.prompt}</p>
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <div><p className="text-xs font-semibold uppercase text-slate-500">Functional requirements</p><ul className="mt-2 list-disc pl-5 text-sm text-slate-300">{active.functionalRequirements.map((item) => <li key={item}>{item}</li>)}</ul></div>
              <div><p className="text-xs font-semibold uppercase text-slate-500">Non-functional requirements</p><ul className="mt-2 list-disc pl-5 text-sm text-slate-300">{active.nonFunctionalRequirements.map((item) => <li key={item}>{item}</li>)}</ul></div>
            </div>
          </section>

          <section className="grid gap-4 lg:grid-cols-[240px_1fr]">
            <aside className="card p-4 space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Components</p>
              {COMPONENTS.map((component) => (
                <button key={component.type} type="button" onClick={() => addNode(component)} className="btn-secondary w-full justify-start text-xs">
                  <Plus className="h-3.5 w-3.5" />{component.label}
                </button>
              ))}
              <div className="pt-3 space-y-2 border-t border-surface-border">
                <select aria-label="Connect from" value={fromId} onChange={(e) => setFromId(e.target.value)} className="form-input text-xs"><option value="">From component</option>{nodes.map((node) => <option key={node.id} value={node.id}>{node.label}</option>)}</select>
                <select aria-label="Connect to" value={toId} onChange={(e) => setToId(e.target.value)} className="form-input text-xs"><option value="">To component</option>{nodes.map((node) => <option key={node.id} value={node.id}>{node.label}</option>)}</select>
                <button type="button" onClick={connectNodes} className="btn-secondary w-full text-xs">Connect components</button>
              </div>
            </aside>

            <div className="card overflow-hidden p-3">
              <div className="relative h-[420px] overflow-auto rounded-xl border border-surface-border bg-surface-elevated" style={{ backgroundImage: 'radial-gradient(circle, rgba(148,163,184,.18) 1px, transparent 1px)', backgroundSize: '18px 18px' }}>
                <svg width="760" height="420" className="absolute inset-0">
                  {edges.map((edge) => {
                    const from = nodes.find((node) => node.id === edge.from);
                    const to = nodes.find((node) => node.id === edge.to);
                    if (!from || !to) return null;
                    return <g key={edge.id}><line x1={from.x + 65} y1={from.y + 32} x2={to.x + 65} y2={to.y + 32} stroke="#d99a32" strokeWidth="2" /><circle cx={to.x + 65} cy={to.y + 32} r="4" fill="#d99a32" /></g>;
                  })}
                </svg>
                {nodes.map((node) => (
                  <div key={node.id} className="absolute flex h-16 w-[130px] items-center justify-center rounded-xl border border-brand-500/50 bg-surface-card text-center text-xs font-semibold text-white shadow" style={{ left: node.x, top: node.y }}>
                    <button type="button" aria-label={`Remove ${node.label}`} onClick={() => { setNodes((current) => current.filter((item) => item.id !== node.id)); setEdges((current) => current.filter((edge) => edge.from !== node.id && edge.to !== node.id)); }} className="absolute right-1 top-1 text-slate-500 hover:text-red-400"><Trash2 className="h-3 w-3" /></button>
                    {node.label}
                  </div>
                ))}
              </div>
            </div>
          </section>

          {active.status === 'completed' && active.evaluation && (
            <section className="card p-5"><p className="text-xs uppercase text-slate-500">Evaluation</p><pre className="mt-3 whitespace-pre-wrap text-sm text-slate-300">{JSON.stringify(active.evaluation, null, 2)}</pre></section>
          )}

          <div className="flex flex-wrap gap-3">
            <button type="button" onClick={save} disabled={saving} className="btn-secondary"><Save className="h-4 w-4" />Save architecture</button>
            <button type="button" onClick={evaluate} disabled={saving} className="btn-primary"><Send className="h-4 w-4" />Complete and evaluate</button>
          </div>
        </>
      )}

      {sessions.length > 0 && !active && (
        <section className="card p-5">
          <h2 className="font-semibold text-white">Session history</h2>
          <div className="mt-3 space-y-2">{sessions.map((session) => <button key={session._id} type="button" onClick={() => openSession(session._id)} className="flex w-full justify-between rounded-lg border border-surface-border p-3 text-left text-sm text-slate-300"><span>{session.title}</span><span className="capitalize">{session.status}</span></button>)}</div>
        </section>
      )}
    </div>
  );
}
