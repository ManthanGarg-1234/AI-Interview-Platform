import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import InterviewSessionPage from './InterviewSessionPage';
import { interviewAPI as actualInterviewAPI, sessionAPI as actualSessionAPI } from '@/services/api';
import type { HTMLAttributes, PropsWithChildren } from 'react';

const interviewAPI = vi.mocked(actualInterviewAPI);
const sessionAPI = vi.mocked(actualSessionAPI);

const { toastError } = vi.hoisted(() => ({ toastError: vi.fn() }));
vi.mock('react-hot-toast', () => ({
  default: Object.assign(vi.fn(), {
    error: toastError,
    success: vi.fn(),
    loading: vi.fn(),
  }),
}));
vi.mock('socket.io-client', () => ({
  io: () => ({ on: vi.fn(), emit: vi.fn(), disconnect: vi.fn() }),
}));
vi.mock('framer-motion', () => ({
  useReducedMotion: () => false,
  motion: {
    div: ({
      children,
      initial: _initial,
      animate: _animate,
      exit: _exit,
      transition: _transition,
      ...props
    }: PropsWithChildren<HTMLAttributes<HTMLDivElement> & {
      initial?: unknown;
      animate?: unknown;
      exit?: unknown;
      transition?: unknown;
    }>) => <div {...props}>{children}</div>,
  },
  AnimatePresence: ({ children }: PropsWithChildren) => <>{children}</>,
}));
vi.mock('@/services/api', () => ({
  interviewAPI: { getById: vi.fn() },
  sessionAPI: {
    start: vi.fn(),
    submitAnswer: vi.fn(),
    generateFollowUp: vi.fn(),
    complete: vi.fn(),
  },
}));

const interview = (questions: Array<{ _id: string; questionText: string; category: string; difficulty: string }>) => ({
  _id: 'interview-1',
  jobTitle: 'Backend Engineer',
  experienceLevel: 'mid',
  questions,
});
const question = (id: string, questionText: string, category = 'technical') => ({
  _id: id,
  questionText,
  category,
  difficulty: 'medium',
});

function renderSession() {
  return render(
    <MemoryRouter initialEntries={['/interviews/interview-1/session']}>
      <Routes>
        <Route path="/interviews/:id/session" element={<InterviewSessionPage />} />
        <Route path="/sessions/:id/results" element={<p>Results page</p>} />
      </Routes>
    </MemoryRouter>
  );
}

describe('InterviewSessionPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    interviewAPI.getById.mockResolvedValue({
      data: { interview: interview([question('q1', 'Describe a backend service.'), question('q2', 'How do you test an API?')]) },
    } as never);
    sessionAPI.start.mockResolvedValue({ data: { session: { _id: 'session-1', answers: [] } } } as never);
    sessionAPI.submitAnswer.mockResolvedValue({} as never);
    sessionAPI.generateFollowUp.mockResolvedValue({ data: { followUp: null } } as never);
    sessionAPI.complete.mockResolvedValue({} as never);
  });
  afterEach(cleanup);

  it('stays on the current question when saving an answer fails', async () => {
    const user = userEvent.setup();
    sessionAPI.submitAnswer.mockRejectedValueOnce(new Error('network error'));
    renderSession();

    await screen.findByText('Describe a backend service.');
    await user.type(screen.getByLabelText('Your Answer'), 'I built a reliable service.');
    await user.click(screen.getByRole('button', { name: /save & next/i }));

    await waitFor(() => expect(toastError).toHaveBeenCalledWith('Failed to save answer'));
    expect(screen.getByText('Describe a backend service.')).toBeInTheDocument();
    expect(screen.queryByText('How do you test an API?')).not.toBeInTheDocument();
  });

  it('restores and displays the persisted interview countdown', async () => {
    sessionAPI.start.mockResolvedValue({
      data: { session: { _id: 'session-1', answers: [], remainingSeconds: 600 } },
    } as never);
    renderSession();

    await screen.findByText('Describe a backend service.');
    expect(screen.getByLabelText('Time remaining 10:00')).toBeInTheDocument();
  });

  it('does not complete the session when the final answer fails to save', async () => {
    const user = userEvent.setup();
    interviewAPI.getById.mockResolvedValue({
      data: { interview: interview([question('q1', 'Describe a backend service.')]) },
    } as never);
    sessionAPI.submitAnswer.mockRejectedValueOnce(new Error('network error'));
    renderSession();

    await screen.findByText('Describe a backend service.');
    await user.type(screen.getByLabelText('Your Answer'), 'I built a reliable service.');
    await user.click(screen.getByRole('button', { name: /finish & get results/i }));

    await waitFor(() => expect(toastError).toHaveBeenCalledWith('Failed to save answer'));
    expect(sessionAPI.complete).not.toHaveBeenCalled();
    expect(screen.getByText('Describe a backend service.')).toBeInTheDocument();
  });

  it('saves a skipped final question before completing the session', async () => {
    const user = userEvent.setup();
    interviewAPI.getById.mockResolvedValue({
      data: { interview: interview([question('q1', 'Describe a backend service.')]) },
    } as never);
    renderSession();

    await screen.findByText('Describe a backend service.');
    await user.click(screen.getByRole('button', { name: /skip & finish/i }));

    await screen.findByText('Results page');
    expect(sessionAPI.submitAnswer).toHaveBeenCalledWith('session-1', expect.objectContaining({
      questionId: 'q1',
      answerText: '',
      skipped: true,
    }));
    expect(sessionAPI.complete).toHaveBeenCalledWith('session-1');
  });

  it('resumes at the first unanswered question', async () => {
    interviewAPI.getById.mockResolvedValue({
      data: { interview: interview([question('q1', 'First question?'), question('q2', 'Second question?')]) },
    } as never);
    sessionAPI.start.mockResolvedValue({
      data: { session: { _id: 'session-1', answers: [{ questionId: 'q1', answerText: 'Already answered', skipped: false }] } },
    } as never);
    renderSession();

    expect(await screen.findByText('Second question?')).toBeInTheDocument();
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '2');
    expect(screen.getByLabelText('Your Answer')).toHaveValue('');
  });

  it('allows STAR-only answers and retains a draft when navigating back', async () => {
    const user = userEvent.setup();
    interviewAPI.getById.mockResolvedValue({
      data: { interview: interview([question('q1', 'Tell me about a challenge.', 'behavioral'), question('q2', 'What is your testing approach?')]) },
    } as never);
    renderSession();

    await screen.findByText('Tell me about a challenge.');
    await user.type(screen.getByLabelText('Situation'), 'A service was failing under load.');
    expect(screen.getByRole('button', { name: /save & next/i })).toBeEnabled();
    await user.click(screen.getByRole('button', { name: /save & next/i }));
    await screen.findByText('What is your testing approach?');
    expect(sessionAPI.submitAnswer).toHaveBeenCalledWith('session-1', expect.objectContaining({
      answerText: 'Situation: A service was failing under load.',
    }));

    await user.type(screen.getByLabelText('Your Answer'), 'I add integration tests.');
    await user.click(screen.getByRole('button', { name: /previous/i }));
    await screen.findByText('Tell me about a challenge.');
    await user.click(screen.getByRole('button', { name: /save & next/i }));
    await screen.findByText('What is your testing approach?');
    expect(screen.getByLabelText('Your Answer')).toHaveValue('I add integration tests.');
  });
});
