// @vitest-environment jsdom
import { QueryClient } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { Activity } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useDashboardDateRefresh } from '../use-dashboard-date-refresh';

const queryClient = new QueryClient();

function Today() {
  return <p>{useDashboardDateRefresh(queryClient)}</p>;
}

function Page({ mode }: { mode: 'visible' | 'hidden' }) {
  return (
    <Activity mode={mode}>
      <Today />
    </Activity>
  );
}

describe('useDashboardDateRefresh', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 4, 6, 23, 59, 0));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('reads the new day when a page hidden over midnight is shown again', () => {
    const view = render(<Page mode="visible" />);
    expect(screen.getByText('2026-05-06')).toBeInTheDocument();

    view.rerender(<Page mode="hidden" />);
    vi.setSystemTime(new Date(2026, 4, 7, 8, 0, 0));
    view.rerender(<Page mode="visible" />);

    expect(screen.getByText('2026-05-07')).toBeInTheDocument();
  });
});
