// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  hasActivationPending,
  markActivationPending,
  pendingCheckoutOutcome,
  recordCheckoutOutcome,
} from '@/lib/domain/billing/activation/activation-pending';
import type { Package } from '@/lib/domain/billing/web-purchases';

const mocks = vi.hoisted(() => ({
  purchasePackage: vi.fn(),
  pollUntilPremium: vi.fn(),
  checkPlan: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock('@/lib/domain/billing/web-purchases', () => ({
  purchasePackage: mocks.purchasePackage,
}));
vi.mock('@/lib/domain/billing/activation/paywall-activation', () => ({
  pollUntilPremium: mocks.pollUntilPremium,
  checkPlan: mocks.checkPlan,
}));
vi.mock('@/lib/infra/telemetry/analytics/track', () => ({ track: vi.fn() }));
vi.mock('sonner', () => ({
  toast: { success: mocks.toastSuccess, error: mocks.toastError },
}));
vi.mock('next-intl', () => ({
  useLocale: () => 'en',
  useTranslations: () => (key: string) => key,
}));
vi.mock('@tanstack/react-query', () => ({ useQueryClient: () => ({}) }));

import { usePaywallPurchase } from '../use-paywall-purchase';

const PKG = { identifier: '$rc_annual' } as unknown as Package;

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => {
    resolve = r;
  });
  return { promise, resolve };
}

async function buy(result: { current: ReturnType<typeof usePaywallPurchase> }) {
  await act(async () => {
    await result.current.select(PKG);
  });
}

describe('usePaywallPurchase', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.clearAllMocks();
  });

  it("ignores a checkout that resolves after the account changed — never another account's receipt", async () => {
    const checkout = deferred<{ status: string }>();
    mocks.purchasePackage.mockReturnValue(checkout.promise);
    mocks.pollUntilPremium.mockResolvedValue(true);
    const { result, rerender } = renderHook(
      ({ userId }) => usePaywallPurchase(userId),
      { initialProps: { userId: 'user-a' } }
    );

    let pending!: Promise<void>;
    act(() => {
      pending = result.current.select(PKG);
    });
    rerender({ userId: 'user-b' });
    await act(async () => {
      checkout.resolve({ status: 'payment_pending' });
      await pending;
    });

    expect(result.current.outcome).toBeNull();
    expect(result.current.succeeded).toBe(false);
    expect(result.current.purchasing).toBe(false);
    expect(pendingCheckoutOutcome('user-b')).toBeNull();
  });

  it('clears everything when the account changes', async () => {
    mocks.purchasePackage.mockResolvedValue({ status: 'payment_pending' });
    const { result, rerender } = renderHook(
      ({ userId }) => usePaywallPurchase(userId),
      { initialProps: { userId: 'user-a' } }
    );
    await buy(result);
    expect(result.current.outcome).toBe('payment_pending');

    rerender({ userId: 'user-b' });
    expect(result.current.outcome).toBeNull();
  });

  it('clearReceipt drops a finished purchase but keeps an unresolved one', async () => {
    mocks.purchasePackage.mockResolvedValue({ status: 'payment_pending' });
    const { result } = renderHook(() => usePaywallPurchase('user-a'));
    await buy(result);

    act(() => result.current.clearReceipt());
    expect(result.current.outcome).toBe('payment_pending');
  });

  it('clearReceipt clears the success state', async () => {
    mocks.purchasePackage.mockResolvedValue({ status: 'success' });
    mocks.pollUntilPremium.mockResolvedValue(true);
    const { result } = renderHook(() => usePaywallPurchase('user-a'));
    await buy(result);
    expect(result.current.succeeded).toBe(true);
    expect(mocks.toastSuccess).toHaveBeenCalledWith('successToast');

    act(() => result.current.clearReceipt());
    expect(result.current.succeeded).toBe(false);
  });

  it('keeps a cancelled checkout quiet and forgets the marker', async () => {
    mocks.purchasePackage.mockResolvedValue({ status: 'cancelled' });
    const { result } = renderHook(() => usePaywallPurchase('user-a'));
    await buy(result);

    expect(result.current.outcome).toBeNull();
    expect(mocks.toastError).not.toHaveBeenCalled();
    expect(mocks.toastSuccess).not.toHaveBeenCalled();
    expect(hasActivationPending('user-a')).toBe(false);
  });

  it('lets a definite rejection be retried with a fresh checkout', async () => {
    mocks.purchasePackage.mockRejectedValueOnce(new Error('declined'));
    const { result } = renderHook(() => usePaywallPurchase('user-a'));
    await buy(result);

    expect(mocks.toastError).toHaveBeenCalledWith('errorToast');
    expect(result.current.outcome).toBeNull();
    expect(result.current.purchasing).toBe(false);

    mocks.purchasePackage.mockResolvedValueOnce({ status: 'cancelled' });
    await buy(result);
    expect(mocks.purchasePackage).toHaveBeenCalledTimes(2);
  });

  it('holds payment pending without a toast or a success claim', async () => {
    mocks.purchasePackage.mockResolvedValue({ status: 'payment_pending' });
    const { result } = renderHook(() => usePaywallPurchase('user-a'));
    await buy(result);

    expect(result.current.outcome).toBe('payment_pending');
    expect(result.current.succeeded).toBe(false);
    expect(mocks.toastSuccess).not.toHaveBeenCalled();
    expect(mocks.pollUntilPremium).not.toHaveBeenCalled();
    expect(pendingCheckoutOutcome('user-a')).toBe('payment_pending');
  });

  it('keeps a store confirmation through a reload during the first activation check', async () => {
    const poll = deferred<boolean>();
    mocks.purchasePackage.mockResolvedValue({ status: 'success' });
    mocks.pollUntilPremium.mockReturnValue(poll.promise);
    const { result } = renderHook(() => usePaywallPurchase('user-a'));
    let purchase!: Promise<void>;
    await act(async () => {
      purchase = result.current.select(PKG);
    });
    expect(result.current.outcome).toBe('confirmed');
    expect(result.current.checking).toBe(true);
    const reopened = renderHook(() => usePaywallPurchase('user-a'));
    expect(reopened.result.current.outcome).toBe('confirmed');
    await buy(reopened.result);
    await act(() => result.current.check());
    expect(mocks.purchasePackage).toHaveBeenCalledTimes(1);
    expect(mocks.checkPlan).not.toHaveBeenCalled();
    await act(async () => {
      poll.resolve(false);
      await purchase;
    });
    expect(result.current.checking).toBe(false);
    expect(result.current.outcome).toBe('confirmed');
  });

  it('marks a confirmed purchase that has not activated as confirmed, not pending', async () => {
    mocks.purchasePackage.mockResolvedValue({ status: 'success' });
    mocks.pollUntilPremium.mockResolvedValue(false);
    const { result } = renderHook(() => usePaywallPurchase('user-a'));
    await buy(result);

    expect(result.current.outcome).toBe('confirmed');
    expect(result.current.succeeded).toBe(false);
    expect(mocks.toastSuccess).not.toHaveBeenCalled();
    expect(pendingCheckoutOutcome('user-a')).toBe('confirmed');
  });

  it('records an unknown checkout result as unconfirmed, with no error toast', async () => {
    mocks.purchasePackage.mockResolvedValue({ status: 'unconfirmed' });
    const { result } = renderHook(() => usePaywallPurchase('user-a'));
    await buy(result);

    expect(result.current.outcome).toBe('unconfirmed');
    expect(mocks.toastError).not.toHaveBeenCalled();
    expect(mocks.pollUntilPremium).not.toHaveBeenCalled();
    expect(pendingCheckoutOutcome('user-a')).toBe('unconfirmed');
  });

  it('restores an unresolved outcome for the same account on a later visit', () => {
    markActivationPending('user-a');
    recordCheckoutOutcome('user-a', 'unconfirmed');
    const { result } = renderHook(() => usePaywallPurchase('user-a'));
    expect(result.current.outcome).toBe('unconfirmed');

    const other = renderHook(() => usePaywallPurchase('user-b'));
    expect(other.result.current.outcome).toBeNull();
  });

  it('never infers an outcome from the pre-checkout marker alone', () => {
    markActivationPending('user-a');
    const { result } = renderHook(() => usePaywallPurchase('user-a'));
    expect(result.current.outcome).toBeNull();
  });

  it('checks the account instead of buying while an outcome is unresolved', async () => {
    markActivationPending('user-a');
    recordCheckoutOutcome('user-a', 'unconfirmed');
    const { result } = renderHook(() => usePaywallPurchase('user-a'));
    await buy(result);

    expect(mocks.purchasePackage).not.toHaveBeenCalled();
    expect(result.current.outcome).toBe('unconfirmed');
  });

  it('starts one checkout for a double tap', async () => {
    const checkout = deferred<{ status: string }>();
    mocks.purchasePackage.mockReturnValue(checkout.promise);
    const { result } = renderHook(() => usePaywallPurchase('user-a'));
    let first!: Promise<void>;
    let second!: Promise<void>;
    act(() => {
      first = result.current.select(PKG);
      second = result.current.select(PKG);
    });
    await act(async () => {
      checkout.resolve({ status: 'cancelled' });
      await Promise.all([first, second]);
    });
    expect(mocks.purchasePackage).toHaveBeenCalledTimes(1);
  });

  describe('check', () => {
    function withOutcome(
      outcome: 'unconfirmed' | 'payment_pending' | 'confirmed'
    ) {
      markActivationPending('user-a');
      recordCheckoutOutcome('user-a', outcome);
      return renderHook(() => usePaywallPurchase('user-a'));
    }

    it('returns an unconfirmed attempt to the plans only when the account reads Free', async () => {
      mocks.checkPlan.mockResolvedValue('free');
      const { result } = withOutcome('unconfirmed');
      await act(async () => {
        await result.current.check();
      });

      expect(result.current.outcome).toBeNull();
      expect(result.current.succeeded).toBe(false);
      expect(pendingCheckoutOutcome('user-a')).toBeNull();
      expect(hasActivationPending('user-a')).toBe(true);
      expect(mocks.purchasePackage).not.toHaveBeenCalled();
    });

    it('keeps the current status when the check fails', async () => {
      mocks.checkPlan.mockResolvedValue('failed');
      for (const outcome of [
        'unconfirmed',
        'payment_pending',
        'confirmed',
      ] as const) {
        window.localStorage.clear();
        const { result, unmount } = withOutcome(outcome);
        await act(async () => {
          await result.current.check();
        });
        expect(result.current.outcome).toBe(outcome);
        expect(result.current.checking).toBe(false);
        expect(pendingCheckoutOutcome('user-a')).toBe(outcome);
        unmount();
      }
    });

    it('keeps payment pending and activation pending when the account still reads Free', async () => {
      mocks.checkPlan.mockResolvedValue('free');
      for (const outcome of ['payment_pending', 'confirmed'] as const) {
        window.localStorage.clear();
        const { result, unmount } = withOutcome(outcome);
        await act(async () => {
          await result.current.check();
        });
        expect(result.current.outcome).toBe(outcome);
        unmount();
      }
    });

    it('shows success only once the account reads Premium', async () => {
      mocks.checkPlan.mockResolvedValue('premium');
      const { result } = withOutcome('confirmed');
      await act(async () => {
        await result.current.check();
      });

      expect(result.current.succeeded).toBe(true);
      expect(result.current.outcome).toBeNull();
      expect(hasActivationPending('user-a')).toBe(false);
    });

    it('is busy while it runs and ignores a second tap', async () => {
      const plan = deferred<string>();
      mocks.checkPlan.mockReturnValue(plan.promise);
      const { result } = withOutcome('payment_pending');
      let first!: Promise<void>;
      act(() => {
        first = result.current.check();
      });
      expect(result.current.checking).toBe(true);
      expect(result.current.outcome).toBe('payment_pending');
      await act(async () => {
        await result.current.check();
      });
      await act(async () => {
        plan.resolve('free');
        await first;
      });
      expect(mocks.checkPlan).toHaveBeenCalledTimes(1);
      expect(result.current.checking).toBe(false);
      expect(mocks.purchasePackage).not.toHaveBeenCalled();
    });
  });

  it('resolves to success when the account turns paid Premium elsewhere', () => {
    markActivationPending('user-a');
    recordCheckoutOutcome('user-a', 'unconfirmed');
    const { result, rerender } = renderHook(
      ({ paid }) => usePaywallPurchase('user-a', { paid }),
      { initialProps: { paid: false } }
    );
    expect(result.current.outcome).toBe('unconfirmed');

    rerender({ paid: true });
    expect(result.current.outcome).toBeNull();
    expect(result.current.succeeded).toBe(true);
    expect(pendingCheckoutOutcome('user-a')).toBeNull();
  });
});
