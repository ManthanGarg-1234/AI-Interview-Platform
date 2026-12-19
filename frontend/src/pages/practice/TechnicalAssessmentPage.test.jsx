import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import TechnicalAssessmentPage from './TechnicalAssessmentPage';

const { getSubjects, getHistory } = vi.hoisted(() => ({
  getSubjects: vi.fn(),
  getHistory: vi.fn(),
}));

vi.mock('@/services/api', () => ({
  assessmentAPI: {
    getSubjects,
    getHistory,
    start: vi.fn(),
    submit: vi.fn(),
  },
}));

describe('TechnicalAssessmentPage', () => {
  beforeEach(() => {
    getSubjects.mockResolvedValue({
      data: {
        subjects: [
          {
            subject: 'DBMS',
            topics: ['Transactions & ACID', 'Concurrency & Isolation'],
            topicCounts: { 'Transactions & ACID': 1, 'Concurrency & Isolation': 1 },
            attempts: 1,
            latestAccuracy: 75,
            averageAccuracy: 75,
          },
          {
            subject: 'System Design',
            topics: ['Caching Strategies'],
            topicCounts: { 'Caching Strategies': 1 },
            attempts: 0,
            latestAccuracy: null,
            averageAccuracy: null,
          },
        ],
      },
    });
    getHistory.mockResolvedValue({ data: { assessments: [] } });
  });

  test('renders subject cards and accuracy stats', async () => {
    render(
      <MemoryRouter>
        <TechnicalAssessmentPage />
      </MemoryRouter>
    );

    expect(await screen.findByText('DBMS')).toBeInTheDocument();
    expect(screen.getByText('75%')).toBeInTheDocument();
    expect(screen.getByText('System Design')).toBeInTheDocument();
  });

  test('opens subject configuration and allows topic selection', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <TechnicalAssessmentPage />
      </MemoryRouter>
    );

    const configureButtons = await screen.findAllByRole('button', { name: 'Configure & Start' });
    await user.click(configureButtons[0]);
    expect(screen.getByRole('heading', { name: 'Configure DBMS' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Transactions & ACID' }));
    expect(screen.getByRole('button', { name: 'Transactions & ACID' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('option', { name: '4 questions' })).toBeEnabled();
  });
});
