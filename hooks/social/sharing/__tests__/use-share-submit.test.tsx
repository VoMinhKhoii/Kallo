// @vitest-environment jsdom
import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const toastMock = vi.hoisted(() => {
  const fn = vi.fn() as ReturnType<typeof vi.fn> & {
    success: ReturnType<typeof vi.fn>;
    error: ReturnType<typeof vi.fn>;
  };
  fn.success = vi.fn();
  fn.error = vi.fn();
  return fn;
});
vi.mock('sonner', () => ({ toast: toastMock }));

import type { ShareDraft } from '@/hooks/social/sharing/use-share-draft';
import { useShareSubmit } from '@/hooks/social/sharing/use-share-submit';

interface ToastOptions {
  duration: number;
  action: { label: string; onClick: () => void };
  onAutoClose: () => void;
  onDismiss: () => void;
}

const draft = {
  seated: [{}, {}],
  submission: (mealId: string, isSplit: boolean) => ({
    mealId,
    friendUserIds: ['u1', 'u2'],
    mode: isSplit ? 'split' : 'copy',
  }),
} as unknown as ShareDraft;

const t = ((key: string, values?: { count: number }) =>
  values ? `${key}:${values.count}` : key) as never;

function setup(canShare: boolean, mode: 'whole' | 'split' = 'split') {
  const share = { mutate: vi.fn() };
  const onDone = vi.fn();
  const { result } = renderHook(() =>
    useShareSubmit({
      draft,
      canShare,
      mealId: 'meal-1',
      mode,
      share,
      t,
      onDone,
    })
  );
  return { share, onDone, submit: result.current };
}

const lastOptions = () => toastMock.mock.calls.at(-1)?.[1] as ToastOptions;

describe('useShareSubmit', () => {
  beforeEach(() => vi.clearAllMocks());

  it('sends nothing while the recipients are unverified', () => {
    const { share, onDone, submit } = setup(false);
    submit();

    expect(toastMock).not.toHaveBeenCalled();
    expect(share.mutate).not.toHaveBeenCalled();
    expect(onDone).not.toHaveBeenCalled();
  });

  it.each(['split', 'whole'] as const)(
    'shows a neutral pending toast in %s mode',
    (mode) => {
      const { share, submit } = setup(true, mode);
      submit();

      expect(toastMock).toHaveBeenCalledWith('sharing:2', expect.anything());
      expect(toastMock.success).not.toHaveBeenCalled();
      expect(lastOptions().duration).toBe(5000);
      expect(share.mutate).not.toHaveBeenCalled();
    }
  );

  it('sends once after the undo window, never again on dismiss', () => {
    const { share, submit } = setup(true);
    submit();
    lastOptions().onAutoClose();
    lastOptions().onDismiss();

    expect(share.mutate).toHaveBeenCalledTimes(1);
  });

  it('sends nothing after Undo', () => {
    const { share, submit } = setup(true);
    submit();
    lastOptions().action.onClick();
    lastOptions().onDismiss();

    expect(share.mutate).not.toHaveBeenCalled();
  });

  it('offers a retry when the send fails, without retrying on its own', () => {
    const { share, submit } = setup(true);
    submit();
    lastOptions().onAutoClose();
    share.mutate.mock.calls[0][1].onError();

    expect(toastMock.error).toHaveBeenCalledTimes(1);
    expect(share.mutate).toHaveBeenCalledTimes(1);
    toastMock.error.mock.calls[0][1].action.onClick();
    expect(share.mutate).toHaveBeenCalledTimes(2);
  });
});
