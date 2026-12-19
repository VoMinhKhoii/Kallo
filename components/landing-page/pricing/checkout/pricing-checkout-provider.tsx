'use client';

import { useRouter } from 'next/navigation';
import { useLocale } from 'next-intl';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { PaywallStatusKind } from '@/components/billing/activation/paywall-status';
import { useEntitlements } from '@/hooks/billing/use-entitlements';
import { usePaywallOfferings } from '@/hooks/billing/use-paywall-offerings';
import { usePaywallPurchase } from '@/hooks/billing/use-paywall-purchase';
import { useResetOnReveal } from '@/hooks/ui/use-reset-on-reveal';
import type { CheckoutOutcome } from '@/lib/domain/billing/activation/activation-pending';
import { hasPaidPremium } from '@/lib/domain/billing/entitlements-client';
import {
  freeCtaState,
  packageForPeriod,
  premiumCtaState,
} from '@/lib/domain/billing/pricing/checkout-state';
import { pricesFromPackages } from '@/lib/domain/billing/pricing/offering-prices';
import type { BillingPeriod } from '@/lib/domain/billing/pricing/web-prices';
import { track } from '@/lib/infra/telemetry/analytics/track';
import {
  type LivePrices,
  type PricingCheckout,
  PricingCheckoutContext,
} from './checkout-context';
import { PricingRequestContext, type PricingVisitor } from './request-context';

/**
 * /pricing as the purchase page.
 *
 * The page shell is prerendered, so it paints signed out; `PricingRequest`
 * streams the session and `?from=` in behind `<Suspense>` and applies them
 * here. The hooks run unconditionally so the tree under the provider never
 * changes shape (and never remounts the cards) when the visitor becomes
 * known — with no user every query is disabled.
 *
 * Purchase and activation are the old paywall dialog's own hooks, unchanged:
 * the offering is read only while `purchasesEnabled` is on and the visitor is
 * not already Premium, and `usePaywallPurchase` owns the checkout and the
 * webhook-race poll.
 */
export function PricingCheckoutProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  // The shell paints before the session is read; until it is (null), nobody
  // may boot Paddle.js for a price preview (see `LivePrices`).
  const [visitor, setVisitor] = useState<PricingVisitor | null>(null);
  const userId = visitor?.userId ?? null;
  const router = useRouter();
  const locale = useLocale();

  const entitlements = useEntitlements(userId);
  const data = entitlements.data;
  const purchase = usePaywallPurchase(userId ?? '', {
    paid: hasPaidPremium(data),
  });
  // The page stays alive under <Activity>: a finished checkout's receipt is
  // cleared when the page is shown again, while unresolved state (payment
  // pending) survives. Account changes are handled inside the hook, which
  // drops any update that belongs to a previous user.
  useResetOnReveal(purchase.clearReceipt);
  const offerings = usePaywallOfferings({
    userId: userId ?? '',
    enabled:
      userId !== null &&
      data?.purchasesEnabled === true &&
      !hasPaidPremium(data),
    reconciliationRequired: data?.reconciliationRequired === true,
  });

  const viewing =
    userId !== null && data !== undefined && !hasPaidPremium(data);
  useEffect(() => {
    if (viewing) track('paywall_viewed', {});
  }, [viewing]);

  const { packages } = offerings;
  const { select } = purchase;
  const buy = useCallback(
    (period: BillingPeriod) => {
      const pkg = packageForPeriod(packages, period);
      if (pkg) void select(pkg);
    },
    [packages, select]
  );

  const premiumCta = useCallback(
    (period: BillingPeriod) =>
      userId === null
        ? 'sign-up'
        : premiumCtaState({
            // Complimentary Premium still buys: only a PAID plan is current.
            tier: data ? (hasPaidPremium(data) ? 'premium' : 'free') : null,
            purchasesEnabled: data?.purchasesEnabled ?? null,
            entitlementsFailed: entitlements.isError,
            offeringsPending: offerings.isPending,
            offeringsFailed: offerings.isError,
            hasPackage: packageForPeriod(packages, period) !== null,
          }),
    [userId, data, entitlements.isError, offerings, packages]
  );

  const [retrying, setRetrying] = useState(false);
  const retryingNow = useRef(false);
  const entitlementsFailed = entitlements.isError;
  const { refetch: refetchEntitlements } = entitlements;
  const { refetch: refetchOfferings } = offerings;
  const retryLookup = useCallback(() => {
    if (retryingNow.current) return;
    retryingNow.current = true;
    setRetrying(true);
    const read = entitlementsFailed
      ? refetchEntitlements({ cancelRefetch: false })
      : refetchOfferings({ cancelRefetch: false });
    void read.finally(() => {
      retryingNow.current = false;
      setRetrying(false);
    });
  }, [entitlementsFailed, refetchEntitlements, refetchOfferings]);

  const from = visitor?.from ?? null;
  const { checking, check } = purchase;
  const statusKind = checkoutStatusKind(purchase.succeeded, purchase.outcome);
  const onStatusAction = useCallback(() => {
    if (statusKind === 'active') {
      router.push(from ?? `/${locale}/dashboard`);
      return;
    }
    void check();
  }, [statusKind, check, router, from, locale]);
  const resolved = visitor !== null;
  const live = useMemo<LivePrices>(() => {
    if (!resolved) return { source: 'none' };
    if (userId === null) return { source: 'paddle' };
    return { source: 'offering', prices: pricesFromPackages(packages) };
  }, [resolved, userId, packages]);
  const value = useMemo<PricingCheckout>(
    () => ({
      freeCta: userId === null ? 'sign-up' : freeCtaState(data?.tier ?? null),
      premiumCta,
      purchasing: purchase.purchasing,
      buy,
      status: statusKind
        ? { kind: statusKind, checking, onAction: onStatusAction }
        : null,
      live,
      lookup: userId === null ? null : { retry: retryLookup, retrying },
    }),
    [
      userId,
      data?.tier,
      premiumCta,
      purchase.purchasing,
      buy,
      statusKind,
      checking,
      onStatusAction,
      live,
      retryLookup,
      retrying,
    ]
  );

  const requestValue = useMemo(
    () => ({ visitor, applyVisitor: setVisitor }),
    [visitor]
  );

  return (
    <PricingRequestContext value={requestValue}>
      <PricingCheckoutContext value={value}>{children}</PricingCheckoutContext>
    </PricingRequestContext>
  );
}

function checkoutStatusKind(
  succeeded: boolean,
  outcome: CheckoutOutcome | null
): PaywallStatusKind | null {
  if (succeeded) return 'active';
  if (outcome === 'confirmed') return 'activating';
  return outcome;
}
