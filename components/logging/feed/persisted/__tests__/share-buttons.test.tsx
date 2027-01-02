// @vitest-environment jsdom
import {
  QueryClient,
  QueryClientProvider,
  useQuery,
} from '@tanstack/react-query';
import {
  render as mount,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { useRef, useState } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { StopSharingDialog } from '@/components/groups/feed/stop-sharing-dialog';
import { dailyMealsKeys, loggingDayKeys } from '@/lib/domain/meals/query-keys';

interface MutateCallbacks {
  onSuccess: (result: {
    mealId: string;
    shareId: string;
    visibility: 'private' | 'circle';
  }) => void;
  onError: () => void;
}

const mocks = vi.hoisted(() => ({
  mutate: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock('@/hooks/social/sharing/use-share-meal', () => ({
  useShareMeal: () => ({ isPending: false, mutate: mocks.mutate }),
}));

vi.mock('@/lib/domain/social/circle-client', () => ({
  setMealShareVisibility: async (mealId: string, visibility: string) => ({
    mealId,
    visibility,
    shareId: 'share-1',
  }),
}));
vi.mock('sonner', () => ({
  toast: { success: mocks.toastSuccess, error: mocks.toastError },
}));

import { ShareToCircleButton } from '../share-buttons';

const SHARED = { shareId: 'share-1', visibility: 'circle' };

/** Settles every mutation through one of its callbacks, as the server would. */
function settleWith(outcome: keyof MutateCallbacks) {
  mocks.mutate.mockImplementation(
    (
      input: { mealId: string; visibility: 'private' | 'circle' },
      callbacks: MutateCallbacks
    ) => callbacks[outcome]({ ...input, shareId: SHARED.shareId })
  );
}

function render(child: React.ReactElement, client = new QueryClient()) {
  return mount(child, {
    wrapper: ({ children }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  });
}

describe('ShareToCircleButton', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders only the circle toggle for a shared meal', () => {
    render(<ShareToCircleButton mealId="meal-1" share={SHARED} />);

    // A "Share card" link used to sit beside it. It pointed at the macro-card
    // image, which renders only for a signed-in viewer in the sharer's circle,
    // so the people it was sent to got a JSON error instead.
    const buttons = screen.getAllByRole('button');
    expect(buttons).toHaveLength(1);
    expect(buttons[0]).toHaveAccessibleName('shared');
    expect(buttons[0]).toHaveAttribute('aria-pressed', 'true');
  });

  it('unshares a shared meal and confirms it with a toast', async () => {
    const user = userEvent.setup();
    settleWith('onSuccess');
    render(<ShareToCircleButton mealId="meal-1" share={SHARED} />);

    await user.click(screen.getByRole('button', { name: 'shared' }));

    expect(mocks.mutate).toHaveBeenCalledWith(
      { mealId: 'meal-1', visibility: 'private' },
      expect.anything()
    );
    expect(mocks.toastSuccess).toHaveBeenCalledWith('unsharedToast');
    expect(screen.getByRole('button', { name: 'share' })).toHaveAttribute(
      'aria-pressed',
      'false'
    );
  });

  it('follows a post made private from Circle while the log stays open', () => {
    const { rerender } = render(
      <ShareToCircleButton mealId="meal-1" share={SHARED} />
    );
    rerender(
      <ShareToCircleButton
        mealId="meal-1"
        share={{ ...SHARED, visibility: 'private' }}
      />
    );
    expect(screen.getByRole('button', { name: 'share' })).toHaveAttribute(
      'aria-pressed',
      'false'
    );
  });

  it('shows Share again after a private meal was reshared and taken down in the same session', async () => {
    const user = userEvent.setup();
    settleWith('onSuccess');
    const client = new QueryClient();
    const queryKey = loggingDayKeys.byUserDateOffset(
      'viewer',
      '2026-10-07',
      420
    );
    const day = {
      persistedMeals: [
        { id: 'meal-1', share: { ...SHARED, visibility: 'private' } },
      ],
    };
    const daily = dailyMealsKeys.byDate('2026-10-07');
    client.setQueryData(queryKey, day);
    client.setQueryData(daily, day.persistedMeals);
    function Log() {
      const { data } = useQuery({
        queryKey,
        queryFn: async () => structuredClone(day),
        staleTime: Infinity,
      });
      return (
        <ShareToCircleButton
          mealId="meal-1"
          share={data?.persistedMeals[0].share ?? null}
        />
      );
    }
    function Stop() {
      const [open, setOpen] = useState(false);
      const opener = useRef<HTMLButtonElement>(null);
      return (
        <>
          <button type="button" ref={opener} onClick={() => setOpen(true)}>
            open-stop
          </button>
          <StopSharingDialog
            mealId="meal-1"
            open={open}
            onOpenChange={setOpen}
            returnFocusRef={opener}
          />
        </>
      );
    }
    const view = render(
      <div>
        <Log />
        <Stop />
      </div>,
      client
    );
    await user.click(screen.getByRole('button', { name: 'share' }));
    await screen.findByRole('button', { name: 'shared' });
    expect(client.getQueryData(daily)).toEqual([
      { id: 'meal-1', share: SHARED },
    ]);
    expect(client.getQueryData(queryKey)).toEqual({
      persistedMeals: client.getQueryData(daily),
    });
    await user.click(screen.getByRole('button', { name: 'open-stop' }));
    await user.click(
      within(screen.getByRole('alertdialog')).getByRole('button', {
        name: 'stop',
      })
    );
    await waitFor(() =>
      expect(mocks.toastSuccess).toHaveBeenCalledWith(
        'unsharedToast',
        expect.anything()
      )
    );
    expect(client.getQueryData(daily)).toEqual(day.persistedMeals);
    view.rerender(
      <div>
        <Log />
      </div>
    );
    expect(screen.getByRole('button', { name: 'share' })).toHaveAttribute(
      'aria-pressed',
      'false'
    );
  });

  it('keeps an inactive dashboard day stale after another meal was deleted', async () => {
    const client = new QueryClient();
    const daily = dailyMealsKeys.byDate('2026-10-07');
    const meals = [
      { id: 'removed', share: null },
      { id: 'meal-1', share: null },
    ];
    client.setQueryData(daily, meals, { updatedAt: 100 });
    await client.invalidateQueries({ queryKey: daily });
    settleWith('onSuccess');
    render(<ShareToCircleButton mealId="meal-1" share={null} />, client);
    await userEvent
      .setup()
      .click(screen.getByRole('button', { name: 'share' }));
    expect(client.getQueryState(daily)).toMatchObject({
      isInvalidated: true,
      dataUpdatedAt: 100,
    });
  });

  it('ignores an older in-flight log read without losing the next refresh', async () => {
    const client = new QueryClient();
    const queryKey = loggingDayKeys.byUserDateOffset(
      'viewer',
      '2026-10-07',
      420
    );
    const day = { persistedMeals: [{ id: 'meal-1', share: null }] };
    client.setQueryData(queryKey, day);
    const pending = Promise.withResolvers<typeof day>();
    const read = client
      .fetchQuery({ queryKey, queryFn: () => pending.promise })
      .catch(() => undefined);
    settleWith('onSuccess');
    render(<ShareToCircleButton mealId="meal-1" share={null} />, client);
    await userEvent
      .setup()
      .click(screen.getByRole('button', { name: 'share' }));
    pending.resolve(day);
    await read;
    expect(client.getQueryData(queryKey)).toEqual({
      persistedMeals: [{ id: 'meal-1', share: SHARED }],
    });
    expect(client.getQueryState(queryKey)?.isInvalidated).toBe(true);
  });

  it('keeps the selected circle inside the larger tap target', () => {
    render(<ShareToCircleButton mealId="meal-1" share={SHARED} />);
    const button = screen.getByRole('button', { name: 'shared' });
    expect(button).toHaveClass('size-11');
    expect(button).not.toHaveClass('bg-kallo-hover');
    expect(button.firstElementChild).toHaveClass(
      'size-8',
      'rounded-full',
      'bg-kallo-hover'
    );
    expect(button.querySelector('svg')).toHaveClass('size-icon-action');
  });

  it('stays unshared and says so when sharing fails', async () => {
    const user = userEvent.setup();
    settleWith('onError');
    render(<ShareToCircleButton mealId="meal-1" share={null} />);

    await user.click(screen.getByRole('button', { name: 'share' }));

    expect(mocks.mutate).toHaveBeenCalledWith(
      { mealId: 'meal-1', visibility: 'circle' },
      expect.anything()
    );
    expect(mocks.toastError).toHaveBeenCalledWith('errorShare');
    expect(screen.getByRole('button', { name: 'share' })).toHaveAttribute(
      'aria-pressed',
      'false'
    );
  });
});
