import { useEffect, useState } from 'react';
import { Github, Link2, ShieldCheck, Unlink } from 'lucide-react';
import toast from 'react-hot-toast';
import { phase3API } from '@/services/api';
import { PageHeader, SkeletonBlock } from '@/components/ui';

interface Repository { id: number; name: string; full_name: string; private: boolean; html_url: string; language: string; description: string }
interface Report { _id: string; repositoryFullName: string; repositoryUrl: string; analysis: Record<string, unknown>; questions: string[]; readinessEvidence: Record<string, unknown>; createdAt: string }

export default function GithubPortfolioPage() {
  const [status, setStatus] = useState<{ connected: boolean; connection?: { login?: string } }>({ connected: false });
  const [repositories, setRepositories] = useState<Repository[]>([]);
  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const [statusRes, reportsRes] = await Promise.all([phase3API.github.getStatus(), phase3API.github.getReports()]);
      setStatus(statusRes.data);
      setReports(reportsRes.data.reports || []);
      if (statusRes.data.connected) {
        const repoRes = await phase3API.github.getRepositories();
        setRepositories(repoRes.data.repositories || []);
      }
    } catch {
      toast.error('Could not load GitHub portfolio data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const analyze = async (fullName: string) => {
    setAnalyzing(fullName);
    try {
      const { data } = await phase3API.github.analyze(fullName);
      setReports((current) => [data.report, ...current]);
      toast.success('Repository analysis saved');
    } catch {
      toast.error('Repository analysis failed.');
    } finally {
      setAnalyzing('');
    }
  };

  const disconnect = async () => {
    await phase3API.github.disconnect();
    setStatus({ connected: false });
    setRepositories([]);
    toast.success('GitHub access revoked');
  };

  if (loading) return <div className="space-y-4"><PageHeader eyebrow="Portfolio" title="GitHub Portfolio Analyzer" /><SkeletonBlock className="h-72" /></div>;

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Portfolio" title="GitHub Portfolio Analyzer" description="Analyze public or consented repository metadata without executing repository code." />
      <section className="card p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <Github className="h-8 w-8 text-brand-400" />
            <div><p className="font-semibold text-white">{status.connected ? `Connected as ${status.connection?.login || 'GitHub user'}` : 'GitHub not connected'}</p><p className="text-xs text-slate-400">Read-only repository metadata access.</p></div>
          </div>
          {status.connected ? (
            <button type="button" onClick={disconnect} className="btn-secondary text-xs"><Unlink className="h-4 w-4" />Disconnect</button>
          ) : (
            <a href={phase3API.github.startOAuth()} className="btn-primary text-xs"><Link2 className="h-4 w-4" />Connect GitHub with consent</a>
          )}
        </div>
      </section>

      {status.connected && (
        <section className="card p-5">
          <h2 className="font-semibold text-white">Repository selection</h2>
          {repositories.length === 0 ? <p className="mt-3 text-sm text-slate-400">No repositories are available for this account.</p> : (
            <div className="mt-3 grid gap-3 md:grid-cols-2">
              {repositories.map((repo) => (
                <article key={repo.id} className="rounded-xl border border-surface-border p-4">
                  <div className="flex items-start justify-between gap-3"><div><p className="font-semibold text-white">{repo.full_name}</p><p className="mt-1 text-xs text-slate-400">{repo.language || 'Mixed'} · {repo.private ? 'Private' : 'Public'}</p></div><ShieldCheck className="h-4 w-4 text-emerald-400" /></div>
                  {repo.description && <p className="mt-2 text-xs text-slate-400">{repo.description}</p>}
                  <button type="button" onClick={() => analyze(repo.full_name)} disabled={analyzing === repo.full_name} className="btn-secondary mt-3 text-xs">{analyzing === repo.full_name ? 'Analyzing...' : 'Analyze repository'}</button>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      <section className="space-y-3">
        <h2 className="font-semibold text-white">Analysis history</h2>
        {reports.length === 0 ? <div className="card p-6 text-sm text-slate-400">No repository reports yet.</div> : reports.map((report) => (
          <article key={report._id} className="card p-5">
            <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="font-semibold text-white">{report.repositoryFullName}</p><a href={report.repositoryUrl} target="_blank" rel="noreferrer" className="text-xs text-brand-400 hover:underline">{report.repositoryUrl}</a></div><span className="badge badge-slate">{new Date(report.createdAt).toLocaleDateString()}</span></div>
            <pre className="mt-4 max-h-64 overflow-auto rounded-lg bg-surface-elevated p-3 text-xs text-slate-300">{JSON.stringify(report.analysis, null, 2)}</pre>
            {report.questions.length > 0 && <div className="mt-4"><p className="text-xs font-semibold uppercase text-slate-500">Repository interview questions</p><ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-300">{report.questions.map((question) => <li key={question}>{question}</li>)}</ul></div>}
          </article>
        ))}
      </section>
    </div>
  );
}
