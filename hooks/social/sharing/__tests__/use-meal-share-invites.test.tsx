// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { useRetireMealShareInvite } from '@/hooks/social/sharing/use-meal-share-invites';
import type { MealShareInvite } from '@/lib/actions/meal-sharing/types';
import { mealShareInvitesKeys } from '@/lib/domain/social/query-keys';

describe('useRetireMealShareInvite', () => {
  it('removes only the stale offer and refreshes the inbox', () => {
    const client = new QueryClient();
    const invalidate = vi.spyOn(client, 'invalidateQueries');
    client.setQueryData(mealShareInvitesKeys.all, [
      { id: 'stale' },
      { id: 'newer' },
    ] as MealShareInvite[]);
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
    const { result } = renderHook(() => useRetireMealShareInvite(), {
      wrapper,
    });

    result.current('stale');

    expect(
      client.getQueryData<MealShareInvite[]>(mealShareInvitesKeys.all)
    ).toEqual([{ id: 'newer' }]);
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: mealShareInvitesKeys.all,
    });
  });
});
