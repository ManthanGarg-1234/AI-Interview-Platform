import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import AdminSettingsPage from './AdminSettingsPage';
import { getAdminSettings } from '@/services/admin.service';

const { toastError } = vi.hoisted(() => ({ toastError: vi.fn() }));
vi.mock('react-hot-toast', () => ({
  default: Object.assign(vi.fn(), { error: toastError, success: vi.fn() }),
}));
vi.mock('@/services/admin.service', () => ({
  getAdminSettings: vi.fn(),
  saveAdminSettings: vi.fn(),
}));

const settings = {
  general: {
    appName: 'HirePulseAI',
    logo: '',
    theme: 'dark',
    maintenanceMode: false,
    supportEmail: 'support@example.com',
    supportPhone: '',
    socialLinks: { github: '', twitter: '', linkedin: '' },
  },
};

describe('AdminSettingsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });
  afterEach(cleanup);

  it('does not expose default settings for saving when loading fails, and supports retry', async () => {
    const user = userEvent.setup();
    vi.mocked(getAdminSettings)
      .mockRejectedValueOnce(new Error('network error'))
      .mockResolvedValueOnce(settings);
    render(<AdminSettingsPage />);

    expect(await screen.findByRole('alert')).toHaveTextContent('System settings could not be loaded');
    expect(screen.queryByText('Platform Name')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Retry loading settings' }));
    expect(await screen.findByText('Platform Name')).toBeInTheDocument();
    expect(vi.mocked(getAdminSettings)).toHaveBeenCalledTimes(2);
  });
});
