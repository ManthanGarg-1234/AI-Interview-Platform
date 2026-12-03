import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import Sidebar from './Sidebar';

vi.mock('@/store/authStore', () => ({
  useAuthStore: () => ({
    user: { name: 'Candidate', role: 'candidate' },
    logout: vi.fn(),
  }),
}));

afterEach(() => {
  cleanup();
});

describe('candidate mobile navigation', () => {
  it('locks body scrolling while open and restores its previous value when closed', async () => {
    const user = userEvent.setup();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'auto';
    const onClose = vi.fn();
    const renderSidebar = (isOpen) => (
      <MemoryRouter>
        <Sidebar isOpen={isOpen} onClose={onClose} />
      </MemoryRouter>
    );
    const { rerender, unmount } = render(renderSidebar(true));
    try {
      expect(document.body.style.overflow).toBe('hidden');
      const closeButtons = screen.getAllByRole('button', { name: 'Close navigation' });
      await user.click(closeButtons[1]);
      expect(onClose).toHaveBeenCalled();

      rerender(renderSidebar(false));
      expect(document.body.style.overflow).toBe('auto');
    } finally {
      unmount();
      document.body.style.overflow = previousOverflow;
    }
  });
});
