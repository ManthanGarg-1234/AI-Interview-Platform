import { useEffect, useState } from 'react';
import { Target, FileText, Activity, RefreshCw } from 'lucide-react';
import toast from 'react-hot-toast';
import { getAdminResumes, getAdminAssessments, getAdminApplications } from '@/services/admin.service';

export default function AdminAtsPage() {
  const [loading, setLoading] = useState(true);
  const [resumes, setResumes] = useState<{ resumes: unknown[]; total: number }>({ resumes: [], total: 0 });
  const [assessments, setAssessments] = useState<{ assessments: unknown[]; total: number }>({ assessments: [], total: 0 });
  const [applications, setApplications] = useState<{ applications: unknown[]; total: number; statusCounts?: Record<string, number> }>({ applications: [], total: 0 });

  const load = async () => {
    setLoading(true);
    try {
      const [resumeData, assessmentData, applicationData] = await Promise.all([
        getAdminResumes({ page: 1, limit: 10 }),
        getAdminAssessments({ page: 1, limit: 10 }),
        getAdminApplications({ page: 1, limit: 10 }),
      ]);
      setResumes({ resumes: resumeData.resumes || [], total: resumeData.total || 0 });
      setAssessments({ assessments: assessmentData.assessments || [], total: assessmentData.total || 0 });
      setApplications(applicationData);
    } catch {
      toast.error('Could not load ATS administration data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white">ATS & Application Management</h1>
          <p className="mt-1 text-sm text-slate-400">Monitor resume parsing, technical assessments, and application activity.</p>
        </div>
        <button type="button" onClick={load} className="btn-secondary text-xs"><RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />Refresh</button>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="card p-5"><div className="flex items-center gap-2 text-slate-400 text-xs"><FileText className="h-4 w-4" />Resumes</div><p className="mt-2 text-2xl font-bold text-white">{resumes.total}</p></div>
        <div className="card p-5"><div className="flex items-center gap-2 text-slate-400 text-xs"><Target className="h-4 w-4" />Assessments</div><p className="mt-2 text-2xl font-bold text-white">{assessments.total}</p></div>
        <div className="card p-5"><div className="flex items-center gap-2 text-slate-400 text-xs"><Activity className="h-4 w-4" />Applications</div><p className="mt-2 text-2xl font-bold text-white">{applications.total}</p></div>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card p-5">
          <h2 className="font-semibold text-white">Recent Applications</h2>
          {applications.applications.length === 0 ? <p className="mt-3 text-sm text-slate-400">No application records.</p> : (
            <div className="mt-3 space-y-2">{applications.applications.map((item: unknown, index) => {
              const app = item as { companyName?: string; jobTitle?: string; status?: string };
              return <div key={index} className="flex items-center justify-between rounded-lg border border-surface-border p-3 text-sm"><span className="text-slate-300">{app.companyName} · {app.jobTitle}</span><span className="badge badge-slate">{app.status}</span></div>;
            })}</div>
          )}
        </section>
        <section className="card p-5">
          <h2 className="font-semibold text-white">Status Distribution</h2>
          <div className="mt-3 flex flex-wrap gap-2">{Object.entries(applications.statusCounts || {}).map(([status, count]) => <span key={status} className="badge badge-slate">{status}: {count}</span>)}</div>
        </section>
      </div>
    </div>
  );
}
