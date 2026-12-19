import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ResumeAtsPanel from './ResumeAtsPanel';

const { scoreAgainstJob } = vi.hoisted(() => ({ scoreAgainstJob: vi.fn() }));
vi.mock('@/services/api', () => ({ resumeAPI: { scoreAgainstJob } }));

describe('resume job match analysis', () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('requires sufficient job description text and clearly labels keyword-only output', async () => {
    scoreAgainstJob.mockResolvedValueOnce({
      data: {
        success: true,
        data: {
          atsScore: 67,
          evaluationMode: 'keyword_only',
          summary: 'Keyword coverage estimate.',
          matchedKeywords: ['SQL'],
          missingKeywords: ['Python'],
          bulletRewrites: [],
          recommendedPractice: [],
        },
      },
    });
    render(<MemoryRouter><ResumeAtsPanel resumeId="resume-1" defaultRole="Data Analyst" /></MemoryRouter>);

    const submit = screen.getByRole('button', { name: 'Find my resume gaps' });
    expect(submit).toBeDisabled();
    fireEvent.change(screen.getByRole('textbox', { name: 'Target job description' }), {
      target: { value: 'A'.repeat(60) },
    });
    fireEvent.click(submit);

    await waitFor(() => expect(scoreAgainstJob).toHaveBeenCalledWith('resume-1', {
      jobTitle: 'Data Analyst',
      jobDescription: 'A'.repeat(60),
    }));
    expect(await screen.findByText('67/100')).toBeInTheDocument();
    expect(screen.getByText('Keywords not found in resume')).toBeInTheDocument();
    expect(screen.getByText(/may still be a skill you have/i)).toBeInTheDocument();

    scoreAgainstJob.mockRejectedValueOnce({ response: { data: { message: 'Analysis request failed.' } } });
    fireEvent.change(screen.getByRole('textbox', { name: 'Target job description' }), {
      target: { value: 'B'.repeat(60) },
    });
    fireEvent.click(submit);
    expect(await screen.findByRole('alert')).toHaveTextContent('Analysis request failed.');
    expect(screen.queryByText('67/100')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Retry analysis' })).toBeInTheDocument();
  });
});
