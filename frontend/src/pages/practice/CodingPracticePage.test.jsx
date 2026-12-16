import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import CodingPracticePage from './CodingPracticePage';

const { getDashboard, getCategories, getAnalytics, getQuestions, submitAnswer } = vi.hoisted(() => ({
  getDashboard: vi.fn(),
  getCategories: vi.fn(),
  getAnalytics: vi.fn(),
  getQuestions: vi.fn(),
  submitAnswer: vi.fn(),
}));

vi.mock('@/services/api', () => ({
  practiceAPI: {
    getDashboard,
    getCategories,
    getAnalytics,
    getQuestions,
    submitAnswer,
    updateProgress: vi.fn(),
    revealAnswer: vi.fn(),
    getHint: vi.fn(),
  },
}));

const question = {
  _id: 'question-1',
  title: 'Combined average 1',
  difficulty: 'Easy',
  sheet: 'Averages',
  topic: 'Mean',
  mode: 'INTERNAL',
  practiceType: 'numeric',
  content: 'What is the new average?',
  options: [],
  destinations: [],
  tags: [],
  progress: { status: 'not_started', bookmarked: false, notes: '' },
};

const renderPage = () => render(
  <MemoryRouter>
    <CodingPracticePage />
  </MemoryRouter>
);

describe('CodingPracticePage', () => {
  afterEach(cleanup);

  beforeEach(() => {
    vi.clearAllMocks();
    getDashboard.mockResolvedValue({
      data: { data: { total: 1, attempted: 0, solved: 0, bookmarked: 0, completion: 0 } },
    });
    getCategories.mockResolvedValue({
      data: {
        data: [{
          id: 'quantitative-aptitude',
          name: 'Quantitative Aptitude',
          description: 'Practice placement aptitude.',
          sheetCount: 1,
          total: 1,
          completed: 0,
          progress: 0,
          sheets: [{ title: 'Averages' }],
        }],
      },
    });
    getAnalytics.mockResolvedValue({ data: { analytics: null } });
    getQuestions.mockResolvedValue({
      data: { data: [question], pagination: { page: 1, limit: 20, total: 1, pages: 1 } },
    });
  });

  test('selecting a preparation path filters questions and scrolls to the library', async () => {
    const scrollIntoView = vi.fn();
    Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', { configurable: true, value: scrollIntoView });
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: /Quantitative Aptitude/ }));

    await waitFor(() => {
      expect(getQuestions).toHaveBeenLastCalledWith(expect.objectContaining({ category: 'quantitative-aptitude' }));
    });
    expect(scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' });
  });

  test('submits a numeric answer and renders the correctness result', async () => {
    submitAnswer.mockResolvedValue({
      data: {
        data: {
          correct: true,
          answer: '18.3333',
          explanation: 'Add the existing and new scores, then divide by six.',
          progress: { status: 'solved' },
        },
      },
    });
    const user = userEvent.setup();
    renderPage();

    const answerInput = await screen.findByLabelText('Your numerical answer for Combined average 1');
    await user.type(answerInput, '18.33');
    await user.click(screen.getByRole('button', { name: 'Check answer' }));

    await waitFor(() => expect(submitAnswer).toHaveBeenCalledWith('question-1', '18.33'));
    expect(await screen.findByText('Correct')).toBeInTheDocument();
    expect(screen.getByText('Add the existing and new scores, then divide by six.')).toBeInTheDocument();
  });
});
