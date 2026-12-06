// @vitest-environment jsdom
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { LoggingDayData, PersistedMeal } from '@/lib/actions/meals/types';

const { mockLoadLoggingDay, mockLoadMealsByDate, mockConfirm } = vi.hoisted(
  () => ({
    mockLoadLoggingDay: vi.fn(),
    mockLoadMealsByDate: vi.fn(),
    mockConfirm: vi.fn(),
  })
);

vi.mock('@/lib/domain/meals/meals-client', () => ({
  fetchLoggingDay: mockLoadLoggingDay,
  fetchMealsByDate: mockLoadMealsByDate,
}));

vi.mock('@/lib/actions/meals/confirm-and-save', () => ({
  confirmAndSaveMealAction: mockConfirm,
}));

vi.mock('sonner', () => ({
  toast: { error: vi.fn(), success: vi.fn() },
}));

import {
  clickConfirm,
  DualConfirm,
  deferred,
  installServerMocks,
  LoggingRing,
  makeClient,
  renderWith,
  SERVER_CALORIES,
  Surfaces,
  savedMeal,
  server,
} from './save-flow-harness';

beforeEach(() => {
  vi.clearAllMocks();
  installServerMocks({ mockLoadLoggingDay, mockLoadMealsByDate, mockConfirm });
});

describe('save-meal flow — in-flight heal (integration)', () => {
  it('first meal saved while the dashboard daily-meals initial fetch is still in flight → dashboard ring settles to the server calories', async () => {
    const daily = deferred<PersistedMeal[]>();
    let dailyCalls = 0;
    mockLoadMealsByDate.mockImplementation(async () => {
      dailyCalls += 1;
      if (dailyCalls === 1) return daily.promise;
      return server.meals;
    });

    const client = makeClient();
    renderWith(client, <Surfaces />);

    await waitFor(() =>
      expect(screen.getByTestId('logging-ring')).toHaveTextContent('0')
    );
    expect(screen.getByTestId('dashboard-ring')).toHaveTextContent('0');

    await clickConfirm();

    await act(async () => {
      daily.resolve([]);
    });

    await waitFor(() =>
      expect(screen.getByTestId('dashboard-ring')).toHaveTextContent(
        String(SERVER_CALORIES)
      )
    );
  });

  it('meal saved while the logging-day initial fetch (holding an existing server meal) is still in flight → logging ring settles to BOTH meals total', async () => {
    server.meals = [savedMeal('meal-0', 300)];
    const day = deferred<LoggingDayData>();
    let dayCalls = 0;
    mockLoadLoggingDay.mockImplementation(async () => {
      dayCalls += 1;
      if (dayCalls === 1) return day.promise;
      return {
        persistedMeals: server.meals,
        pendingConfirmations: server.pending,
        markedComplete: false,
      };
    });

    const client = makeClient();
    renderWith(client, <Surfaces showDashboard={false} mealId="meal-1" />);

    await waitFor(() =>
      expect(screen.getByTestId('logging-ring')).toHaveTextContent('0')
    );

    await clickConfirm();

    await act(async () => {
      day.resolve({
        persistedMeals: [savedMeal('meal-0', 300)],
        pendingConfirmations: [],
        markedComplete: false,
      });
    });

    await waitFor(() =>
      expect(screen.getByTestId('logging-ring')).toHaveTextContent('780')
    );
  });

  it("two meals confirmed back-to-back while the logging-day initial load and the first save's heal are both in flight → ring keeps the never-loaded server meal", async () => {
    server.meals = [savedMeal('meal-0', 300)];
    const initial = deferred<LoggingDayData>();
    const heal = deferred<LoggingDayData>();
    let dayCalls = 0;
    mockLoadLoggingDay.mockImplementation(async () => {
      dayCalls += 1;
      if (dayCalls === 1) return initial.promise;
      if (dayCalls === 2) return heal.promise;
      return {
        persistedMeals: server.meals,
        pendingConfirmations: server.pending,
        markedComplete: false,
      };
    });

    const client = makeClient();
    renderWith(
      client,
      <>
        <LoggingRing />
        <DualConfirm />
      </>
    );

    await waitFor(() =>
      expect(screen.getByTestId('logging-ring')).toHaveTextContent('0')
    );

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'confirm-a' }));
    });

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'confirm-b' }));
    });

    await act(async () => {
      initial.resolve({
        persistedMeals: [savedMeal('meal-0', 300)],
        pendingConfirmations: [],
        markedComplete: false,
      });
      heal.resolve({
        persistedMeals: server.meals,
        pendingConfirmations: [],
        markedComplete: false,
      });
    });

    await waitFor(() =>
      expect(screen.getByTestId('logging-ring')).toHaveTextContent('1260')
    );
  });
});
