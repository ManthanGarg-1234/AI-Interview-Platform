/**
 * pages/admin/AdminAtsPage.jsx — Placeholder
 * Will manage Applicant Tracking System (ATS) features and metrics.
 */
import { Target } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function AdminAtsPage() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center py-8">
      <section className="card cp-admin-ats-empty w-full max-w-2xl p-8 text-center sm:p-10" aria-labelledby="admin-ats-title">
        <div className="mx-auto mb-5 grid h-14 w-14 place-items-center rounded-2xl border border-brand-500/20 bg-brand-500/10 text-brand-400">
          <Target size={26} aria-hidden="true" />
        </div>
        <p className="cp-panel-kicker mx-auto">Admin workspace</p>
        <h1 id="admin-ats-title" className="mt-3 text-xl font-bold">ATS Management</h1>
        <p className="mx-auto mt-3 max-w-md text-sm text-slate-400">
          Applicant tracking tools are not available yet. You can continue reviewing candidate resumes and parsing status in the resume workspace.
        </p>
        <span className="mt-5 inline-flex rounded-full border border-brand-500/20 bg-brand-500/10 px-3 py-1 text-xs font-semibold text-brand-400">Coming soon</span>
        <div className="mt-6">
          <Link to="/admin/resumes" className="btn-secondary inline-flex">Open resume workspace</Link>
        </div>
      </section>
    </div>
  );
}
