// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { expect, it, vi } from 'vitest';
import { useLogWeight } from '@/hooks/weight/use-weight-mutations';
import { weightSummaryKeys } from '@/hooks/weight/use-weight-summary';
import type { WeightSummaryData } from '@/lib/core/types/weight';

const mocks = vi.hoisted(() => ({
  logWeightAction: vi.fn(),
  deleteWeightLogAction: vi.fn(),
  error: vi.fn(),
}));
vi.mock('@/lib/actions/tracking/weight', () => mocks);
vi.mock('sonner', () => ({ toast: mocks }));

const today = '2026-12-30';
const yesterday = '2026-12-29';

it.each([null, 69.5])(
  'pairs readings and dates in both ranges while replacing %s and rolls them back on failure',
  async (todayWeight) => {
    const client = new QueryClient();
    const keys = [
      weightSummaryKeys.byRange('90d'),
      weightSummaryKeys.byRange('371d'),
    ];
    const summary = {
      weights: todayWeight ? [70, todayWeight] : [70],
      weightDates: todayWeight ? [yesterday, today] : [yesterday],
      todayWeight,
      currentWeight: todayWeight ?? 70,
      daysLogged: todayWeight ? 2 : 1,
    };
    for (const key of keys) client.setQueryData(key, summary);
    const pending = Promise.withResolvers<void>();
    mocks.logWeightAction.mockReturnValueOnce(pending.promise);
    const { result } = renderHook(() => useLogWeight(), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      ),
    });
    act(() => result.current.mutate({ loggedDate: today, weightKg: 68.9 }));
    await waitFor(() => expect(result.current.isPending).toBe(true));
    for (const key of keys) {
      expect(client.getQueryData<WeightSummaryData>(key)).toMatchObject({
        weightDates: [yesterday, today],
        weights: [70, 68.9],
        currentWeight: 68.9,
        currentWeightDate: today,
        todayWeight: 68.9,
        daysLogged: 2,
      });
    }
    pending.reject(new Error('offline'));
    await waitFor(() => expect(result.current.isError).toBe(true));
    for (const key of keys) expect(client.getQueryData(key)).toEqual(summary);
    expect(mocks.error).toHaveBeenCalledWith('offline');
  }
);
