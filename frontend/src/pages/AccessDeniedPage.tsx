import { Link, useNavigate } from 'react-router-dom';
import { ShieldAlert, ArrowLeft, LayoutDashboard } from 'lucide-react';
import { useAuth } from '@/hooks';

export default function AccessDeniedPage() {
  const navigate = useNavigate();
  const { user } = useAuth();

  return (
    <div className="flex min-h-[70vh] items-center justify-center px-4 py-12">
      <div className="card max-w-md w-full p-8 text-center">
        <div className="mx-auto mb-5 grid h-14 w-14 place-items-center rounded-2xl bg-[var(--cp-danger-soft)] text-[var(--cp-danger-ink)]">
          <ShieldAlert size={28} aria-hidden="true" />
        </div>
        <h1 className="font-display text-2xl font-bold text-[var(--cp-text)]">Access Denied</h1>
        <p className="mt-2 text-sm leading-6 text-[var(--cp-text-muted)]">
          {user?.role && user.role !== 'candidate'
            ? `Your current account role (${user.role}) does not have access to candidate-only preparation tools.`
            : 'You do not have permission to view this page.'}
        </p>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="btn-secondary inline-flex items-center justify-center gap-2"
          >
            <ArrowLeft size={16} aria-hidden="true" />
            Go Back
          </button>
          <Link to="/dashboard" className="btn-primary inline-flex items-center justify-center gap-2">
            <LayoutDashboard size={16} aria-hidden="true" />
            Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
