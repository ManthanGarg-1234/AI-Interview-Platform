import { useEffect, useState } from 'react';
import { BookOpen, Sparkles, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { phase3API } from '@/services/api';
import { PageHeader, SkeletonBlock } from '@/components/ui';

interface Story { _id: string; title: string; category: string; situation: string; task: string; action: string; result: string; aiSuggestions?: Record<string, unknown>; generatedQuestions?: string[] }

const EMPTY = { title: '', category: 'project', situation: '', task: '', action: '', result: '' };

export default function StoryBankPage() {
  const [stories, setStories] = useState<Story[]>([]);
  const [form, setForm] = useState(EMPTY);
  const [selected, setSelected] = useState<Story | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    phase3API.stories.list()
      .then(({ data }) => setStories(data.stories || []))
      .catch(() => toast.error('Could not load STAR stories.'))
      .finally(() => setLoading(false));
  }, []);

  const save = async () => {
    if (form.title.trim().length < 3) { toast.error('Enter a story title.'); return; }
    setSaving(true);
    try {
      const { data } = selected
        ? await phase3API.stories.update(selected._id, form)
        : await phase3API.stories.create(form);
      setStories((current) => selected ? current.map((story) => story._id === data.story._id ? data.story : story) : [data.story, ...current]);
      setSelected(data.story);
      toast.success('STAR story saved');
    } catch {
      toast.error('Could not save the story.');
    } finally {
      setSaving(false);
    }
  };

  const analyze = async () => {
    if (!selected) return;
    try {
      const { data } = await phase3API.stories.analyze(selected._id);
      setSelected(data.story);
      setStories((current) => current.map((story) => story._id === data.story._id ? data.story : story));
      toast.success('STAR suggestions generated');
    } catch {
      toast.error('Could not analyze the story.');
    }
  };

  const remove = async (id: string) => {
    await phase3API.stories.remove(id);
    setStories((current) => current.filter((story) => story._id !== id));
    setSelected(null);
    setForm(EMPTY);
  };

  const select = (story: Story) => {
    setSelected(story);
    setForm({ title: story.title, category: story.category, situation: story.situation, task: story.task, action: story.action, result: story.result });
  };

  if (loading) return <div className="space-y-4"><PageHeader eyebrow="Behavioral Preparation" title="STAR Story Bank" /><SkeletonBlock className="h-72" /></div>;

  return (
    <div className="grid gap-5 lg:grid-cols-[280px_1fr]">
      <aside className="card p-4 space-y-3">
        <button type="button" onClick={() => { setSelected(null); setForm(EMPTY); }} className="btn-primary w-full justify-center text-xs">New story</button>
        {stories.length === 0 ? <p className="text-sm text-slate-400">No stories saved yet.</p> : stories.map((story) => (
          <button key={story._id} type="button" onClick={() => select(story)} className={`w-full rounded-lg border p-3 text-left ${selected?._id === story._id ? 'border-brand-500/50 bg-brand-500/10' : 'border-surface-border'}`}>
            <p className="text-sm font-semibold text-white">{story.title}</p><p className="mt-1 text-xs capitalize text-slate-400">{story.category.replace('_', ' ')}</p>
          </button>
        ))}
      </aside>
      <section className="card p-5 space-y-4">
        <PageHeader eyebrow="Behavioral Preparation" title="STAR Story Bank" description="Store credible experiences and prepare behavioral interviews." />
        <input aria-label="Story title" value={form.title} onChange={(e) => setForm((current) => ({ ...current, title: e.target.value }))} placeholder="Story title" className="form-input" />
        <select aria-label="Story category" value={form.category} onChange={(e) => setForm((current) => ({ ...current, category: e.target.value }))} className="form-input">
          {['project', 'internship', 'leadership', 'teamwork', 'conflict', 'problem_solving', 'other'].map((category) => <option key={category} value={category}>{category.replace('_', ' ')}</option>)}
        </select>
        {([
          ['situation', 'Situation', 'What was the context?'],
          ['task', 'Task', 'What was your responsibility?'],
          ['action', 'Action', 'What did you personally do?'],
          ['result', 'Result', 'What changed or improved?'],
        ] as const).map(([key, label, placeholder]) => (
          <label key={key} className="block"><span className="form-label">{label}</span><textarea rows={3} value={form[key]} onChange={(e) => setForm((current) => ({ ...current, [key]: e.target.value }))} placeholder={placeholder} className="form-textarea" /></label>
        ))}
        <div className="flex flex-wrap gap-3">
          <button type="button" onClick={save} disabled={saving} className="btn-primary text-xs"><BookOpen className="h-4 w-4" />Save story</button>
          {selected && <><button type="button" onClick={analyze} className="btn-secondary text-xs"><Sparkles className="h-4 w-4" />Review with AI</button><button type="button" onClick={() => remove(selected._id)} className="btn-secondary text-xs"><Trash2 className="h-4 w-4" />Delete</button></>}
        </div>
        {selected?.generatedQuestions?.length ? (
          <div className="rounded-xl border border-surface-border p-4"><p className="text-xs font-semibold uppercase text-slate-500">Generated behavioral questions</p><ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-300">{selected.generatedQuestions.map((question) => <li key={question}>{question}</li>)}</ul></div>
        ) : null}
      </section>
    </div>
  );
}
