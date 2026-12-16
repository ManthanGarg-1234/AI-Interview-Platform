import { render, screen } from '@testing-library/react';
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
          { subject: 'DBMS', attempts: 1, latestAccuracy: 75, averageAccuracy: 75 },
          { subject: 'System Design', attempts: 0, latestAccuracy: null, averageAccuracy: null },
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
});
