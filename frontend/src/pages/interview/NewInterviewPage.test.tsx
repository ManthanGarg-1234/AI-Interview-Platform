import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import NewInterviewPage from './NewInterviewPage';
import { interviewAPI, resumeAPI, userAPI } from '@/services/api';
import type { HTMLAttributes, PropsWithChildren } from 'react';

const { navigate } = vi.hoisted(() => ({ navigate: vi.fn() }));
vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-router-dom')>();
  return { ...actual, useNavigate: () => navigate };
});
vi.mock('framer-motion', () => ({
  useReducedMotion: () => false,
  motion: {
    div: ({
      children,
      custom: _custom,
      variants: _variants,
      initial: _initial,
      animate: _animate,
      exit: _exit,
      transition: _transition,
      ...props
    }: PropsWithChildren<HTMLAttributes<HTMLDivElement> & {
      custom?: unknown;
      variants?: unknown;
      initial?: unknown;
      animate?: unknown;
      exit?: unknown;
      transition?: unknown;
    }>) => <div {...props}>{children}</div>,
  },
  AnimatePresence: ({ children }: PropsWithChildren) => <>{children}</>,
}));
vi.mock('@/services/api', () => ({
  interviewAPI: { create: vi.fn(), generateQuestions: vi.fn() },
  resumeAPI: { getAll: vi.fn() },
  userAPI: { getProfile: vi.fn(), updateLanguagePreferences: vi.fn() },
}));

describe('NewInterviewPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(resumeAPI.getAll).mockResolvedValue({ data: { resumes: [{ _id: 'resume-1', originalName: 'Backend CV.pdf', parseStatus: 'parsed', isDefault: true, createdAt: '2026-01-01' }] } } as never);
    vi.mocked(userAPI.getProfile).mockResolvedValue({ data: { user: { languagePreferences: {} } } } as never);
    vi.mocked(userAPI.updateLanguagePreferences).mockResolvedValue({} as never);
    vi.mocked(interviewAPI.create).mockResolvedValue({ data: { interview: { _id: 'interview-1' } } } as never);
    vi.mocked(interviewAPI.generateQuestions).mockResolvedValue({ data: { success: true } } as never);
  });
  afterEach(cleanup);

  it('creates a personalized interview with the selected resume and preferences, then starts it', async () => {
    const user = userEvent.setup();
    render(<MemoryRouter><NewInterviewPage /></MemoryRouter>);

    await user.type(screen.getByLabelText(/job title/i), 'Backend Engineer');
    await user.type(screen.getByLabelText(/job description/i), 'Build reliable backend APIs with Node.js, MongoDB, testing, and cloud deployment experience.');
    await user.click(screen.getByRole('button', { name: /next/i }));

    await user.selectOptions(screen.getByLabelText(/interview difficulty/i), 'advanced');
    await user.click(screen.getByRole('button', { name: 'Next' }));
    await user.click(await screen.findByRole('button', { name: /backend cv\.pdf/i }));
    await user.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByText('Backend Engineer')).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Interview setup progress' })).toBeInTheDocument();
    expect(screen.getByRole('listitem', { name: 'Review, current step' })).toBeInTheDocument();
    expect(screen.getByText('Difficulty')).toBeInTheDocument();
    expect(screen.getByText('advanced')).toBeInTheDocument();
    expect(screen.getByText('30 minutes')).toBeInTheDocument();
    expect(screen.getAllByText('English')).toHaveLength(2);
    await user.click(screen.getByRole('button', { name: /generate & start/i }));

    await waitFor(() => expect(vi.mocked(interviewAPI.create)).toHaveBeenCalledTimes(1));
    expect(vi.mocked(interviewAPI.create).mock.calls[0][0]).toMatchObject({ jobTitle: 'Backend Engineer', resumeId: 'resume-1', difficulty: 'advanced', questionTypes: ['technical', 'behavioral'] });
    await waitFor(() => expect(vi.mocked(interviewAPI.generateQuestions)).toHaveBeenCalledWith('interview-1'));
    expect(navigate).toHaveBeenCalledWith('/interviews/interview-1/session');
  }, 10000);

  it('retries failed generation on the saved draft instead of creating a duplicate', async () => {
    const user = userEvent.setup();
    vi.mocked(interviewAPI.generateQuestions)
      .mockRejectedValueOnce({ response: { data: { message: 'AI provider authentication failed. Please contact support.' } } })
      .mockResolvedValueOnce({ data: { success: true } } as never);
    render(<MemoryRouter><NewInterviewPage /></MemoryRouter>);

    await user.type(screen.getByLabelText(/job title/i), 'Backend Engineer');
    await user.type(screen.getByLabelText(/job description/i), 'Build reliable backend APIs with Node.js, MongoDB, testing, and cloud deployment experience.');
    await user.click(screen.getByRole('button', { name: /next/i }));
    await user.click(screen.getByRole('button', { name: 'Next' }));
    await user.click(screen.getByRole('button', { name: 'Next' }));
    await user.click(screen.getByRole('button', { name: /generate & start/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Your interview draft and original settings are saved.');
    expect(vi.mocked(interviewAPI.create)).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole('button', { name: /retry generation/i }));

    await waitFor(() => expect(vi.mocked(interviewAPI.generateQuestions)).toHaveBeenCalledTimes(2));
    expect(vi.mocked(interviewAPI.generateQuestions)).toHaveBeenNthCalledWith(1, 'interview-1');
    expect(vi.mocked(interviewAPI.generateQuestions)).toHaveBeenNthCalledWith(2, 'interview-1');
    expect(vi.mocked(interviewAPI.create)).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith('/interviews/interview-1/session');
  });
});
