// @vitest-environment jsdom
import { render, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import type React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { EntitlementsResponse } from '@/lib/domain/billing/entitlements-client';
import type { Package } from '@/lib/domain/billing/web-purchases';

const mocks = vi.hoisted(() => ({
  openDialog: vi.fn(),
  useEntitlements: vi.fn(),
  useWebPrices: vi.fn(),
  offerings: vi.fn(),
  select: vi.fn(),
  check: vi.fn(),
  purchase: vi.fn(),
  refetchEntitlements: vi.fn(),
  refetchOfferings: vi.fn(),
  push: vi.fn(),
}));

vi.mock('motion/react', () => {
  const plain =
    (Tag: 'div' | 'h1' | 'h2' | 'p') =>
    ({ children, ...props }: React.PropsWithChildren<object>) => (
      <Tag {...props}>{children}</Tag>
    );
  return {
    useReducedMotion: () => true,
    motion: {
      div: plain('div'),
      h1: plain('h1'),
      h2: plain('h2'),
      p: plain('p'),
    },
  };
});
vi.mock('@/components/auth/auth-provider', () => ({
  useAuthDialog: () => ({ openDialog: mocks.openDialog }),
}));
vi.mock('@/hooks/billing/use-entitlements', () => ({
  useEntitlements: mocks.useEntitlements,
}));
vi.mock('@/hooks/billing/use-web-prices', () => ({
  useWebPrices: mocks.useWebPrices,
}));
vi.mock('@/hooks/billing/use-paywall-offerings', () => ({
  usePaywallOfferings: mocks.offerings,
}));
vi.mock('@/hooks/billing/use-paywall-purchase', () => ({
  usePaywallPurchase: mocks.purchase,
}));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mocks.push }),
}));
vi.mock('@/lib/infra/telemetry/analytics/track', () => ({ track: vi.fn() }));
vi.mock('@/hooks/ui/use-is-late-night', () => ({
  useIsLateNight: () => false,
}));

import { ApplyPricingRequest } from '../checkout/apply-pricing-request';
import { PricingBackLink } from '../checkout/back-link';
import { PricingCheckoutProvider } from '../checkout/pricing-checkout-provider';
import { PricingSection } from '../pricing-section';

// The offering a VN buyer's checkout would use — prices in đồng, paid week.
const WEEK = {
  price: { amountMicros: 7_999e6, currency: 'VND' },
  period: { number: 1, unit: 'week' },
};
const ANNUAL = {
  identifier: '$rc_annual',
  webBillingProduct: {
    identifier: 'pri_01kz49s9jm5m5xhzwktnz4005q',
    price: { amountMicros: 449_000e6, currency: 'VND' },
    introPricePhase: WEEK,
  },
} as unknown as Package;
const MONTHLY = {
  identifier: '$rc_monthly',
  webBillingProduct: {
    identifier: 'pri_01kz49s9hjsmk53evgrsh55ccr',
    price: { amountMicros: 49_000e6, currency: 'VND' },
    introPricePhase: WEEK,
  },
} as unknown as Package;

const LIVE_USD = {
  monthly: { amount: 7.99, currency: 'USD' },
  yearly: { amount: 29.99, currency: 'USD' },
  intro: { price: { amount: 0.89, currency: 'USD' }, days: 7 },
};

function entitlements(
  overrides: Partial<EntitlementsResponse> = {}
): EntitlementsResponse {
  return {
    userId: 'user-1',
    purchasesEnabled: true,
    tier: 'free',
    reconciliationRequired: false,
    isLifetime: false,
    expiresAt: null,
    willRenew: false,
    source: null,
    store: null,
    managementUrl: null,
    managementStore: null,
    hasActiveSubscription: false,
    enforcementEnabled: true,
    features: {} as EntitlementsResponse['features'],
    ...overrides,
  };
}

function purchaseState(overrides: Record<string, unknown> = {}) {
  return {
    pendingId: null,
    purchasing: false,
    succeeded: false,
    outcome: null,
    checking: false,
    select: mocks.select,
    check: mocks.check,
    clearReceipt: vi.fn(),
    ...overrides,
  };
}

function renderPricing(request?: {
  userId: string | null;
  from: string | null;
}) {
  return render(
    <PricingCheckoutProvider>
      <PricingBackLink />
      <PricingSection />
      {request && <ApplyPricingRequest {...request} />}
    </PricingCheckoutProvider>
  );
}

