import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { HTMLAttributes } from 'react';
import JobMatchExplorerPage from './JobMatchExplorerPage';

const { getResumes, getProfile } = vi.hoisted(() => ({
  getResumes: vi.fn(),
  getProfile: vi.fn(),
}));

vi.mock('@/services/api', () => ({
  resumeAPI: { getAll: getResumes },
  userAPI: { getProfile },
}));
vi.mock('@/components/ResumeAtsPanel', () => ({
  default: ({ resumeId, defaultRole, mode }: HTMLAttributes<HTMLDivElement> & { resumeId: string; defaultRole: string; mode: 'match' | 'skills' }) => (
    <div data-testid="ats-panel">{resumeId}:{defaultRole}:{mode}</div>
  ),
}));

describe('job match and skill gap explorer', () => {
  beforeEach(() => {
    getResumes.mockResolvedValue({
      data: {
        resumes: [
          { _id: 'resume-pending', originalName: 'Draft.pdf', parseStatus: 'pending' },
          { _id: 'resume-ready', originalName: 'Resume.pdf', parseStatus: 'parsed' },
        ],
      },
    });
    getProfile.mockResolvedValue({ data: { user: { profile: { targetRoles: ['Data Analyst'] } } } });
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("uses the existing ATS analysis with the candidate's parsed resume and saved target role", async () => {
    render(<MemoryRouter><JobMatchExplorerPage /></MemoryRouter>);

    expect(await screen.findByTestId('ats-panel')).toHaveTextContent('resume-ready:Data Analyst:match');
    expect(screen.getByRole('heading', { name: 'Job description match explorer' })).toBeInTheDocument();
  });

  it('exposes the same evidence analysis through the skill-gap view', async () => {
    render(<MemoryRouter><JobMatchExplorerPage mode="skills" /></MemoryRouter>);

    expect(await screen.findByTestId('ats-panel')).toHaveTextContent('resume-ready:Data Analyst:skills');
    expect(screen.getByRole('heading', { name: 'Skill gap analyzer' })).toBeInTheDocument();
  });
});
