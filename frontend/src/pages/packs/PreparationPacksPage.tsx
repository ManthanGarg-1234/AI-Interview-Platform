import { useEffect, useState } from 'react';
import { CheckCircle2, Link as LinkIcon, Target } from 'lucide-react';
import toast from 'react-hot-toast';
import { phase3API } from '@/services/api';
import { PageHeader, SkeletonBlock } from '@/components/ui';

interface Pack { roleKey: string; title: string; description: string; competencies: string[]; technicalConcepts: string[]; dsaTopics: string[]; coreCsTopics: string[]; resumeRecommendations: string[]; behavioralTopics: string[]; systemDesignTopics: string[]; checklist: Array<{ key: string; label: string; complete: boolean }>; sources: Array<{ title: string; scope: string }> }

export default function PreparationPacksPage() {
  const [packs, setPacks] = useState<Pack[]>([]);
  const [selected, setSelected] = useState<{ pack: Pack; personalization: Record<string, unknown> } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    phase3API.packs.list()
      .then(({ data }) => setPacks(data.packs || []))
      .catch(() => toast.error('Could not load preparation packs.'))
      .finally(() => setLoading(false));
  }, []);

  const openPack = async (roleKey: string) => {
    try {
      const { data } = await phase3API.packs.get(roleKey);
      setSelected(data);
    } catch {
      toast.error('Could not load this preparation pack.');
    }
  };

  if (loading) return <div className="space-y-4"><PageHeader eyebrow="Preparation" title="Role Preparation Packs" /><SkeletonBlock className="h-72" /></div>;

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Preparation" title="Role Preparation Packs" description="Structured role guidance personalized by readiness, weak topics, and current progress." />
      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {packs.map((pack) => (
          <button key={pack.roleKey} type="button" onClick={() => openPack(pack.roleKey)} className={`card p-5 text-left hover:border-brand-500/50 ${selected?.pack.roleKey === pack.roleKey ? 'border-brand-500/50' : ''}`}>
            <Target className="h-5 w-5 text-brand-400" /><h2 className="mt-3 font-semibold text-white">{pack.title}</h2><p className="mt-2 text-sm leading-6 text-slate-400">{pack.description}</p>
            <span className="mt-4 inline-flex text-xs font-semibold text-brand-400">Open personalized pack</span>
          </button>
        ))}
      </section>

      {selected && (
        <section className="grid gap-4 lg:grid-cols-3">
          <div className="card p-5 lg:col-span-2 space-y-5">
            <div><h2 className="text-xl font-display font-bold text-white">{selected.pack.title}</h2><p className="mt-2 text-sm text-slate-400">{selected.pack.description}</p></div>
            {([
              ['Required competencies', selected.pack.competencies],
              ['Technical concepts', selected.pack.technicalConcepts],
              ['Recommended DSA topics', selected.pack.dsaTopics],
              ['Core CS preparation', selected.pack.coreCsTopics],
              ['Behavioral preparation', selected.pack.behavioralTopics],
              ['System design topics', selected.pack.systemDesignTopics],
              ['Resume recommendations', selected.pack.resumeRecommendations],
            ] as Array<[string, string[]]>).map(([title, items]) => (
              <div key={title}><p className="text-xs font-bold uppercase tracking-wide text-slate-500">{title}</p><div className="mt-2 flex flex-wrap gap-2">{items.map((item) => <span key={item} className="badge badge-slate">{item}</span>)}</div></div>
            ))}
          </div>
          <aside className="space-y-4">
            <div className="card p-5">
              <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Personalization</p>
              <p className="mt-3 text-sm text-slate-300">Readiness: {String(selected.personalization.readinessScore ?? 'Baseline needed')}</p>
              <p className="mt-1 text-xs text-slate-400">Confidence: {String(selected.personalization.confidence)}</p>
              {Array.isArray(selected.personalization.weakTopics) && selected.personalization.weakTopics.length > 0 && <p className="mt-3 text-xs text-amber-300">Focus topics: {(selected.personalization.weakTopics as string[]).slice(0, 5).join(', ')}</p>}
            </div>
            <div className="card p-5">
              <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Preparation checklist</p>
              <div className="mt-3 space-y-2">{selected.pack.checklist.map((item) => <div key={item.key} className="flex items-center gap-2 text-sm text-slate-300"><CheckCircle2 className={`h-4 w-4 ${item.complete ? 'text-emerald-400' : 'text-slate-600'}`} />{item.label}</div>)}</div>
            </div>
            <div className="card p-5">
              <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Sources</p>
              <div className="mt-3 space-y-2">{selected.pack.sources.map((source) => <a key={source.title} href={(source as unknown as { url?: string }).url || '#'} target="_blank" rel="noreferrer" className="flex items-center gap-2 text-xs text-brand-400 hover:underline"><LinkIcon className="h-3.5 w-3.5" />{source.title}</a>)}</div>
              <p className="mt-3 text-[11px] text-slate-500">Company-specific claims are intentionally not assumed. General role guidance only.</p>
            </div>
          </aside>
        </section>
      )}
    </div>
  );
}
