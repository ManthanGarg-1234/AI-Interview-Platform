import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import SessionResultPage from './SessionResultPage';
import { sessionAPI } from '@/services/api';

const { toastError } = vi.hoisted(() => ({ toastError: vi.fn() }));
vi.mock('react-hot-toast', () => ({
  default: Object.assign(vi.fn(), { error: toastError, success: vi.fn() }),
}));
vi.mock('@/services/api', () => ({
  sessionAPI: { getById: vi.fn() },
}));
vi.mock('@/context', () => ({
  useAppContext: () => ({ theme: 'dark' }),
}));
vi.mock('@/components/ShareReportCard', () => ({
  default: () => null,
}));
vi.mock('framer-motion', () => ({
  motion: { div: ({ children, ...props }) => <div {...props}>{children}</div> },
}));
vi.mock('recharts', () => {
  const Chart = ({ children }) => <div>{children}</div>;
  const Part = () => null;
  return {
    RadarChart: Chart,
    Radar: Part,
    PolarGrid: Part,
    PolarAngleAxis: Part,
    ResponsiveContainer: Chart,
    BarChart: Chart,
    Bar: Part,
    XAxis: Part,
    YAxis: Part,
    Tooltip: Part,
    Cell: Part,
  };
});

describe('SessionResultPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });
  afterEach(cleanup);

  it('shows a recoverable error when the results request fails', async () => {
    sessionAPI.getById.mockRejectedValueOnce(new Error('network error'));
    render(
      <MemoryRouter initialEntries={['/sessions/session-1/results']}>
        <Routes>
          <Route path="/sessions/:id/results" element={<SessionResultPage />} />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByRole('alert')).toHaveTextContent('Results could not be loaded');
    expect(screen.getByRole('link', { name: /back to history/i })).toHaveAttribute('href', '/sessions');
    expect(toastError).toHaveBeenCalledWith('Failed to load interview results.');
  });
});
