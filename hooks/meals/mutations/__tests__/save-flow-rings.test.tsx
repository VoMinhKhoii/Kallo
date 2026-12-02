// @vitest-environment jsdom
import { QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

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
  installServerMocks,
  makeClient,
  nutritionWith,
  parsedMeal,
  renderWith,
  SERVER_CALORIES,
  Surfaces,
  server,
} from './save-flow-harness';

beforeEach(() => {
  vi.clearAllMocks();
  installServerMocks({ mockLoadLoggingDay, mockLoadMealsByDate, mockConfirm });
});

describe('save-meal flow (integration)', () => {
  it('first streamed meal: both rings reconcile to the saved server value', async () => {
    const client = makeClient();
    renderWith(client, <Surfaces />);

    await waitFor(() => {
      expect(screen.getByTestId('logging-ring')).toHaveTextContent('0');
      expect(screen.getByTestId('dashboard-ring')).toHaveTextContent('0');
    });

    await clickConfirm();

    await waitFor(() => {
      expect(screen.getByTestId('logging-ring')).toHaveTextContent(
        String(SERVER_CALORIES)
      );
      expect(screen.getByTestId('dashboard-ring')).toHaveTextContent(
        String(SERVER_CALORIES)
      );
    });
    expect(server.confirmCalls).toBe(1);
  });

  it('keeps the saved meal even if a stale empty day refetch races the confirm', async () => {
    const client = makeClient();
    renderWith(client, <Surfaces showDashboard={false} />);

    await waitFor(() =>
      expect(screen.getByTestId('logging-ring')).toHaveTextContent('0')
    );

    await act(async () => {
      void client.refetchQueries({ queryKey: ['logging-day'] });
      fireEvent.click(screen.getByRole('button', { name: 'confirm' }));
    });

    await waitFor(() =>
      expect(screen.getByTestId('logging-ring')).toHaveTextContent(
        String(SERVER_CALORIES)
      )
    );
  });

  it('refreshes the dashboard ring even when it was unmounted during the save', async () => {
    const client = makeClient();
    const { rerender } = renderWith(client, <Surfaces />);

    await waitFor(() =>
      expect(screen.getByTestId('dashboard-ring')).toHaveTextContent('0')
    );

    rerender(
      <QueryClientProvider client={client}>
        <Surfaces showDashboard={false} />
      </QueryClientProvider>
    );
    expect(screen.queryByTestId('dashboard-ring')).toBeNull();

    await clickConfirm();
    await waitFor(() =>
      expect(screen.getByTestId('logging-ring')).toHaveTextContent(
        String(SERVER_CALORIES)
      )
    );

    rerender(
      <QueryClientProvider client={client}>
        <Surfaces />
      </QueryClientProvider>
    );
    await waitFor(() =>
      expect(screen.getByTestId('dashboard-ring')).toHaveTextContent(
        String(SERVER_CALORIES)
      )
    );
  });

  it('reload-pending: confirming a server-loaded pending meal fills both rings', async () => {
    server.pending = [
      {
        id: 'analysis-1',
        rawInput: 'Phở bò',
        loggedAt: '2026-05-04T05:30:00.000Z',
        parsedMeal: parsedMeal(),
      },
    ];

    const client = makeClient();
    renderWith(client, <Surfaces />);

    await waitFor(() =>
      expect(screen.getByTestId('logging-ring')).toHaveTextContent('0')
    );

    await clickConfirm();

    await waitFor(() => {
      expect(screen.getByTestId('logging-ring')).toHaveTextContent(
        String(SERVER_CALORIES)
      );
      expect(screen.getByTestId('dashboard-ring')).toHaveTextContent(
        String(SERVER_CALORIES)
      );
    });
    expect(server.confirmCalls).toBe(1);
  });

  it('accumulates onto existing meals rather than replacing them', async () => {
    server.meals = [
      {
        id: 'meal-0',
        rawInput: 'Cơm tấm',
        mealSlot: null,
        confidenceOverall: null,
        loggedAt: '2026-05-04T03:00:00.000Z',
        nutrition: nutritionWith(300),
        mealItemGroups: [],
        entryMode: 'precise',
        alcoholG: null,
        cheatSliders: null,
        share: null,
      },
    ];

    const client = makeClient();
    renderWith(client, <Surfaces mealId="meal-1" />);

    await waitFor(() =>
      expect(screen.getByTestId('logging-ring')).toHaveTextContent('300')
    );

    await clickConfirm();

    await waitFor(() => {
      expect(screen.getByTestId('logging-ring')).toHaveTextContent('780');
      expect(screen.getByTestId('dashboard-ring')).toHaveTextContent('780');
    });
  });

  it('passes quantity edits to the server and shows the adjusted value', async () => {
    const client = makeClient();
    renderWith(
      client,
      <Surfaces edits={[{ mealItemOrder: 0, newGrams: 600 }]} />
    );

    await waitFor(() =>
      expect(screen.getByTestId('logging-ring')).toHaveTextContent('0')
    );

    await clickConfirm();

    await waitFor(() =>
      expect(screen.getByTestId('logging-ring')).toHaveTextContent(
        String(SERVER_CALORIES * 2)
      )
    );
    expect(server.lastEdits).toEqual([{ mealItemOrder: 0, newGrams: 600 }]);
  });

  it('rolls back the optimistic insert when the save fails', async () => {
    server.meals = [
      {
        id: 'meal-0',
        rawInput: 'Cơm tấm',
        mealSlot: null,
        confidenceOverall: null,
        loggedAt: '2026-05-04T03:00:00.000Z',
        nutrition: nutritionWith(300),
        mealItemGroups: [],
        entryMode: 'precise',
        alcoholG: null,
        cheatSliders: null,
        share: null,
      },
    ];
    mockConfirm.mockRejectedValueOnce(new Error('boom'));

    const client = makeClient();
    renderWith(client, <Surfaces mealId="meal-1" />);

    await waitFor(() =>
      expect(screen.getByTestId('logging-ring')).toHaveTextContent('300')
    );

    await clickConfirm();

    await waitFor(() =>
      expect(screen.getByTestId('logging-ring')).toHaveTextContent('300')
    );
    expect(screen.getByTestId('dashboard-ring')).toHaveTextContent('300');
  });

  it('confirming one of several pending meals leaves the others pending', async () => {
    server.pending = [
      {
        id: 'analysis-1',
        rawInput: 'Phở bò',
        loggedAt: '2026-05-04T05:30:00.000Z',
        parsedMeal: parsedMeal(),
      },
      {
        id: 'analysis-2',
        rawInput: 'Bún chả',
        loggedAt: '2026-05-04T06:30:00.000Z',
        parsedMeal: parsedMeal(),
      },
    ];

    const client = makeClient();
    renderWith(client, <Surfaces analysisId="analysis-1" mealId="meal-1" />);

    await waitFor(() =>
      expect(screen.getByTestId('logging-ring')).toHaveTextContent('0')
    );

    await clickConfirm();

    await waitFor(() =>
      expect(screen.getByTestId('logging-ring')).toHaveTextContent(
        String(SERVER_CALORIES)
      )
    );
    expect(server.meals).toHaveLength(1);
    expect(server.pending.map((p) => p.id)).toEqual(['analysis-2']);
  });
});
