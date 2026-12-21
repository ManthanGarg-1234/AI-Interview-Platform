import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, LoaderCircle, LockKeyhole, Mail } from 'lucide-react';
import { FcGoogle } from 'react-icons/fc';
import { useAuthStore } from '@/store/authStore';
import type { ChangeEvent, FormEvent } from 'react';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const login = useAuthStore((state) => state.login);
  const isLoading = useAuthStore((state) => state.isLoading);
  const googleLoginUrl = `${import.meta.env.VITE_API_URL || '/api'}/auth/google`;
  const [form, setForm] = useState({ email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState('');

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    setFormError('');
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError('');

    const email = form.email.trim();
    if (!email) return setFormError('Email is required.');
    if (!EMAIL_PATTERN.test(email)) return setFormError('Please enter a valid email address.');
    if (!form.password) return setFormError('Password is required.');

    const result = await login({ email, password: form.password });
    if (result.success) {
      const from = location.state?.from;
      const safeTarget = typeof from === 'string' && from.startsWith('/') && !from.startsWith('//') && !from.startsWith('/admin')
        ? from
        : '/dashboard';
      navigate(safeTarget, { replace: true });
    } else {
      setFormError(result.message || 'Unable to sign in. Please try again.');
    }
  };

  return (
    <div>
      <span className="mb-3 block text-xs font-bold uppercase tracking-[.14em] text-[var(--cp-brand)]">Welcome back</span>
      <h2 className="font-display text-3xl font-semibold tracking-tight text-[var(--cp-text)]">Sign in to your account</h2>
      <p className="mt-2 text-sm leading-6 text-[var(--cp-text-muted)]">
        Pick up where you left off and keep your preparation moving.
      </p>

      <a href={googleLoginUrl} className="btn-secondary mt-7 w-full">
        <FcGoogle aria-hidden="true" className="h-5 w-5" />
        Continue with Google
      </a>

      <div className="my-6 flex items-center gap-3 text-xs text-[var(--cp-text-subtle)]">
        <span className="h-px flex-1 bg-[rgb(var(--cp-border))]" />
        or sign in with email
        <span className="h-px flex-1 bg-[rgb(var(--cp-border))]" />
      </div>

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div>
          <label htmlFor="login-email" className="form-label text-[var(--cp-text)]">Email address</label>
          <div className="relative">
            <Mail aria-hidden="true" size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--cp-text-subtle)]" />
            <input
              id="login-email"
              name="email"
              type="email"
              autoComplete="email"
              value={form.email}
              onChange={handleChange}
              placeholder="you@example.com"
              className="form-input pl-10"
              aria-invalid={Boolean(formError)}
              aria-describedby={formError ? 'login-form-error' : undefined}
              required
            />
          </div>
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between gap-3">
            <label htmlFor="login-password" className="form-label mb-0 text-[var(--cp-text)]">Password</label>
          </div>
          <div className="relative">
            <LockKeyhole aria-hidden="true" size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--cp-text-subtle)]" />
            <input
              id="login-password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              value={form.password}
              onChange={handleChange}
              placeholder="Enter your password"
              className="form-input pl-10 pr-12"
              aria-invalid={Boolean(formError)}
              aria-describedby={formError ? 'login-form-error' : undefined}
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword((visible) => !visible)}
              className="absolute right-2 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-[var(--cp-text-subtle)] transition hover:bg-[rgb(var(--cp-hover))] hover:text-[var(--cp-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cp-brand)]"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              aria-pressed={showPassword}
            >
              {showPassword ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
            </button>
          </div>
        </div>

        {formError && (
          <p id="login-form-error" role="alert" className="rounded-xl border border-red-500/20 bg-red-500/10 px-3.5 py-3 text-sm text-[var(--cp-danger)]">
            {formError}
          </p>
        )}

        <button type="submit" className="btn-primary mt-2 w-full" disabled={isLoading}>
          {isLoading ? <LoaderCircle size={17} className="animate-spin" aria-hidden="true" /> : null}
          {isLoading ? 'Signing in…' : 'Sign in'}
          {!isLoading ? <ArrowRight size={17} aria-hidden="true" /> : null}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-[var(--cp-text-muted)]">
        New to HirePulseAI?{' '}
        <Link to="/register" className="font-semibold text-[var(--cp-brand)] transition-colors hover:underline">
          Create an account
        </Link>
      </p>
      <p className="mt-3 text-center text-xs text-[var(--cp-text-muted)]">
        Admin account?{' '}
        <Link to="/admin/login" className="font-semibold text-[var(--cp-brand)] transition-colors hover:underline">
          Use admin login
        </Link>
      </p>
    </div>
  );
}