const freeCta = () => screen.getByTestId('pricing-free-cta');
const premiumCta = () => screen.getByTestId('pricing-premium-cta');

describe('PricingSection', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.useWebPrices.mockReturnValue({ data: undefined });
    mocks.useEntitlements.mockReturnValue({ data: undefined, isError: false });
    mocks.offerings.mockReturnValue({
      packages: [ANNUAL, MONTHLY],
      isPending: false,
      isError: false,
    });
    mocks.purchase.mockReturnValue(purchaseState());
  });

  describe('signed out', () => {
    it('opens sign-up from both plans, with the first-week price on Premium', async () => {
      const user = userEvent.setup();
      renderPricing();

      // The global next-intl stub echoes keys, filling in parameters.
      expect(premiumCta()).toHaveTextContent('plans.premium.cta');
      expect(screen.getByTestId('pricing-premium-price')).toHaveTextContent(
        'plans.premium.priceYearly'
      );
      expect(screen.getByTestId('pricing-premium-fineprint')).toHaveTextContent(
        'plans.premium.fineprintYearly'
      );

      await user.click(premiumCta());
      await user.click(freeCta());
      expect(mocks.openDialog).toHaveBeenCalledTimes(2);
      expect(mocks.openDialog).toHaveBeenCalledWith('sign-up');
      expect(mocks.useEntitlements).toHaveBeenLastCalledWith(null);
      expect(screen.queryByTestId('pricing-back-link')).toBeNull();
    });

    it('hangs the saving off the button on Yearly only', async () => {
      mocks.useWebPrices.mockReturnValue({ data: LIVE_USD });
      const user = userEvent.setup();
      renderPricing();

      // Live prices compute the saving; the stub echoes the chip's key.
      expect(screen.getByText('discount')).toBeInTheDocument();

      await user.click(screen.getByTestId('pricing-period-monthly'));
      expect(screen.getByTestId('pricing-period-monthly')).toHaveAttribute(
        'aria-pressed',
        'true'
      );
      expect(screen.queryByText('discount')).toBeNull();
      expect(screen.getByTestId('pricing-premium-price')).toHaveTextContent(
        '$7.99'
      );
      expect(screen.getByTestId('pricing-premium-fineprint')).toHaveTextContent(
        'plans.premium.fineprintMonthly'
      );
    });

    it('prints live Paddle prices when they have loaded', () => {
      mocks.useWebPrices.mockReturnValue({ data: LIVE_USD });
      renderPricing();
      expect(screen.getByTestId('pricing-premium-price')).toHaveTextContent(
        '$2.50'
      );
    });
  });

  describe('signed in, Free', () => {
    beforeEach(() => {
      mocks.useEntitlements.mockReturnValue({
        data: entitlements(),
        isError: false,
      });
    });

    it("prices the cards from the offering, never booting Paddle's preview", () => {
      // RevenueCat runs its own Paddle.js for this visitor's checkout; a second
      // one for the preview would share its global.
      mocks.useWebPrices.mockReturnValue({ data: LIVE_USD });
      renderPricing({ userId: 'user-1', from: null });
      expect(mocks.useWebPrices).toHaveBeenLastCalledWith(false);
      // 449.000 ₫ a year, per month — the offering's đồng, in the page locale.
      expect(screen.getByTestId('pricing-premium-price')).toHaveTextContent(
        '₫37,417'
      );
    });

    it('marks Free as the current plan and checks out the selected period', async () => {
      const user = userEvent.setup();
      renderPricing({ userId: 'user-1', from: '/en/settings' });

      await waitFor(() => expect(freeCta()).toHaveTextContent('currentPlan'));
      expect(freeCta()).toBeDisabled();
      expect(mocks.useEntitlements).toHaveBeenLastCalledWith('user-1');

      await user.click(premiumCta());
      expect(mocks.select).toHaveBeenCalledWith(ANNUAL);

      await user.click(screen.getByTestId('pricing-period-monthly'));
      await user.click(premiumCta());
      expect(mocks.select).toHaveBeenLastCalledWith(MONTHLY);
      expect(mocks.openDialog).not.toHaveBeenCalled();

      expect(screen.getByTestId('pricing-back-link')).toHaveAttribute(
        'href',
        '/en/settings'
      );
    });

    it('holds the period shown on the card while checkout is pending', async () => {
      const user = userEvent.setup();
      mocks.purchase.mockReturnValue(
        purchaseState({ purchasing: true, pendingId: ANNUAL.identifier })
      );
      renderPricing({ userId: 'user-1', from: null });
      const yearly = screen.getByTestId('pricing-period-yearly');
      const monthly = screen.getByTestId('pricing-period-monthly');
      await waitFor(() => expect(yearly).toBeDisabled());
      expect(monthly).toBeDisabled();
      await user.click(monthly);
      expect(yearly).toHaveAttribute('aria-pressed', 'true');
      expect(mocks.select).not.toHaveBeenCalled();
    });

    it('disables the gold button and says why while purchases are off', async () => {
      mocks.useEntitlements.mockReturnValue({
        data: entitlements({ purchasesEnabled: false }),
        isError: false,
      });
      renderPricing({ userId: 'user-1', from: null });

      await waitFor(() => expect(premiumCta()).toBeDisabled());
      expect(screen.getByText('premium.purchasesUnavailable')).toBeVisible();
      // No offering is read while the store is closed.
      expect(mocks.offerings).toHaveBeenLastCalledWith(
        expect.objectContaining({ enabled: false })
      );
    });

    it('swaps the cards for the activation status once a purchase lands', async () => {
      mocks.purchase.mockReturnValue(purchaseState({ succeeded: true }));
      const user = userEvent.setup();
      renderPricing({ userId: 'user-1', from: '/en/nutrition' });

      await waitFor(() =>
        expect(screen.queryByTestId('pricing-premium-cta')).toBeNull()
      );
      await user.click(screen.getByRole('button', { name: 'successCta' }));
      expect(mocks.push).toHaveBeenCalledWith('/en/nutrition');
      // Just charged: the new-account offer note means nothing now.
      expect(screen.queryByText('offerNote')).toBeNull();
    });
  });

  it('shows a subscriber Premium as the current plan', async () => {
    mocks.useEntitlements.mockReturnValue({
      data: entitlements({ tier: 'premium' }),
      isError: false,
    });
    renderPricing({ userId: 'user-1', from: null });

    await waitFor(() => expect(premiumCta()).toHaveTextContent('currentPlan'));
    expect(premiumCta()).toBeDisabled();
    expect(screen.queryByText('discount')).toBeNull();
    expect(freeCta()).toBeDisabled();
  });
});

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((r) => {
    resolve = r;
  });
  return { promise, resolve };
}

