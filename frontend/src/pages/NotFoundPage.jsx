import { Link } from 'react-router-dom';
import { ArrowLeft, FileQuestion } from 'lucide-react';

export default function NotFoundPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-surface px-4 py-12">
      <div className="card max-w-md w-full p-8 text-center">
        <div className="mx-auto mb-5 grid h-14 w-14 place-items-center rounded-2xl bg-[var(--cp-primary-soft)] text-[var(--cp-primary-soft-ink)]">
          <FileQuestion size={28} aria-hidden="true" />
        </div>
        <h1 className="font-display text-2xl font-bold text-[var(--cp-text)]">Page not found</h1>
        <p className="mt-2 text-sm leading-6 text-[var(--cp-text-muted)]">
          The URL does not match a valid application page.
        </p>
        <Link to="/" className="btn-primary mt-6 inline-flex items-center justify-center gap-2">
          <ArrowLeft size={16} aria-hidden="true" />
          Back to HirePulseAI
        </Link>
      </div>
    </div>
  );
}
