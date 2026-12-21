import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import AdminPromptsPage from './AdminPromptsPage';
import { getAdminPrompt, getAdminPrompts } from '@/services/admin.service';

const { toastError } = vi.hoisted(() => ({ toastError: vi.fn() }));
vi.mock('react-hot-toast', () => ({
  default: Object.assign(vi.fn(), { error: toastError, success: vi.fn() }),
}));
vi.mock('@/services/admin.service', () => ({
  getAdminPrompts: vi.fn(),
  getAdminPrompt: vi.fn(),
  updateAdminPrompt: vi.fn(),
  restoreAdminPromptVersion: vi.fn(),
}));

describe('AdminPromptsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });
  afterEach(cleanup);

  it('shows an explicit empty state when no prompt categories exist', async () => {
    vi.mocked(getAdminPrompts).mockResolvedValueOnce([]);
    render(<AdminPromptsPage />);

    expect(await screen.findByRole('status')).toHaveTextContent('No prompt categories have been configured yet.');
  });

  it('shows a prompt-detail error and can retry loading the selected prompt', async () => {
    const user = userEvent.setup();
    vi.mocked(getAdminPrompts).mockResolvedValueOnce([{ _id: 'prompt-1', name: 'Interview prompt', version: 1 }]);
    vi.mocked(getAdminPrompt)
      .mockRejectedValueOnce(new Error('network error'))
      .mockResolvedValueOnce({ _id: 'prompt-1', name: 'Interview prompt', content: 'Use ${jobTitle}.', history: [] });
    render(<AdminPromptsPage />);

    expect(await screen.findByRole('alert')).toHaveTextContent('This prompt could not be loaded.');
    await user.click(screen.getByRole('button', { name: 'Retry loading prompt' }));
    expect(await screen.findByDisplayValue('Use ${jobTitle}.')).toBeInTheDocument();
    expect(screen.getByLabelText('Job Title (${jobTitle})')).toBeInTheDocument();
    expect(screen.getByLabelText('Feedback Summary (${summary})')).toBeInTheDocument();
  });
});
