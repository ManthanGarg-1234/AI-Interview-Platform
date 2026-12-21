import { Link, useNavigate } from 'react-router-dom';
import { ShieldOff, ArrowLeft, LayoutDashboard } from 'lucide-react';
import { useAdminAuth } from '@/context';

interface AdminAccessDeniedPageProps {
  requiredPermission?: string;
}

export default function AdminAccessDeniedPage({ requiredPermission }: AdminAccessDeniedPageProps) {
  const navigate = useNavigate();
  const { admin } = useAdminAuth();

  return (
    <div className="flex min-h-[70vh] items-center justify-center px-4 py-12">
      <div className="card max-w-md w-full p-8 text-center">
        <div className="mx-auto mb-5 grid h-14 w-14 place-items-center rounded-2xl bg-[var(--cp-danger-soft)] text-[var(--cp-danger-ink)]">
          <ShieldOff size={28} aria-hidden="true" />
        </div>
        <h1 className="font-display text-2xl font-bold text-ink">Permission Required</h1>
        <p className="mt-2 text-sm leading-6 text-ink-muted">
          Your administrator role (<span className="font-semibold text-ink">{admin?.role || 'unknown'}</span>) does not include
          {requiredPermission ? ` the "${requiredPermission}" permission` : ' permission'} required for this section.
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
          <Link to="/admin" className="btn-primary inline-flex items-center justify-center gap-2">
            <LayoutDashboard size={16} aria-hidden="true" />
            Admin Console
          </Link>
        </div>
      </div>
    </div>
  );
}