describe('PricingSection while the plan or prices are missing', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.useWebPrices.mockReturnValue({ data: LIVE_USD });
    mocks.refetchEntitlements.mockResolvedValue(undefined);
    mocks.refetchOfferings.mockResolvedValue(undefined);
    mocks.offerings.mockReturnValue({
      packages: [],
      isPending: true,
      isError: false,
      refetch: mocks.refetchOfferings,
    });
    mocks.purchase.mockReturnValue(purchaseState());
  });

  function entitlementsState(state: Record<string, unknown>) {
    mocks.useEntitlements.mockReturnValue({
      data: undefined,
      isError: false,
      refetch: mocks.refetchEntitlements,
      ...state,
    });
  }

  it('keeps the period switch live and the buy button idle while the plan is checked', async () => {
    entitlementsState({});
    const user = userEvent.setup();
    const { rerender } = renderPricing({ userId: 'user-1', from: null });

    await waitFor(() =>
      expect(screen.getByText('checkingPlan')).toBeInTheDocument()
    );
    expect(screen.getByTestId('pricing-premium-price')).toHaveTextContent('—');
    expect(screen.queryByTestId('pricing-premium-fineprint')).toBeNull();
    expect(screen.queryByText('discount')).toBeNull();
    expect(premiumCta()).toBeDisabled();
    expect(premiumCta()).toHaveAttribute('aria-busy', 'false');
    expect(premiumCta()).toHaveTextContent('plans.premium.ctaNoIntro');
    expect(freeCta()).toHaveTextContent('plans.free.name');

    const monthly = screen.getByTestId('pricing-period-monthly');
    expect(monthly).toBeEnabled();
    await user.click(monthly);
    expect(monthly).toHaveAttribute('aria-pressed', 'true');

    entitlementsState({ data: entitlements() });
    mocks.offerings.mockReturnValue({
      packages: [ANNUAL, MONTHLY],
      isPending: false,
      isError: false,
      refetch: mocks.refetchOfferings,
    });
    rerender(
      <PricingCheckoutProvider>
        <PricingBackLink />
        <PricingSection />
        <ApplyPricingRequest userId="user-1" from={null} />
      </PricingCheckoutProvider>
    );
    await waitFor(() => expect(premiumCta()).toBeEnabled());
    expect(screen.getByTestId('pricing-period-monthly')).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    await user.click(premiumCta());
    expect(mocks.select).toHaveBeenCalledWith(MONTHLY);
  });

  it('offers one retry of the price read above the disabled buy button', async () => {
    entitlementsState({ data: entitlements() });
    mocks.offerings.mockReturnValue({
      packages: [],
      isPending: false,
      isError: true,
      refetch: mocks.refetchOfferings,
    });
    const read = deferred();
    mocks.refetchOfferings.mockReturnValue(read.promise);
    const user = userEvent.setup();
    renderPricing({ userId: 'user-1', from: null });

    await waitFor(() =>
      expect(screen.getByText('pricesFailed')).toBeInTheDocument()
    );
    expect(screen.getByTestId('pricing-premium-price')).toHaveTextContent('—');
    expect(premiumCta()).toBeDisabled();
    expect(premiumCta()).toHaveAttribute('aria-busy', 'false');
    expect(screen.getByTestId('pricing-period-yearly')).toBeEnabled();

    const retry = screen.getByRole('button', { name: 'retry' });
    await user.click(retry);
    await user.click(retry);
    expect(mocks.refetchOfferings).toHaveBeenCalledTimes(1);
    expect(mocks.refetchEntitlements).not.toHaveBeenCalled();
    expect(retry).toBeDisabled();
    expect(retry).toHaveAttribute('aria-busy', 'true');
    expect(premiumCta()).toHaveAttribute('aria-busy', 'false');
    expect(mocks.select).not.toHaveBeenCalled();

    read.resolve();
    await waitFor(() => expect(retry).toBeEnabled());
  });

  it('keeps the failed view while a retry reloads from nothing', async () => {
    entitlementsState({ data: entitlements() });
    mocks.offerings.mockReturnValue({
      packages: [],
      isPending: false,
      isError: true,
      refetch: mocks.refetchOfferings,
    });
    const read = deferred();
    mocks.refetchOfferings.mockImplementation(() => {
      mocks.offerings.mockReturnValue({
        packages: [],
        isPending: true,
        isError: false,
        refetch: mocks.refetchOfferings,
      });
      return read.promise;
    });
    const user = userEvent.setup();
    renderPricing({ userId: 'user-1', from: null });

    await user.click(await screen.findByRole('button', { name: 'retry' }));
    expect(screen.getByText('pricesFailed')).toBeInTheDocument();
    expect(screen.queryByText('checkingPlan')).toBeNull();
    read.resolve();
  });

  it('retries the plan read when the plan lookup failed', async () => {
    entitlementsState({ isError: true });
    const user = userEvent.setup();
    renderPricing({ userId: 'user-1', from: null });

    await user.click(await screen.findByRole('button', { name: 'retry' }));
    expect(mocks.refetchEntitlements).toHaveBeenCalledWith({
      cancelRefetch: false,
    });
    expect(mocks.refetchOfferings).not.toHaveBeenCalled();
  });

  it('keeps the closed store state when purchases are off', async () => {
    entitlementsState({ data: entitlements({ purchasesEnabled: false }) });
    renderPricing({ userId: 'user-1', from: null });
    await waitFor(() =>
      expect(screen.getByText('premium.purchasesUnavailable')).toBeVisible()
    );
    expect(screen.queryByText('pricesFailed')).toBeNull();
    expect(screen.queryByRole('button', { name: 'retry' })).toBeNull();
  });

  it('tells the purchase hook when the account is paid Premium', async () => {
    entitlementsState({ data: entitlements({ tier: 'premium' }) });
    renderPricing({ userId: 'user-1', from: null });
    await waitFor(() =>
      expect(mocks.purchase).toHaveBeenLastCalledWith('user-1', { paid: true })
    );
  });
});

