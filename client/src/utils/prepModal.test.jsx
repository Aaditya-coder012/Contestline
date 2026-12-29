import { describe, expect, test, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import ContestPrepModal from '../components/contest/ContestPrepModal.jsx';
import * as contestService from '../services/contestService.js';

vi.mock('../services/contestService.js', () => ({
  generateContestPrep: vi.fn(),
}));

const SAMPLE = {
  id: 'cf-101',
  platform: 'codeforces',
  platformName: 'Codeforces',
  title: 'Codeforces Round 999 (Div. 2)',
  startTime: '2026-12-30T14:35:00.000Z',
  endTime: '2026-12-30T16:35:00.000Z',
  duration: 7200,
  status: 'upcoming',
};

describe('ContestPrepModal', () => {
  test('allows selecting tags and renders structured AI study plan', async () => {
    contestService.generateContestPrep.mockResolvedValueOnce({
      data: {
        modelUsed: 'gemini-4-hydrogen',
        plan: {
          overview: 'Focus on fast greedy reasoning and classic DP transitions.',
          difficultyAssessment: 'Intermediate Div. 2 pacing with 6 problems in 2 hours.',
          recommendedTopics: [
            {
              topic: 'Prefix Sums & Two Pointers',
              priority: 'High',
              whyItMatters: 'Frequently appears in A/B/C rounds.',
              keyPatterns: ['Sliding window', 'Difference array'],
            },
          ],
          timePlan: [{ phase: 'Warmup', duration: '30m', action: 'Solve 2 recent Div. 2 B problems.' }],
          contestStrategy: ['Read A and B before committing to implementation.'],
        },
      },
    });

    render(<ContestPrepModal open onClose={vi.fn()} initialContest={SAMPLE} />);

    expect(screen.getByText('Estimated tier: Intermediate')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Graphs' }));
    const customInput = screen.getByPlaceholderText(/Add custom tag/i);
    fireEvent.change(customInput, { target: { value: 'Trie' } });
    fireEvent.keyDown(customInput, { key: 'Enter' });

    fireEvent.click(screen.getByRole('button', { name: 'Generate study plan' }));

    await waitFor(() => {
      expect(screen.getByText('Prefix Sums & Two Pointers')).toBeInTheDocument();
    });
    expect(contestService.generateContestPrep).toHaveBeenCalledWith(
      'cf-101',
      expect.objectContaining({
        focusTags: expect.arrayContaining(['Greedy', 'Dynamic Programming', 'Graphs', 'Trie']),
      })
    );
    expect(screen.getByText('Generated with gemini-4-hydrogen')).toBeInTheDocument();
  });

  test('displays honest API error message when Gemini is unavailable or not configured', async () => {
    contestService.generateContestPrep.mockRejectedValueOnce(
      new Error('AI contest preparation is not configured yet. Add GEMINI_API_KEY in Settings > Secrets.')
    );

    render(<ContestPrepModal open onClose={vi.fn()} initialContest={SAMPLE} />);
    fireEvent.click(screen.getByRole('button', { name: 'Generate study plan' }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/GEMINI_API_KEY/i);
    });
  });
});
