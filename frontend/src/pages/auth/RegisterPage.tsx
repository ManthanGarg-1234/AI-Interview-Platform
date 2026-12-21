import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, LoaderCircle, LockKeyhole, Mail, UserRound } from 'lucide-react';
import { FcGoogle } from 'react-icons/fc';
import { useAuthStore } from '@/store/authStore';
import type { ChangeEvent, FormEvent } from 'react';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PASSWORD_PATTERN = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;
const GOOGLE_ERROR_MESSAGES: Record<string, string> = {
  cancelled: 'Google sign-in was cancelled. You can try again.',
  unverified: 'Please use a verified Google email address.',
  inactive: 'This account is currently unavailable. Contact support.',
  failed: 'Google sign-in could not be completed. Please try again.',
};

export default function RegisterPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const register = useAuthStore((state) => state.register);
  const isLoading = useAuthStore((state) => state.isLoading);
  const googleLoginUrl = `${import.meta.env.VITE_API_URL || '/api'}/auth/google`;
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState('');
  const googleError = searchParams.get('googleError');
  const googleErrorMessage = googleError
    ? GOOGLE_ERROR_MESSAGES[googleError] || 'Google sign-in could not be completed. Please try again.'
    : '';

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    setFormError('');
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError('');

    const name = form.name.trim();
    const email = form.email.trim();
    if (name.length < 2 || name.length > 50) {
      return setFormError('Name must be between 2 and 50 characters.');
    }
    if (!EMAIL_PATTERN.test(email)) return setFormError('Please enter a valid email address.');
    if (!PASSWORD_PATTERN.test(form.password)) {
      return setFormError('Use at least 8 characters with an uppercase letter, a lowercase letter, and a number.');
    }

    const result = await register({ name, email, password: form.password });
    if (result.success) {
      navigate('/dashboard', { replace: true });
    } else {
      setFormError(result.message || 'Unable to create your account. Please try again.');
    }
  };

  return (
    <div>
      <span className="mb-3 block text-xs font-bold uppercase tracking-[.14em] text-[var(--cp-brand)]">Start preparing</span>
      <h2 className="font-display text-3xl font-semibold tracking-tight text-[var(--cp-text)]">Create your account</h2>
      <p className="mt-2 text-sm leading-6 text-[var(--cp-text-muted)]">
        Build a focused practice routine around the role you want.
      </p>

      {googleErrorMessage && (
        <p role="alert" className="mt-5 rounded-xl border border-red-500/20 bg-red-500/10 px-3.5 py-3 text-sm text-[var(--cp-danger)]">
          {googleErrorMessage}
        </p>
      )}

      <a href={googleLoginUrl} className="btn-secondary mt-6 w-full">
        <FcGoogle aria-hidden="true" className="h-5 w-5" />
        Continue with Google
      </a>

      <div className="my-6 flex items-center gap-3 text-xs text-[var(--cp-text-subtle)]">
        <span className="h-px flex-1 bg-[rgb(var(--cp-border))]" />
        or sign up with email
        <span className="h-px flex-1 bg-[rgb(var(--cp-border))]" />
      </div>

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div>
          <label htmlFor="register-name" className="form-label text-[var(--cp-text)]">Full name</label>
          <div className="relative">
            <UserRound aria-hidden="true" size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--cp-text-subtle)]" />
            <input
              id="register-name"
              name="name"
              type="text"
              autoComplete="name"
              value={form.name}
              onChange={handleChange}
              placeholder="Your name"
              maxLength={50}
              className="form-input pl-10"
              aria-invalid={Boolean(formError)}
              aria-describedby={formError ? 'register-form-error' : undefined}
              required
            />
          </div>
        </div>

        <div>
          <label htmlFor="register-email" className="form-label text-[var(--cp-text)]">Email address</label>
          <div className="relative">
            <Mail aria-hidden="true" size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--cp-text-subtle)]" />
            <input
              id="register-email"
              name="email"
              type="email"
              autoComplete="email"
              value={form.email}
              onChange={handleChange}
              placeholder="you@example.com"
              className="form-input pl-10"
              aria-invalid={Boolean(formError)}
              aria-describedby={formError ? 'register-form-error' : undefined}
              required
            />
          </div>
        </div>

        <div>
          <label htmlFor="register-password" className="form-label text-[var(--cp-text)]">Password</label>
          <div className="relative">
            <LockKeyhole aria-hidden="true" size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--cp-text-subtle)]" />
            <input
              id="register-password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              value={form.password}
              onChange={handleChange}
              placeholder="Create a password"
              className="form-input pl-10 pr-12"
              aria-invalid={Boolean(formError)}
              aria-describedby={formError ? 'register-form-error' : 'password-requirements'}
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
          <p id="password-requirements" className="mt-1.5 text-xs leading-5 text-[var(--cp-text-subtle)]">
            At least 8 characters, including uppercase, lowercase, and a number.
          </p>
        </div>

        {formError && (
          <p id="register-form-error" role="alert" className="rounded-xl border border-red-500/20 bg-red-500/10 px-3.5 py-3 text-sm text-[var(--cp-danger)]">
            {formError}
          </p>
        )}

        <button type="submit" className="btn-primary mt-2 w-full" disabled={isLoading}>
          {isLoading ? <LoaderCircle size={17} className="animate-spin" aria-hidden="true" /> : null}
          {isLoading ? 'Creating account…' : 'Create account'}
          {!isLoading ? <ArrowRight size={17} aria-hidden="true" /> : null}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-[var(--cp-text-muted)]">
        Already have an account?{' '}
        <Link to="/login" className="font-semibold text-[var(--cp-brand)] transition-colors hover:underline">
          Sign in
        </Link>
      </p>
    </div>
  );
}
