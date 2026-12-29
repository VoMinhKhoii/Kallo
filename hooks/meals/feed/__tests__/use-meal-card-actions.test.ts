// @vitest-environment jsdom
import { QueryClient } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { LoggingDayData, PersistedMeal } from '@/lib/actions/meals/types';
import { ApiError } from '@/lib/core/errors/client';
import { loggingDayKeys } from '@/lib/domain/meals/query-keys';
import {
  type MealPresence,
  MealPresenceUnknownError,
} from '@/lib/domain/meals/save/meal-presence';
import { useMealCardActions } from '../use-meal-card-actions';

const client = new QueryClient();
const DATE = '2026-12-17';
const key = loggingDayKeys.byUserDateOffset('viewer', DATE, 0);
const { toast, remove, check, duplicate, premium } = vi.hoisted(() => ({
  toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }),
  remove: vi.fn(),
  check: vi.fn(),
  duplicate: vi.fn(),
  premium: vi.fn(() => true),
}));
vi.mock('@tanstack/react-query', async (original) => ({
  ...(await original<typeof import('@tanstack/react-query')>()),
  useQueryClient: () => client,
}));
vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));
vi.mock('sonner', () => ({ toast }));
vi.mock('@/lib/actions/meals/mutate-meal', () => ({
  deleteMealAction: remove,
}));
vi.mock('@/lib/domain/meals/save/meal-presence', async (original) => ({
  ...(await original<typeof import('@/lib/domain/meals/save/meal-presence')>()),
  checkMealOnDay: check,
}));
vi.mock('@/hooks/meals/mutations/use-duplicate-meal', () => ({
  useDuplicateMeal: () => ({ mutateAsync: duplicate }),
}));
vi.mock('@/hooks/meals/mutations/use-update-meal', () => ({
  useUpdateMeal: vi.fn(),
}));
vi.mock('@/components/billing/premium-guard-provider', () => ({
  usePremiumGuard: () => ({ requirePremium: premium }),
}));

const meal = (id: string, rawInput = id) => ({ id, rawInput }) as PersistedMeal;
const day = () => client.getQueryData<LoggingDayData>(key);
const dayOf = (...meals: PersistedMeal[]): LoggingDayData => ({
  persistedMeals: meals,
  pendingConfirmations: [],
  markedComplete: false,
});

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

beforeEach(() => {
  vi.clearAllMocks();
  premium.mockReturnValue(true);
  client.clear();
  client.setQueryData(key, dayOf(meal('a'), meal('b'), meal('c')));
});

function renderActions(selectedDate = DATE, userId = 'viewer') {
  return renderHook(
    (props: { selectedDate: string; userId: string }) =>
      useMealCardActions(props),
    { initialProps: { selectedDate, userId } }
  );
}

const undoToast = (index: number) => toast.mock.calls[index][1];
const hidden = (hook: ReturnType<typeof renderActions>) => [
  ...hook.result.current.hiddenMealIds,
];

