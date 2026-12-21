import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import PlacementReadinessPage from './PlacementReadinessPage';

const { getReadiness, getSkills } = vi.hoisted(() => ({
  getReadiness: vi.fn(),
  getSkills: vi.fn(),
}));

vi.mock('@/services/api', () => ({
  careerIntelligenceAPI: {
    getReadiness,
    getSkills,
    refreshReadiness: vi.fn(),
  },
}));

describe('PlacementReadinessPage', () => {
  beforeEach(() => {
    getReadiness.mockResolvedValue({
      data: {
        readiness: {
          overallScore: 76,
          coverageRatio: 0.5,
          confidence: 'medium',
          missingAssessments: ['Core CS Knowledge'],
          explanation: 'Overall readiness averages 3 of 6 assessed pillars.',
          pillars: [
            { key: 'dsa', label: 'DSA & Problem Solving', score: 80, status: 'assessed', confidence: 'medium', freshness: 'fresh', explanation: 'Calculated from 3 evidence records.' },
            { key: 'core_cs', label: 'Core CS Knowledge', score: null, status: 'missing', confidence: 'none', freshness: 'none', explanation: 'No core cs knowledge evidence recorded yet.' },
          ],
          weaknesses: [],
          skillGaps: [],
          recommendedActions: [{ title: 'Establish baseline for Core CS Knowledge', reason: 'No evidence yet.', path: '/assessments' }],
        },
        history: [],
      },
    });
    getSkills.mockResolvedValue({ data: { skills: [] } });
  });

  test('renders readiness score and flags missing pillars without treating them as zero', async () => {
    render(
      <MemoryRouter>
        <PlacementReadinessPage />
      </MemoryRouter>
    );

    expect(await screen.findByText('76%')).toBeInTheDocument();
    expect(screen.getByText('DSA & Problem Solving')).toBeInTheDocument();
    expect(screen.getByText('Not assessed')).toBeInTheDocument();
  });
});
