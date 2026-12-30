import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';
import { AuthContext } from '../context/AuthContext.jsx';
import { ReminderProvider } from '../context/ReminderContext.jsx';
import ReminderButton from '../components/reminders/ReminderButton.jsx';
import ReminderAlertStack from '../components/reminders/ReminderAlertStack.jsx';
import ReminderSettings from '../components/reminders/ReminderSettings.jsx';
import {
  STORAGE_KEY,
  buildReminderKey,
  findDueReminders,
  formatMinutesLeft,
  isSafeHttpUrl,
} from './reminderUtils.js';

vi.mock('../services/contestService.js', () => ({
  fetchContests: vi.fn().mockResolvedValue({ data: { contests: [] }, meta: {} }),
}));

const authValue = {
  user: { _id: 'u1', followedPlatforms: ['codeforces'] },
  status: 'authenticated',
};

function renderWithProviders(ui) {
  return render(
    <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <AuthContext.Provider value={authValue}>
        <ReminderProvider>
          {ui}
          <ReminderAlertStack />
        </ReminderProvider>
      </AuthContext.Provider>
    </MemoryRouter>
  );
}

describe('reminderUtils scheduler', () => {
  const baseNow = Date.parse('2026-12-30T10:00:00.000Z');
  const contestIn14m = {
    id: 'c1',
    title: 'Codeforces Round 999',
    platform: 'codeforces',
    platformName: 'Codeforces',
    url: 'https://codeforces.com/contests/999',
    status: 'upcoming',
    startTime: new Date(baseNow + 14 * 60 * 1000).toISOString(),
    endTime: new Date(baseNow + 134 * 60 * 1000).toISOString(),
  };

  test('fires when tracked contest enters 15-minute window and deduplicates', () => {
    const tracked = { c1: { ...contestIn14m, leadMinutes: 15 } };
    const first = findDueReminders({ tracked, nowMs: baseNow });
    expect(first).toHaveLength(1);
    expect(first[0].contestId).toBe('c1');

    const second = findDueReminders({ tracked, notifiedKeys: [first[0].key], nowMs: baseNow });
    expect(second).toHaveLength(0);
  });

  test('ignores contests outside lead window and re-arms when startTime changes', () => {
    const start30m = new Date(baseNow + 30 * 60 * 1000).toISOString();
    const tracked = { c1: { ...contestIn14m, startTime: start30m, leadMinutes: 15 } };
    expect(findDueReminders({ tracked, nowMs: baseNow })).toHaveLength(0);

    const oldKey = buildReminderKey('c1', 15, start30m);
    const rescheduled = findDueReminders({
      tracked,
      contests: [{ ...contestIn14m }],
      notifiedKeys: [oldKey],
      nowMs: baseNow,
    });
    expect(rescheduled).toHaveLength(1);
  });

  test('respects snooze and re-fires once snooze expires', () => {
    const tracked = { c1: { ...contestIn14m, leadMinutes: 15 } };
    const key = buildReminderKey('c1', 15, contestIn14m.startTime);
    const snoozedUntil = { c1: baseNow + 5 * 60 * 1000 };

    expect(findDueReminders({ tracked, notifiedKeys: [key], snoozedUntil, nowMs: baseNow })).toHaveLength(0);
    const afterSnooze = findDueReminders({
      tracked,
      notifiedKeys: [key],
      snoozedUntil,
      nowMs: baseNow + 5 * 60 * 1000 + 1000,
    });
    expect(afterSnooze).toHaveLength(1);
    expect(afterSnooze[0].wasSnoozed).toBe(true);
  });

  test('supports opt-in autoTrackFollowed platforms', () => {
    const due = findDueReminders({
      contests: [contestIn14m],
      autoTrackFollowed: true,
      followedPlatforms: ['codeforces'],
      defaultLeadMinutes: 15,
      nowMs: baseNow,
    });
    expect(due).toHaveLength(1);
    expect(findDueReminders({
      contests: [contestIn14m],
      autoTrackFollowed: false,
      followedPlatforms: ['codeforces'],
      nowMs: baseNow,
    })).toHaveLength(0);
  });

  test('formatMinutesLeft and isSafeHttpUrl behave safely', () => {
    expect(formatMinutesLeft(new Date(baseNow + 15 * 60 * 1000).toISOString(), baseNow)).toBe('Starts in 15 min');
    expect(formatMinutesLeft(new Date(baseNow - 1000).toISOString(), baseNow)).toBe('Live now');
    expect(isSafeHttpUrl('https://codeforces.com')).toBe(true);
    expect(isSafeHttpUrl('javascript:alert(1)')).toBe(false);
  });
});

describe('Reminder UI integration', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  test('ReminderButton toggles tracking with default 15m lead time and hides on completed contests', async () => {
    const upcoming = {
      id: 'c42',
      title: 'Weekly Contest 400',
      platform: 'leetcode',
      platformName: 'LeetCode',
      url: 'https://leetcode.com/contest/weekly-contest-400/',
      status: 'upcoming',
      startTime: new Date(Date.now() + 3600000).toISOString(),
      endTime: new Date(Date.now() + 9000000).toISOString(),
      duration: 5400,
    };
    const { rerender } = renderWithProviders(<ReminderButton contest={upcoming} />);
    const btn = await screen.findByRole('button', { name: /Remind me/i });
    expect(btn).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(btn);
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Alert · 15m/i })).toHaveAttribute('aria-pressed', 'true');
    });
    expect(JSON.parse(window.localStorage.getItem(STORAGE_KEY)).tracked.c42.leadMinutes).toBe(15);

    rerender(
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <AuthContext.Provider value={authValue}>
          <ReminderProvider>
            <ReminderButton contest={{ ...upcoming, status: 'completed' }} />
          </ReminderProvider>
        </AuthContext.Provider>
      </MemoryRouter>
    );
    await waitFor(() => {
      expect(screen.queryByRole('button')).not.toBeInTheDocument();
    });
  });

  test('ReminderSettings lets user change lead time and preview/dismiss a test alert banner', async () => {
    renderWithProviders(<ReminderSettings />);
    const select = screen.getByLabelText(/Default reminder lead time/i);
    expect(select).toHaveValue('15');
    fireEvent.change(select, { target: { value: '30' } });
    expect(select).toHaveValue('30');

    fireEvent.click(screen.getByRole('button', { name: /Send test alert/i }));
    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/Sample Reminder \(30m before start\)/i);
    });

    fireEvent.click(screen.getByRole('button', { name: /^Dismiss$/i }));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