describe('removing a meal', () => {
  it('keeps the meal out through a refetch and Undo restores it once without a delete', () => {
    const hook = renderActions();
    act(() => hook.result.current.handleDeleteMeal('a'));
    expect(undoToast(0).duration).toBe(5000);
    expect(hidden(hook)).toEqual(['a']);

    client.setQueryData(key, {
      ...dayOf(meal('a'), meal('b'), meal('c', 'edited')),
      markedComplete: true,
    });
    expect(hidden(hook)).toEqual(['a']);

    act(() => undoToast(0).action.onClick());
    act(() => undoToast(0).action.onClick());
    expect(hidden(hook)).toEqual([]);
    expect(day()).toEqual({
      ...dayOf(meal('a'), meal('b'), meal('c', 'edited')),
      markedComplete: true,
    });
    expect(remove).not.toHaveBeenCalled();
  });

  it('holds per account, day and meal', () => {
    const hook = renderActions();
    act(() => hook.result.current.handleDeleteMeal('a'));
    act(() => hook.result.current.handleDeleteMeal('b'));
    hook.rerender({ selectedDate: '2026-12-18', userId: 'viewer' });
    expect(hidden(hook)).toEqual([]);
    hook.rerender({ selectedDate: DATE, userId: 'viewer' });
    act(() => undoToast(0).action.onClick());
    expect(hidden(hook)).toEqual(['b']);
  });

  it('drops the saved row before releasing the hold, even with a refetch racing the delete', async () => {
    const hook = renderActions();
    act(() => hook.result.current.handleDeleteMeal('a'));
    const stale = deferred<LoggingDayData>();
    const refetch = client
      .fetchQuery({ queryKey: key, queryFn: () => stale.promise })
      .catch(() => undefined);
    const invalidate = vi.spyOn(client, 'invalidateQueries');
    remove.mockResolvedValueOnce({ success: true });

    await act(() => undoToast(0).onAutoClose());
    stale.resolve(dayOf(meal('a'), meal('b'), meal('c', 'edited')));
    await refetch;

    expect(remove).toHaveBeenCalledOnce();
    expect(hidden(hook)).toEqual([]);
    expect(day()?.persistedMeals).toEqual([meal('b'), meal('c')]);
    expect(invalidate).toHaveBeenCalledWith(
      expect.objectContaining({ refetchType: 'active' })
    );
    hook.rerender({ selectedDate: DATE, userId: 'viewer' });
    expect(day()?.persistedMeals.map((m) => m.id)).toEqual(['b', 'c']);
  });

  it('restores only that meal with one localized toast when the day still has it', async () => {
    const hook = renderActions();
    act(() => hook.result.current.handleDeleteMeal('a'));
    act(() => hook.result.current.handleDeleteMeal('b'));
    remove.mockRejectedValueOnce(new Error('Service unavailable'));
    check.mockResolvedValueOnce({
      status: 'present',
      meal: meal('a'),
    } satisfies MealPresence);

    await act(() => undoToast(0).onAutoClose());

    expect(check).toHaveBeenCalledWith({
      mealId: 'a',
      date: DATE,
      timezoneOffset: new Date().getTimezoneOffset(),
    });
    expect(hidden(hook)).toEqual(['b']);
    expect(day()?.persistedMeals.map((m) => m.id)).toEqual(['a', 'b', 'c']);
    expect(toast.error).toHaveBeenCalledOnce();
    expect(toast.error).toHaveBeenCalledWith('removeMealError');
  });

  it('treats a rejected delete as done when the day no longer has the meal', async () => {
    const hook = renderActions();
    act(() => hook.result.current.handleDeleteMeal('a'));
    remove.mockRejectedValueOnce(new Error('Failed to fetch'));
    check.mockResolvedValueOnce({ status: 'absent' } satisfies MealPresence);

    await act(() => undoToast(0).onAutoClose());

    expect(toast.error).not.toHaveBeenCalled();
    expect(hidden(hook)).toEqual([]);
    expect(day()?.persistedMeals.map((m) => m.id)).toEqual(['b', 'c']);
  });

  it.each([
    ['an unreadable day', new Error('offline'), 1],
    ['a lost session', new ApiError('UNAUTHORIZED', 401, false), 0],
    ['a forbidden read', new ApiError('FORBIDDEN', 403, false), 0],
  ])('restores the meal after %s', async (_label, error, toasts) => {
    const hook = renderActions();
    act(() => hook.result.current.handleDeleteMeal('a'));
    remove.mockRejectedValueOnce(new Error('boom'));
    check.mockResolvedValueOnce({ status: 'unknown', error });

    await act(() => undoToast(0).onAutoClose());

    expect(hidden(hook)).toEqual([]);
    expect(toast.error).toHaveBeenCalledTimes(toasts);
  });

  it('sends no delete after the account changes', async () => {
    const hook = renderActions();
    act(() => hook.result.current.handleDeleteMeal('a'));
    hook.rerender({ selectedDate: DATE, userId: 'someone-else' });

    await act(() => undoToast(0).onAutoClose());

    expect(remove).not.toHaveBeenCalled();
    expect(toast.error).not.toHaveBeenCalled();
    hook.rerender({ selectedDate: DATE, userId: 'viewer' });
    expect(hidden(hook)).toEqual([]);
  });

  it('keeps a newer copy and never recreates a cleared cache', () => {
    const hook = renderActions();
    act(() => hook.result.current.handleDeleteMeal('a'));
    client.setQueryData(key, dayOf(meal('a', 'new')));
    act(() => undoToast(0).action.onClick());
    expect(day()?.persistedMeals).toEqual([meal('a', 'new')]);
    act(() => hook.result.current.handleDeleteMeal('a'));
    client.clear();
    act(() => undoToast(1).action.onClick());
    expect(day()).toBeUndefined();
  });
});

