import { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Shield, Mail, Lock, Eye, EyeOff, AlertCircle, Loader2 } from 'lucide-react';
import { useAdminAuth } from '@/context';
import ThemeToggle from '@/components/ui/ThemeToggle';
import type { ChangeEvent, FormEvent } from 'react';

export default function AdminLoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { adminLogin, isLoading, error, clearError, isAdminAuthenticated } = useAdminAuth();

  const [form, setForm] = useState({ email: '', password: '' });
  const [showPass, setShowPass] = useState(false);
  const [formError, setFormError] = useState('');

  const getSafeAdminTarget = () => {
    const from = location.state?.from;
    return typeof from === 'string' && from.startsWith('/admin') && !from.startsWith('/admin/login')
      ? from
      : '/admin';
  };

  useEffect(() => {
    if (isAdminAuthenticated) navigate(getSafeAdminTarget(), { replace: true });
  }, [isAdminAuthenticated, navigate]);

  useEffect(() => {
    if (error) setFormError(error);
  }, [error]);

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    setFormError('');
    clearError();
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError('');

    if (!form.email.trim()) return setFormError('Email is required.');
    if (!form.password.trim()) return setFormError('Password is required.');

    const result = await adminLogin({ email: form.email.trim(), password: form.password });
    if (result.success) {
      navigate(getSafeAdminTarget(), { replace: true });
    } else {
      setFormError(result.message || 'Unable to sign in. Please try again.');
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-surface p-4 text-ink">
      <div className="absolute right-4 top-4 z-20"><ThemeToggle /></div>

      <main className="w-full max-w-md space-y-5">
        <div className="flex justify-center">
          <span className="badge badge-brand">
            <Shield size={13} aria-hidden="true" />
            Admin access only
          </span>
        </div>

        <div className="card p-6 sm:p-8">
          <div className="mb-7 text-center">
            <div className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-xl bg-[var(--cp-primary)] text-[var(--cp-primary-ink)]">
              <Shield size={22} aria-hidden="true" />
            </div>
            <h1 className="font-display text-2xl font-bold text-ink">Admin Console</h1>
            <p className="mt-1 text-sm text-ink-muted">Sign in with authorized administrator credentials</p>
          </div>

          {formError && (
            <div
              role="alert"
              className="mb-5 flex items-start gap-2.5 rounded-lg border border-[color-mix(in_srgb,var(--cp-danger)_28%,transparent)] bg-[var(--cp-danger-soft)] px-3.5 py-3 text-sm text-[var(--cp-danger-ink)]"
            >
              <AlertCircle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
              <p>{formError}</p>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4" id="admin-login-form">
            <div>
              <label htmlFor="admin-email" className="form-label">Admin Email</label>
              <div className="relative">
                <Mail size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-subtle" aria-hidden="true" />
                <input
                  id="admin-email"
                  type="email"
                  name="email"
                  value={form.email}
                  onChange={handleChange}
                  placeholder="admin@hirepulse.local"
                  className="form-input pl-10"
                  autoComplete="email"
                  autoFocus
                  required
                />
              </div>
            </div>

            <div>
              <label htmlFor="admin-password" className="form-label">Password</label>
              <div className="relative">
                <Lock size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-subtle" aria-hidden="true" />
                <input
                  id="admin-password"
                  type={showPass ? 'text' : 'password'}
                  name="password"
                  value={form.password}
                  onChange={handleChange}
                  placeholder="Enter admin password"
                  className="form-input pl-10 pr-10"
                  autoComplete="current-password"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPass(!showPass)}
                  className="absolute right-2.5 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded text-ink-muted hover:text-ink"
                  aria-label={showPass ? 'Hide password' : 'Show password'}
                >
                  {showPass ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
                </button>
              </div>
            </div>

            <button id="admin-login-btn" type="submit" disabled={isLoading} className="btn-primary w-full mt-2">
              {isLoading ? (
                <>
                  <Loader2 size={16} className="animate-spin" aria-hidden="true" /> Authenticating…
                </>
              ) : (
                <>
                  <Shield size={16} aria-hidden="true" /> Sign In as Admin
                </>
              )}
            </button>
          </form>

          <p className="mt-6 text-center text-xs text-ink-muted">
            Restricted to authorized administrators. Activity is monitored and logged.
          </p>
        </div>

        <p className="text-center">
          <Link to="/" className="text-xs font-medium text-ink-muted hover:text-ink">
            ← Back to main site
          </Link>
        </p>
      </main>
    </div>
  );
}
