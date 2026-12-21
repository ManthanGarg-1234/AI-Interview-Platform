import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AppProvider } from './AppContext';
import ThemeToggle from '@/components/ui/ThemeToggle';

describe('application theme preference', () => {
  beforeEach(() => {
    const values = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, String(value)),
      clear: () => values.clear(),
    });
  });
  afterEach(() => {
    cleanup();
    localStorage.clear();
    delete document.documentElement.dataset.theme;
    document.documentElement.classList.remove('dark');
    vi.unstubAllGlobals();
  });

  it('defaults to light and persists a theme change for the entire app', async () => {
    const user = userEvent.setup();
    render(<AppProvider><ThemeToggle /></AppProvider>);

    await waitFor(() => expect(document.documentElement.dataset.theme).toBe('light'));
    expect(localStorage.getItem('hirepulseai-theme')).toBe('light');
    await user.click(screen.getByRole('button', { name: /switch to dark theme/i }));
    await waitFor(() => expect(document.documentElement.dataset.theme).toBe('dark'));
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(localStorage.getItem('hirepulseai-theme')).toBe('dark');
  });

  it('migrates an existing admin theme preference into the shared theme setting', async () => {
    localStorage.setItem('admin-dark-mode', 'true');
    render(<AppProvider><ThemeToggle /></AppProvider>);
    await waitFor(() => expect(document.documentElement.dataset.theme).toBe('dark'));
    expect(localStorage.getItem('hirepulseai-theme')).toBe('dark');
  });
});
