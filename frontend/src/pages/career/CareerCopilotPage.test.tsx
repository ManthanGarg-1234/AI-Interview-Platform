import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import CareerCopilotPage from './CareerCopilotPage';

const { getSuggestions, listConversations } = vi.hoisted(() => ({
  getSuggestions: vi.fn(),
  listConversations: vi.fn(),
}));

vi.mock('@/services/api', () => ({
  copilotAPI: {
    getSuggestions,
    listConversations,
    getConversation: vi.fn(),
    chat: vi.fn(),
    confirmAction: vi.fn(),
  },
}));

describe('CareerCopilotPage', () => {
  beforeEach(() => {
    getSuggestions.mockResolvedValue({
      data: {
        suggestedPrompts: ['Explain my placement readiness score'],
        contextSummary: { overallReadiness: 78, targetRoles: ['Backend Engineer'], missingAssessments: [] },
      },
    });
    listConversations.mockResolvedValue({ data: { conversations: [] } });
  });

  test('renders live context summary and suggested prompts', async () => {
    render(
      <MemoryRouter>
        <CareerCopilotPage />
      </MemoryRouter>
    );

    expect(await screen.findByText(/Readiness: 78%/i)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Ask Pulse' })).toBeInTheDocument();
    expect(screen.getByText('Explain my placement readiness score')).toBeInTheDocument();
  });
});
