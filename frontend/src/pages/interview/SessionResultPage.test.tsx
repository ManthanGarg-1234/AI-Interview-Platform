import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import SessionResultPage from './SessionResultPage';
import { sessionAPI as actualSessionAPI } from '@/services/api';
import type { HTMLAttributes, PropsWithChildren } from 'react';

const sessionAPI = vi.mocked(actualSessionAPI);

const { toastError } = vi.hoisted(() => ({ toastError: vi.fn() }));
vi.mock('react-hot-toast', () => ({
  default: Object.assign(vi.fn(), { error: toastError, success: vi.fn() }),
}));
vi.mock('@/services/api', () => ({
  sessionAPI: {
    getById: vi.fn(),
    retryEvaluation: vi.fn(),
    retryFailedEvaluations: vi.fn(),
  },
}));
vi.mock('@/context', () => ({
  useAppContext: () => ({ theme: 'dark' }),
}));
vi.mock('@/components/ShareReportCard', () => ({
  default: () => null,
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
}));
vi.mock('recharts', () => {
  const Chart = ({ children }: PropsWithChildren) => <div>{children}</div>;
  const Part = () => null;
  return {
    RadarChart: Chart,
    Radar: Part,
    PolarGrid: Part,
    PolarAngleAxis: Part,
    ResponsiveContainer: Chart,
    BarChart: Chart,
    Bar: Part,
    XAxis: Part,
    YAxis: Part,
    Tooltip: Part,
    Cell: Part,
  };
});

describe('SessionResultPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('shows a processing screen until evaluation completes, then reveals the report automatically', async () => {
    const pendingSession = {
      overallScore: null,
      evaluationStatus: 'pending',
      interviewId: { jobTitle: 'Software Engineer', questions: [] },
      answers: [{
        _id: 'answer-1',
        questionText: 'How do you handle retries?',
        answerText: 'I use bounded retries.',
        aiScore: null,
        evaluationStatus: 'pending',
      }],
    };
    const completedSession = {
      ...pendingSession,
      overallScore: 80,
      overallFeedback: 'Strong answer.',
      evaluationStatus: 'complete',
      answers: [{
        ...pendingSession.answers[0],
        aiScore: 8,
        aiFeedback: 'Clear and concise.',
        evaluationStatus: 'complete',
      }],
    };
    sessionAPI.getById
      .mockResolvedValueOnce({ data: { session: pendingSession } } as never)
      .mockResolvedValueOnce({ data: { session: completedSession } } as never);
    vi.useFakeTimers();

    render(
      <MemoryRouter initialEntries={['/sessions/session-1/results']}>
        <Routes>
          <Route path="/sessions/:id/results" element={<SessionResultPage />} />
        </Routes>
      </MemoryRouter>
    );

    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(screen.getByRole('heading', { name: /preparing your interview report/i })).toBeInTheDocument();
    expect(screen.queryByText(/question-by-question review/i)).not.toBeInTheDocument();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(3000);
    });

    expect(screen.getByRole('heading', { name: /strong/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /how do you handle retries/i }));
    expect(screen.getByText('Clear and concise.')).toBeInTheDocument();
  });

  it('shows a recoverable error when the results request fails', async () => {
    sessionAPI.getById.mockRejectedValueOnce(new Error('network error'));
    render(
      <MemoryRouter initialEntries={['/sessions/session-1/results']}>
        <Routes>
          <Route path="/sessions/:id/results" element={<SessionResultPage />} />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByRole('alert')).toHaveTextContent('Results could not be loaded');
    expect(screen.getByRole('link', { name: /back to history/i })).toHaveAttribute('href', '/sessions');
    expect(toastError).toHaveBeenCalledWith('Failed to load interview results.');
  });

  it('offers one-click retry and avoids showing empty chart data as zero scores', async () => {
    const session = {
      overallScore: null,
      evaluationStatus: 'failed',
      interviewId: {
        jobTitle: 'Software Engineer',
        questions: [{ _id: 'question-1', category: 'technical' }],
      },
      answers: [{
        _id: 'answer-1',
        questionId: 'question-1',
        questionText: 'How do you handle retries?',
        answerText: 'I use bounded retries.',
        aiScore: null,
        evaluationStatus: 'failed',
        retryAttempts: [],
        notes: '',
        improvedAnswerDraft: '',
      }],
      strengths: [],
      areasForImprovement: [],
      skillEvaluation: [],
    };
    sessionAPI.getById.mockResolvedValue({ data: { session } } as never);
    sessionAPI.retryFailedEvaluations.mockResolvedValue({ status: 202 } as never);

    render(
      <MemoryRouter initialEntries={['/sessions/session-1/results']}>
        <Routes>
          <Route path="/sessions/:id/results" element={<SessionResultPage />} />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByText('Evaluation unavailable!')).toBeInTheDocument();
    expect(screen.getByText(/No answers were evaluated/)).toBeInTheDocument();
    expect(screen.getByText(/Question scores will appear after answers are evaluated/)).toBeInTheDocument();
    expect(screen.queryByText('Q1')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /retry all failed \(1\)/i }));

    await waitFor(() => {
      expect(sessionAPI.retryFailedEvaluations).toHaveBeenCalledWith('session-1');
      expect(sessionAPI.getById).toHaveBeenCalledTimes(2);
    });
  });

  it('shows rubric evidence and the next improvement action', async () => {
    const session = {
      overallScore: 7,
      evaluationStatus: 'complete',
      interviewId: {
        jobTitle: 'Software Engineer',
        questions: [{ _id: 'question-1', category: 'technical' }],
      },
      answers: [{
        _id: 'answer-1',
        questionId: 'question-1',
        questionText: 'How do you handle retries?',
        answerText: 'I use bounded retries with exponential backoff.',
        aiScore: 7,
        evaluationStatus: 'complete',
        retryAttempts: [],
        notes: '',
        improvedAnswerDraft: '',
        evaluation: {
          status: 'partially_correct',
          confidence: 'medium',
          evidenceSufficiency: 'sufficient',
          dimensions: [{
            name: 'Reliability',
            score: 7,
            assessment: 'The retry strategy is sound.',
            evidence: 'bounded retries with exponential backoff',
            suggestion: 'Explain how you cap total latency.',
          }],
        },
      }],
      strengths: [],
      areasForImprovement: [],
      skillEvaluation: [],
    };
    sessionAPI.getById.mockResolvedValue({ data: { session } } as never);

    render(
      <MemoryRouter initialEntries={['/sessions/session-1/results']}>
        <Routes>
          <Route path="/sessions/:id/results" element={<SessionResultPage />} />
        </Routes>
      </MemoryRouter>
    );

    fireEvent.click(await screen.findByRole('button', { name: /how do you handle retries/i }));

    const rubric = await screen.findByRole('region', { name: /rubric breakdown/i });
    expect(rubric).toHaveTextContent('Reliability');
    expect(within(rubric).getByText(/bounded retries with exponential backoff/i)).toBeInTheDocument();
    expect(within(rubric).getByText(/Explain how you cap total latency/i)).toBeInTheDocument();
  });
});
