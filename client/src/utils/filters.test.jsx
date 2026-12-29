import { useState } from 'react';
import { describe, expect, test } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import ContestFilters from '../components/contest/ContestFilters.jsx';

function StatefulFilters({ initial }) {
  const [filters, setFilters] = useState(initial);
  return (
    <>
      <ContestFilters filters={filters} onChange={setFilters} />
      <pre data-testid="filter-state">{JSON.stringify(filters)}</pre>
    </>
  );
}

describe('ContestFilters advanced multi-platform search bar', () => {
  const base = { platform: 'followed', status: 'active', date: '', q: '', sort: 'startTime', page: 2 };

  test('renders Codeforces, LeetCode, CodeChef, and AtCoder toggles and supports multi-select', () => {
    render(<StatefulFilters initial={base} />);

    fireEvent.click(screen.getByRole('button', { name: 'Codeforces' }));
    expect(JSON.parse(screen.getByTestId('filter-state').textContent)).toMatchObject({
      platform: 'codeforces',
      page: 1,
    });

    fireEvent.click(screen.getByRole('button', { name: 'AtCoder' }));
    expect(JSON.parse(screen.getByTestId('filter-state').textContent)).toMatchObject({
      platform: 'codeforces,atcoder',
      page: 1,
    });

    fireEvent.click(screen.getByRole('button', { name: 'Codeforces' }));
    expect(JSON.parse(screen.getByTestId('filter-state').textContent)).toMatchObject({
      platform: 'atcoder',
      page: 1,
    });

    fireEvent.click(screen.getByRole('button', { name: 'AtCoder' }));
    expect(JSON.parse(screen.getByTestId('filter-state').textContent)).toMatchObject({
      platform: 'all',
      page: 1,
    });
  });

  test('supports search submit, quick date toggles, sort switching, and resetting all filters', () => {
    render(<StatefulFilters initial={base} />);

    const search = screen.getByPlaceholderText(/search contests/i);
    fireEvent.change(search, { target: { value: 'ABC' } });
    fireEvent.keyDown(search, { key: 'Enter' });
    expect(JSON.parse(screen.getByTestId('filter-state').textContent)).toMatchObject({ q: 'ABC', page: 1 });

    fireEvent.click(screen.getByRole('button', { name: 'Today' }));
    expect(JSON.parse(screen.getByTestId('filter-state').textContent).date).toMatch(/^\d{4}-\d{2}-\d{2}$/);

    fireEvent.change(screen.getByLabelText('Sort contests'), { target: { value: '-startTime' } });
    expect(JSON.parse(screen.getByTestId('filter-state').textContent).sort).toBe('-startTime');

    fireEvent.click(screen.getByRole('button', { name: 'Reset filters' }));
    expect(JSON.parse(screen.getByTestId('filter-state').textContent)).toEqual({
      platform: 'followed',
      status: 'active',
      date: '',
      q: '',
      sort: 'startTime',
      page: 1,
    });
  });
});