describe('PricingSection checkout status', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.useWebPrices.mockReturnValue({ data: undefined });
    mocks.useEntitlements.mockReturnValue({
      data: entitlements(),
      isError: false,
    });
    mocks.offerings.mockReturnValue({
      packages: [ANNUAL, MONTHLY],
      isPending: false,
      isError: false,
    });
  });

  it.each([
    ['unconfirmed', 'unconfirmed', 'unconfirmedTitle', 'unconfirmedCta', 'map'],
    [
      'payment_pending',
      'payment_pending',
      'paymentPendingTitle',
      'pendingCta',
      'hammock',
    ],
    ['confirmed', 'activating', 'activatingTitle', 'pendingCta', 'broom'],
  ])(
    'shows %s as its own status and only checks the plan',
    async (outcome, kind, title, cta, art) => {
      mocks.purchase.mockReturnValue(purchaseState({ outcome }));
      const user = userEvent.setup();
      renderPricing({ userId: 'user-1', from: '/en/settings' });

      const status = await screen.findByTestId(`paywall-status-${kind}`);
      expect(screen.queryByTestId('pricing-premium-cta')).toBeNull();
      expect(screen.getByRole('heading', { name: title })).toBeInTheDocument();
      expect(
        status
          .querySelector('[data-illustration]')
          ?.getAttribute('data-illustration')
      ).toContain(art);
      expect(status.querySelector('.lucide-check')).toBeNull();
      expect(screen.queryByText('offerNote')).toBeNull();

      await user.click(screen.getByRole('button', { name: cta }));
      expect(mocks.check).toHaveBeenCalledTimes(1);
      expect(mocks.select).not.toHaveBeenCalled();
      expect(mocks.push).not.toHaveBeenCalled();
    }
  );

  it('keeps the art and message while a check runs, busy on the button only', async () => {
    mocks.purchase.mockReturnValue(
      purchaseState({ outcome: 'confirmed', checking: true })
    );
    renderPricing({ userId: 'user-1', from: null });

    const status = await screen.findByTestId('paywall-status-activating');
    expect(status.querySelector('[data-illustration]')).not.toBeNull();
    expect(screen.getByText('activatingBody')).toBeInTheDocument();
    const action = screen.getByRole('button', { name: 'pendingCta' });
    expect(action).toBeDisabled();
    expect(action).toHaveAttribute('aria-busy', 'true');
  });

  it('draws three different seals for the three statuses', async () => {
    const slugs = new Set<string | null | undefined>();
    for (const outcome of ['unconfirmed', 'payment_pending', 'confirmed']) {
      mocks.purchase.mockReturnValue(purchaseState({ outcome }));
      const { unmount } = renderPricing({ userId: 'user-1', from: null });
      const art = await waitFor(() => {
        const node = document.querySelector('[data-illustration]');
        expect(node).not.toBeNull();
        return node;
      });
      slugs.add(art?.getAttribute('data-illustration'));
      unmount();
    }
    expect(slugs.size).toBe(3);
  });

  it('keeps the success check for active Premium', async () => {
    mocks.purchase.mockReturnValue(purchaseState({ succeeded: true }));
    renderPricing({ userId: 'user-1', from: null });
    const status = await screen.findByTestId('paywall-status-active');
    expect(status.querySelector('.lucide-check')).not.toBeNull();
    expect(status.querySelector('[data-illustration]')).toBeNull();
  });
});

describe('PricingSection title', () => {
  beforeEach(() => {
    mocks.useWebPrices.mockReturnValue({ data: undefined });
    mocks.useEntitlements.mockReturnValue({ data: undefined, isError: false });
    mocks.offerings.mockReturnValue({
      packages: [ANNUAL, MONTHLY],
      isPending: false,
      isError: false,
    });
    mocks.purchase.mockReturnValue(purchaseState());
  });

  it('is a section heading on the landing band', () => {
    renderPricing();
    expect(screen.getByRole('heading', { level: 2, name: 'title' })).toBe(
      document.getElementById('landing-pricing')
    );
    expect(screen.queryByRole('heading', { level: 1 })).toBeNull();
  });

  it('is the page heading on /pricing', () => {
    render(
      <PricingCheckoutProvider>
        <PricingSection titleAs="h1" />
      </PricingCheckoutProvider>
    );
    expect(screen.getByRole('heading', { level: 1, name: 'title' })).toBe(
      document.getElementById('landing-pricing')
    );
  });
});
