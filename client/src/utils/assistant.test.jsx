import { describe, expect, test, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import FloatingAssistant from '../components/assistant/FloatingAssistant.jsx';

vi.mock('../hooks/useAuth.js', () => ({
  useAuth: vi.fn(),
}));

vi.mock('../services/assistantService.js', () => ({
  fetchAssistantHistory: vi.fn().mockResolvedValue({ data: { messages: [] } }),
  sendAssistantMessage: vi.fn().mockResolvedValue({
    data: {
      messages: [
        { role: 'user', content: 'What are my weakest DSA topics?', createdAt: '2026-12-18T10:00:00Z' },
        { role: 'assistant', content: 'Dynamic Programming (20%) needs focus.', createdAt: '2026-12-18T10:00:02Z' },
      ],
    },
  }),
  clearAssistantHistory: vi.fn().mockResolvedValue({ data: { messages: [] } }),
}));

import { useAuth } from '../hooks/useAuth.js';
import { sendAssistantMessage, clearAssistantHistory } from '../services/assistantService.js';

describe('FloatingAssistant UI component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('renders welcome message and onboarding suggestions for first-time visitors on home page', () => {
    useAuth.mockReturnValue({ user: null, status: 'unauthenticated' });

    render(
      <MemoryRouter initialEntries={['/']}>
        <FloatingAssistant />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', { name: 'Open Contestline AI Assistant' }));
    expect(screen.getByText(/Hey! Welcome to Contestline \(DSA Sync\)/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'How does Contestline work?' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'How do I enable Google Calendar reminders?' }));
    expect(screen.getByText(/Google Calendar sends a reminder 1 hour before the contest starts/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Minimize assistant' }));
    expect(screen.queryByPlaceholderText(/Ask about contests/i)).not.toBeInTheDocument();
  });

  test('uses authenticated backend API with page context on /analyst and supports clearing conversation', async () => {
    useAuth.mockReturnValue({ user: { _id: 'u1', name: 'Alice' }, status: 'authenticated' });

    render(
      <MemoryRouter initialEntries={['/analyst']}>
        <FloatingAssistant />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', { name: 'Open Contestline AI Assistant' }));
    const suggestion = screen.getByRole('button', { name: 'What are my weakest DSA topics?' });
    fireEvent.click(suggestion);

    await waitFor(() => {
      expect(sendAssistantMessage).toHaveBeenCalledWith({
        message: 'What are my weakest DSA topics?',
        pageContext: { path: '/analyst', section: '', selectedTopic: '' },
      });
    });

    expect(await screen.findByText('Dynamic Programming (20%) needs focus.')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
    await waitFor(() => {
      expect(clearAssistantHistory).toHaveBeenCalledTimes(1);
    });
  });
});
