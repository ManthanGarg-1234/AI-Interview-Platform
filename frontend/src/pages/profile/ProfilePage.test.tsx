import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { HTMLAttributes, PropsWithChildren } from 'react';
import { MemoryRouter } from 'react-router-dom';
import ProfilePage from './ProfilePage';

const profile = {
  headline: 'Software engineer',
  bio: 'Building thoughtful products.',
  visibility: 'private',
  education: [],
  experience: [],
  skills: [],
  projects: [],
  links: [],
  targetRoles: [],
  industries: [],
  preferredLocations: [],
  employmentPreference: '',
};
const { getProfile, updateProfile, updateUser, toast } = vi.hoisted(() => {
  const toast = Object.assign(vi.fn(), {
    success: vi.fn(),
    error: vi.fn(),
    loading: vi.fn(),
  });
  return {
    getProfile: vi.fn(),
    updateProfile: vi.fn(),
    updateUser: vi.fn(),
    toast,
  };
});

vi.mock('@/services/api', () => ({
  userAPI: {
    getProfile,
    updateProfile,
    uploadAvatar: vi.fn(),
    removeAvatar: vi.fn(),
    analyzeProfile: vi.fn(),
  },
}));
vi.mock('@/store/authStore', () => ({
  useAuthStore: () => ({
    user: { name: 'Ava Candidate', email: 'ava@example.com' },
    updateUser,
  }),
}));
vi.mock('react-hot-toast', () => ({ default: toast }));
vi.mock('framer-motion', () => ({
  motion: {
    main: ({ children, ...props }: PropsWithChildren<HTMLAttributes<HTMLElement>>) => <main {...props}>{children}</main>,
  },
}));

describe('candidate profile workspace', () => {
  beforeEach(() => {
    getProfile.mockResolvedValue({
      data: { user: { name: 'Ava Candidate', profile, resumes: [] } },
    });
    updateProfile.mockResolvedValue({
      data: { user: { name: 'Ava Candidate', avatar: null, profile } },
    });
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('supports keyboard navigation across profile tabs', async () => {
    const user = userEvent.setup();
    render(<MemoryRouter><ProfilePage /></MemoryRouter>);

    const overviewTab = await screen.findByRole('tab', { name: 'Overview' });
    overviewTab.focus();
    await user.keyboard('{End}');

    expect(screen.getByRole('tab', { name: 'Readiness' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tabpanel')).toHaveAttribute('aria-labelledby', 'profile-tab-readiness');
  });

  it('closes the profile preview with Escape and returns focus to its trigger', async () => {
    const user = userEvent.setup();
    render(<MemoryRouter><ProfilePage /></MemoryRouter>);

    const previewButton = await screen.findByRole('button', { name: 'Preview' });
    await user.click(previewButton);
    expect(screen.getByRole('dialog', { name: 'Profile preview' })).toBeInTheDocument();

    await user.keyboard('{Escape}');

    expect(screen.queryByRole('dialog', { name: 'Profile preview' })).not.toBeInTheDocument();
    expect(previewButton).toHaveFocus();
  });

  it('saves the profile through the existing API', async () => {
    const user = userEvent.setup();
    render(<MemoryRouter><ProfilePage /></MemoryRouter>);
    await screen.findByRole('heading', { name: 'Your professional story' });
    await user.click(screen.getByRole('button', { name: /save changes/i }));

    await waitFor(() => expect(updateProfile).toHaveBeenCalledWith({
      name: 'Ava Candidate',
      profile: expect.objectContaining({ headline: 'Software engineer' }),
    }));
  });
});
