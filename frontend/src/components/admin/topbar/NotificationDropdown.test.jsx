import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import NotificationDropdown from './NotificationDropdown';

afterEach(() => {
  cleanup();
});

describe('admin notification dropdown', () => {
  it('closes on Escape and returns focus to its trigger', async () => {
    const user = userEvent.setup();
    render(<NotificationDropdown />);
    const trigger = screen.getByRole('button', { name: 'Notifications' });

    await user.click(trigger);
    expect(screen.getByRole('region', { name: 'Notifications' })).toBeInTheDocument();

    await user.keyboard('{Escape}');

    expect(screen.queryByRole('region', { name: 'Notifications' })).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });
});
