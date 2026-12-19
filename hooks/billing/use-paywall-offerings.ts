'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { hasActivationPending } from '@/lib/domain/billing/activation/activation-pending';
import {
  entitlementsKeys,
  fetchEntitlements,
  hasPaidPremium,
  reconcileEntitlements,
} from '@/lib/domain/billing/entitlements-client';
import {
  canonicalProductId,
  isAllowedWebProduct,
} from '@/lib/domain/billing/products';
import { getOfferings } from '@/lib/domain/billing/web-purchases';

interface PaywallOfferingsInput {
  userId: string;
  enabled: boolean;
  reconciliationRequired: boolean;
}

export function usePaywallOfferings({
  userId,
  enabled,
  reconciliationRequired,
}: PaywallOfferingsInput) {
  const queryClient = useQueryClient();

  const offeringsQuery = useQuery({
    queryKey: ['billing', 'offerings', userId],
    queryFn: async () => {
      const needsProvider =
        reconciliationRequired || hasActivationPending(userId);
      const current = needsProvider
        ? await reconcileEntitlements(userId)
        : await fetchEntitlements(userId);
      queryClient.setQueryData(entitlementsKeys.user(userId), current);
      if (hasPaidPremium(current)) return null;
      return getOfferings(userId);
    },
    enabled,
    staleTime: 5 * 60 * 1000,
  });

  const packages =
    offeringsQuery.data?.availablePackages.filter((pkg) => {
      const identifier = pkg.webBillingProduct.identifier;
      const allowed = isAllowedWebProduct(identifier);
      if (!allowed && canonicalProductId(identifier) === null) {
        console.error(
          `[billing] Ignoring unexpected web product: ${identifier}`
        );
      }
      return allowed;
    }) ?? [];

  return {
    packages,
    isPending: offeringsQuery.isPending,
    isError: offeringsQuery.isError,
    refetch: offeringsQuery.refetch,
  };
}