describe('Log again', () => {
  const sentIds = () =>
    duplicate.mock.calls.map(([variables]) => variables.newMealId);

  it('posts once while a tap is in flight, then confirms with one toast', async () => {
    const pending = deferred<unknown>();
    duplicate.mockReturnValueOnce(pending.promise);
    const hook = renderActions();

    hook.result.current.handleLogAgain(meal('a'));
    hook.result.current.handleLogAgain(meal('a'));
    expect(duplicate).toHaveBeenCalledOnce();

    await act(async () => pending.resolve({}));
    expect(toast.success).toHaveBeenCalledOnce();
    expect(toast.success).toHaveBeenCalledWith('savedMeal');
  });

  it('keeps the same ID for a manual retry when the save is unconfirmed', async () => {
    duplicate.mockRejectedValueOnce(
      new MealPresenceUnknownError(new Error('offline'))
    );
    const hook = renderActions();

    await act(async () => hook.result.current.handleLogAgain(meal('a')));
    expect(toast.error).toHaveBeenCalledWith('logAgainUnconfirmed');
    expect(duplicate).toHaveBeenCalledOnce();

    duplicate.mockResolvedValueOnce({});
    await act(async () => hook.result.current.handleLogAgain(meal('a')));
    expect(sentIds()[1]).toBe(sentIds()[0]);
    expect(toast.success).toHaveBeenCalledOnce();
  });

  it('reuses the ID after a verified failure too, and starts a new one after success', async () => {
    duplicate.mockRejectedValueOnce(new Error('Service unavailable'));
    const hook = renderActions();

    await act(async () => hook.result.current.handleLogAgain(meal('a')));
    expect(toast.error).toHaveBeenCalledWith('logAgainError');

    duplicate.mockResolvedValue({});
    await act(async () => hook.result.current.handleLogAgain(meal('a')));
    await act(async () => hook.result.current.handleLogAgain(meal('a')));
    const [first, retry, later] = sentIds();
    expect(retry).toBe(first);
    expect(later).not.toBe(first);
  });

  it('scopes the pending attempt to the meal, day and account', async () => {
    duplicate.mockReturnValue(new Promise(() => {}));
    const hook = renderActions();

    hook.result.current.handleLogAgain(meal('a'));
    hook.result.current.handleLogAgain(meal('b'));
    hook.rerender({ selectedDate: '2026-12-18', userId: 'viewer' });
    hook.result.current.handleLogAgain(meal('a'));
    hook.rerender({ selectedDate: DATE, userId: 'someone-else' });
    hook.result.current.handleLogAgain(meal('a'));

    expect(new Set(sentIds()).size).toBe(4);
  });

  it('drops the attempt quietly when the check finds the session gone', async () => {
    duplicate.mockRejectedValueOnce(
      new MealPresenceUnknownError(new ApiError('UNAUTHORIZED', 401, false))
    );
    const hook = renderActions();

    await act(async () => hook.result.current.handleLogAgain(meal('a')));
    expect(toast.error).not.toHaveBeenCalled();
  });

  it('stops at the Premium gate', () => {
    premium.mockReturnValue(false);
    renderActions().result.current.handleLogAgain(meal('a'));
    expect(duplicate).not.toHaveBeenCalled();
  });
});
