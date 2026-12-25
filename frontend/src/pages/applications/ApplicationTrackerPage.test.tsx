import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ApplicationTrackerPage from './ApplicationTrackerPage';

const { getAllApplications, createApplication, updateApplication, deleteApplication, getResumes, getSessions, getTimezone, toast } = vi.hoisted(() => {
  const toast = Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() });
  return {
    getAllApplications: vi.fn(),
    createApplication: vi.fn(),
    updateApplication: vi.fn(),
    deleteApplication: vi.fn(),
    getResumes: vi.fn(),
    getSessions: vi.fn(),
    getTimezone: vi.fn(),
    toast,
  };
});

vi.mock('@/services/api', () => ({
  applicationAPI: {
    getAll: getAllApplications,
    create: createApplication,
    update: updateApplication,
    delete: deleteApplication,
  },
  resumeAPI: { getAll: getResumes },
  sessionAPI: { getAll: getSessions },
  userAPI: { getTimezone, updateTimezone: vi.fn() },
}));
vi.mock('react-hot-toast', () => ({ default: toast }));

const sampleApplication = {
  _id: 'application-1',
  companyName: 'Northstar',
  jobTitle: 'Frontend Engineer',
  status: 'interview',
  applicationDate: '2026-11-20T00:00:00.000Z',
  linkedSessionIds: [],
  interviewSchedule: [],
};

describe('job application tracker', () => {
  beforeEach(() => {
    getAllApplications.mockResolvedValue({
      data: { applications: [sampleApplication], summary: { interview: 1 }, totalPages: 1 },
    });
    getResumes.mockResolvedValue({ data: { resumes: [] } });
    getSessions.mockResolvedValue({ data: { sessions: [] } });
    getTimezone.mockResolvedValue({ data: { timezone: 'UTC' } });
    createApplication.mockResolvedValue({ data: { success: true } });
    updateApplication.mockResolvedValue({ data: { success: true } });
    deleteApplication.mockResolvedValue({ data: { success: true } });
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('loads persisted applications and supports a Kanban view', async () => {
    const user = userEvent.setup();
    render(<ApplicationTrackerPage />);

    expect(await screen.findByText('Frontend Engineer')).toBeInTheDocument();
    expect(screen.getByText('Northstar')).toBeInTheDocument();
    expect(screen.getAllByText('1').length).toBeGreaterThan(0);

    await user.click(screen.getByRole('button', { name: 'Kanban view' }));
    expect(screen.getByRole('region', { name: 'Interview applications' })).toBeInTheDocument();
  });

  it('creates an application through the API and refreshes the list', async () => {
    const user = userEvent.setup();
    render(<ApplicationTrackerPage />);
    await screen.findByText('Frontend Engineer');
    await user.click(screen.getByRole('button', { name: 'Add application' }));
    await user.type(screen.getByLabelText('Company *'), 'Contoso');
    await user.type(screen.getByLabelText('Job title *'), 'Product Engineer');
    await user.click(screen.getByRole('button', { name: 'Save application' }));

    await waitFor(() => expect(createApplication).toHaveBeenCalledWith(expect.objectContaining({
      companyName: 'Contoso',
      jobTitle: 'Product Engineer',
      status: 'saved',
    })));
    expect(getAllApplications).toHaveBeenCalledTimes(2);
  });
});
