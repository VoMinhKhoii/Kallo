'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useLocale, useTranslations } from 'next-intl';
import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import {
  clearActivationPending,
  markActivationPending,
} from '@/lib/domain/billing/activation/activation-pending';
import { pollUntilPremium } from '@/lib/domain/billing/activation/paywall-activation';
import { BillingIdentityMismatchError } from '@/lib/domain/billing/identity';
import {
  type Package,
  purchasePackage,
} from '@/lib/domain/billing/web-purchases';
import { track } from '@/lib/infra/telemetry/analytics/track';

export function usePaywallPurchase(userId: string) {
  const t = useTranslations('billing.paywall');
  const locale = useLocale();
  const queryClient = useQueryClient();

  const [pendingId, setPendingId] = useState<string | null>(null);
  const [succeeded, setSucceeded] = useState(false);
  const [activationPending, setActivationPending] = useState(false);
  const [checkingActivation, setCheckingActivation] = useState(false);
  const activationAttempt = useRef(0);

  const owner = useRef(userId);
  useEffect(() => {
    if (owner.current === userId) return;
    owner.current = userId;
    activationAttempt.current += 1;
    setPendingId(null);
    setSucceeded(false);
    setActivationPending(false);
    setCheckingActivation(false);
  }, [userId]);

  const purchasing = pendingId !== null;

  const select = useCallback(
    async (rcPackage: Package) => {
      if (purchasing) return;
      setPendingId(rcPackage.identifier);
      markActivationPending(userId);
      track('checkout_started', { package_id: rcPackage.identifier });
      try {
        const result = await purchasePackage(userId, rcPackage, {
          selectedLocale: locale,
        });
        if (owner.current !== userId) return;

        if (result.status === 'cancelled') {
          clearActivationPending(userId);
          return;
        }
        track('purchase_completed', {
          package_id: rcPackage.identifier,
          status:
            result.status === 'payment_pending' ? 'payment_pending' : 'paid',
        });
        if (result.status === 'payment_pending') {
          setActivationPending(true);
          toast.success(t('pendingToast'));
          return;
        }

        const attempt = ++activationAttempt.current;
        setCheckingActivation(true);
        const flipped = await pollUntilPremium(
          queryClient,
          userId,
          () => activationAttempt.current === attempt
        );
        if (activationAttempt.current !== attempt) return;
        if (flipped) {
          clearActivationPending(userId);
          setSucceeded(true);
          toast.success(t('successToast'));
        } else {
          setActivationPending(true);
          toast.success(t('successPendingToast'));
        }
      } catch (error) {
        console.error('Web purchase failed:', error);
        track('purchase_failed', { package_id: rcPackage.identifier });
        toast.error(
          error instanceof BillingIdentityMismatchError
            ? t('sessionChangedToast')
            : t('errorToast')
        );
      } finally {
        if (owner.current === userId) {
          setCheckingActivation(false);
          setPendingId(null);
        }
      }
    },
    [purchasing, userId, locale, queryClient, t]
  );

  const confirmActivation = useCallback(async () => {
    setCheckingActivation(true);
    const attempt = ++activationAttempt.current;
    try {
      const flipped = await pollUntilPremium(
        queryClient,
        userId,
        () => activationAttempt.current === attempt
      );
      if (activationAttempt.current !== attempt) return;
      if (flipped) {
        clearActivationPending(userId);
        setActivationPending(false);
        setSucceeded(true);
      }
    } finally {
      if (activationAttempt.current === attempt) {
        setCheckingActivation(false);
      }
    }
  }, [queryClient, userId]);

  const clearReceipt = useCallback(() => setSucceeded(false), []);

  const reset = useCallback(() => {
    activationAttempt.current += 1;
    setSucceeded(false);
    setActivationPending(false);
    setCheckingActivation(false);
  }, []);

  return {
    pendingId,
    purchasing,
    succeeded,
    activationPending,
    checkingActivation,
    select,
    confirmActivation,
    clearReceipt,
    reset,
  };
}
