import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import LoginPage from './LoginPage';
import RegisterPage from './RegisterPage';

const { login, register } = vi.hoisted(() => ({
  login: vi.fn(),
  register: vi.fn(),
}));

vi.mock('@/store/authStore', () => ({
  useAuthStore: (selector: (state: { login: typeof login; register: typeof register; isLoading: boolean }) => unknown) =>
    selector({ login, register, isLoading: false }),
}));

const renderAuthRoutes = (initialPath: string, page: 'login' | 'register') => render(
  <MemoryRouter initialEntries={[initialPath]}>
    <Routes>
      <Route path="/login" element={page === 'login' ? <LoginPage /> : <RegisterPage />} />
      <Route path="/register" element={page === 'register' ? <RegisterPage /> : <LoginPage />} />
      <Route path="/dashboard" element={<p>Dashboard destination</p>} />
    </Routes>
  </MemoryRouter>
);

describe('public authentication pages', () => {
  beforeEach(() => {
    login.mockResolvedValue({ success: true });
    register.mockResolvedValue({ success: true });
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('keeps Google OAuth and signs in with valid email credentials', async () => {
    const user = userEvent.setup();
    renderAuthRoutes('/login', 'login');

    expect(screen.getByRole('link', { name: /continue with google/i }).getAttribute('href')).toMatch(/\/api\/auth\/google$/);
    expect(screen.getByRole('link', { name: /use admin login/i })).toHaveAttribute('href', '/admin/login');
    await user.type(screen.getByLabelText('Email address'), 'candidate@example.com');
    await user.type(screen.getByLabelText('Password'), 'CorrectHorse1');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => expect(login).toHaveBeenCalledWith({
      email: 'candidate@example.com',
      password: 'CorrectHorse1',
    }));
    expect(await screen.findByText('Dashboard destination')).toBeInTheDocument();
  });

  it('shows login API failures without navigating away', async () => {
    const user = userEvent.setup();
    login.mockResolvedValue({ success: false, message: 'Invalid email or password.' });
    renderAuthRoutes('/login', 'login');

    await user.type(screen.getByLabelText('Email address'), 'candidate@example.com');
    await user.type(screen.getByLabelText('Password'), 'wrong-password');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password.');
    expect(screen.queryByText('Dashboard destination')).not.toBeInTheDocument();
  });

  it('rejects weak registration passwords before making an API request', async () => {
    const user = userEvent.setup();
    renderAuthRoutes('/register', 'register');

    await user.type(screen.getByLabelText('Full name'), 'Candidate User');
    await user.type(screen.getByLabelText('Email address'), 'candidate@example.com');
    await user.type(screen.getByLabelText('Password'), 'weakpass');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/uppercase letter, a lowercase letter, and a number/i);
    expect(register).not.toHaveBeenCalled();
  });

  it('surfaces Google OAuth callback errors and registers valid credentials', async () => {
    const user = userEvent.setup();
    renderAuthRoutes('/register?googleError=cancelled', 'register');

    expect(screen.getByRole('alert')).toHaveTextContent('Google sign-in was cancelled.');
    expect(screen.getByRole('link', { name: /continue with google/i }).getAttribute('href')).toMatch(/\/api\/auth\/google$/);
    await user.type(screen.getByLabelText('Full name'), 'Candidate User');
    await user.type(screen.getByLabelText('Email address'), 'candidate@example.com');
    await user.type(screen.getByLabelText('Password'), 'StrongPass1');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    await waitFor(() => expect(register).toHaveBeenCalledWith({
      name: 'Candidate User',
      email: 'candidate@example.com',
      password: 'StrongPass1',
    }));
    expect(await screen.findByText('Dashboard destination')).toBeInTheDocument();
  });
});
