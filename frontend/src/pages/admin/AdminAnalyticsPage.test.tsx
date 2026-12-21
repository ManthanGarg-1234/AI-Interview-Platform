import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import type { PropsWithChildren } from 'react';
import AdminAnalyticsPage from './AdminAnalyticsPage';
import { getAdminAnalytics } from '@/services/admin.service';

const { toastError } = vi.hoisted(() => ({ toastError: vi.fn() }));
vi.mock('react-hot-toast', () => ({
  default: Object.assign(vi.fn(), { error: toastError }),
}));
vi.mock('@/services/admin.service', () => ({
  getAdminAnalytics: vi.fn(),
}));
vi.mock('@/context', () => ({
  useAppContext: () => ({ theme: 'dark' }),
}));
vi.mock('recharts', () => {
  const Chart = ({ children }: PropsWithChildren) => <div>{children}</div>;
  const Part = () => null;
  return {
    AreaChart: Chart,
    Area: Part,
    BarChart: Chart,
    Bar: Part,
    LineChart: Chart,
    Line: Part,
    XAxis: Part,
    YAxis: Part,
    CartesianGrid: Part,
    Tooltip: Part,
    ResponsiveContainer: Chart,
  };
});

describe('AdminAnalyticsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });
  afterEach(cleanup);

  it('shows a retryable error instead of empty analytics when the request fails', async () => {
    vi.mocked(getAdminAnalytics).mockRejectedValueOnce(new Error('network error'));
    render(<AdminAnalyticsPage />);

    expect(screen.getByRole('combobox', { name: 'Analytics date range' })).toBeInTheDocument();
    expect(await screen.findByRole('alert')).toHaveTextContent('Analytics could not be loaded');
    expect(screen.getByRole('button', { name: 'Retry analytics' })).toBeInTheDocument();
    expect(toastError).toHaveBeenCalledWith('Failed to load platform analytics report.');
  });
});
