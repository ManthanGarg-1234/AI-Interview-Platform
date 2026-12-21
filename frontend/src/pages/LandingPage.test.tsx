import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { HTMLAttributes, PropsWithChildren } from 'react';
import LandingPage from './LandingPage';

vi.mock('@/store/authStore', () => ({
  useAuthStore: () => ({ isAuthenticated: false }),
}));

vi.mock('@/components/ui/ThemeToggle', () => ({
  default: () => <button type="button">Theme</button>,
}));

vi.mock('framer-motion', () => ({
  useReducedMotion: () => true,
  AnimatePresence: ({ children }: PropsWithChildren) => <>{children}</>,
  motion: new Proxy({}, {
    get: () => ({ children, ...props }: PropsWithChildren<HTMLAttributes<HTMLDivElement> & {
      initial?: unknown;
      animate?: unknown;
      exit?: unknown;
      transition?: unknown;
      whileInView?: unknown;
      viewport?: unknown;
    }>) => {
      delete props.initial;
      delete props.animate;
      delete props.exit;
      delete props.transition;
      delete props.whileInView;
      delete props.viewport;
      return <div {...props}>{children}</div>;
    },
  }),
}));

describe('LandingPage', () => {
  beforeAll(() => {
    window.matchMedia = vi.fn().mockReturnValue({ matches: false });
  });

  afterEach(cleanup);

  it('switches the sample interview to the selected role', async () => {
    render(<MemoryRouter><LandingPage /></MemoryRouter>);

    const dataAnalystTab = screen.getByRole('tab', { name: 'Data Analyst' });
    fireEvent.click(dataAnalystTab);

    await waitFor(() => {
      expect(screen.getByRole('tab', { name: 'Data Analyst' })).toHaveAttribute('aria-selected', 'true');
    });
    expect(screen.getByText(/funnel drop-off by cohort/i)).toBeInTheDocument();
    expect(screen.getByText(/14%/i)).toBeInTheDocument();
  });
});
