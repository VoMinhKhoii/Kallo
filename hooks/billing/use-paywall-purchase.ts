'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useLocale, useTranslations } from 'next-intl';
import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import {
  type CheckoutOutcome,
  clearActivationPending,
  forgetCheckoutOutcome,
  markActivationPending,
  pendingCheckoutOutcome,
  recordActivationRecoveryAttempt,
  recordCheckoutOutcome,
} from '@/lib/domain/billing/activation/activation-pending';
import {
  checkPlan,
  pollUntilPremium,
} from '@/lib/domain/billing/activation/paywall-activation';
import { BillingIdentityMismatchError } from '@/lib/domain/billing/identity';
import {
  type Package,
  purchasePackage,
} from '@/lib/domain/billing/web-purchases';
import { track } from '@/lib/infra/telemetry/analytics/track';

export function usePaywallPurchase(userId: string, { paid = false } = {}) {
  const t = useTranslations('billing.paywall');
  const locale = useLocale();
  const queryClient = useQueryClient();

  const [pendingId, setPendingId] = useState<string | null>(null);
  const [succeeded, setSucceeded] = useState(false);
  const [outcome, setOutcome] = useState<CheckoutOutcome | null>(null);
  const [checking, setChecking] = useState(false);
  const activationAttempt = useRef(0);
  const buying = useRef(false);
  const checkingNow = useRef(false);

  const owner = useRef(userId);
  useEffect(() => {
    if (owner.current !== userId) {
      owner.current = userId;
      activationAttempt.current += 1;
      buying.current = false;
      checkingNow.current = false;
      setPendingId(null);
      setSucceeded(false);
      setChecking(false);
    }
    setOutcome(userId ? pendingCheckoutOutcome(userId) : null);
  }, [userId]);

  useEffect(() => {
    if (!paid || outcome === null) return;
    activationAttempt.current += 1;
    checkingNow.current = false;
    clearActivationPending(userId);
    setOutcome(null);
    setChecking(false);
    setSucceeded(true);
  }, [paid, outcome, userId]);

  const settle = useCallback(
    (next: CheckoutOutcome) => {
      recordCheckoutOutcome(userId, next);
      setOutcome(next);
    },
    [userId]
  );

  const select = useCallback(
    async (rcPackage: Package) => {
      if (buying.current || !userId) return;
      const unresolved = pendingCheckoutOutcome(userId);
      if (unresolved) {
        setOutcome(unresolved);
        return;
      }
      buying.current = true;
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
        if (result.status === 'unconfirmed') {
          settle('unconfirmed');
          return;
        }
        track('purchase_completed', {
          package_id: rcPackage.identifier,
          status:
            result.status === 'payment_pending' ? 'payment_pending' : 'paid',
        });
        if (result.status === 'payment_pending') {
          settle('payment_pending');
          return;
        }

        settle('confirmed');
        const attempt = ++activationAttempt.current;
        const flipped = await pollUntilPremium(
          queryClient,
          userId,
          () => activationAttempt.current === attempt
        );
        if (activationAttempt.current !== attempt) return;
        if (flipped) {
          clearActivationPending(userId);
          setOutcome(null);
          setSucceeded(true);
          toast.success(t('successToast'));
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
          buying.current = false;
          setPendingId(null);
        }
      }
    },
    [userId, locale, queryClient, t, settle]
  );

  const check = useCallback(async () => {
    if (buying.current || checkingNow.current || outcome === null) return;
    checkingNow.current = true;
    setChecking(true);
    const checked = outcome;
    const attempt = ++activationAttempt.current;
    try {
      const result = await checkPlan(
        queryClient,
        userId,
        () => activationAttempt.current === attempt
      );
      if (activationAttempt.current !== attempt) return;
      if (result === 'premium') {
        clearActivationPending(userId);
        setOutcome(null);
        setSucceeded(true);
      } else if (result === 'free' && checked === 'unconfirmed') {
        forgetCheckoutOutcome(userId);
        recordActivationRecoveryAttempt(userId);
        setOutcome(null);
      }
    } finally {
      if (activationAttempt.current === attempt) {
        checkingNow.current = false;
        setChecking(false);
      }
    }
  }, [outcome, queryClient, userId]);

  const clearReceipt = useCallback(() => setSucceeded(false), []);

  return {
    pendingId,
    purchasing: pendingId !== null,
    succeeded,
    outcome,
    checking: checking || (outcome === 'confirmed' && pendingId !== null),
    select,
    check,
    clearReceipt,
  };
}
