// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import {
  clearActivationPending,
  forgetCheckoutOutcome,
  hasActivationPending,
  markActivationPending,
  pendingCheckoutOutcome,
  recordActivationRecoveryAttempt,
  recordCheckoutOutcome,
} from '../activation-pending';

const DAY_MS = 24 * 60 * 60 * 1000;

describe('activation pending marker', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('survives a reload so recovery can run on a later visit', () => {
    markActivationPending('user-a');
    expect(hasActivationPending('user-a')).toBe(true);
  });

  it('is scoped per user', () => {
    markActivationPending('user-a');
    expect(hasActivationPending('user-b')).toBe(false);
  });

  it('clears once the grant lands', () => {
    markActivationPending('user-a');
    clearActivationPending('user-a');
    expect(hasActivationPending('user-a')).toBe(false);
  });

  it('expires rather than spending reconcile budget forever', () => {
    const markedAt = 1_000_000;
    markActivationPending('user-a', markedAt);
    expect(hasActivationPending('user-a', markedAt + DAY_MS - 1)).toBe(true);
    expect(hasActivationPending('user-a', markedAt + DAY_MS)).toBe(false);
    // The expiry check also evicts the entry so it cannot be re-read.
    expect(window.localStorage.length).toBe(0);
  });

  it('treats corrupt values as absent instead of throwing', () => {
    window.localStorage.setItem(
      'kallo.billing.activationPending.user-a',
      'not-a-number'
    );
    expect(hasActivationPending('user-a')).toBe(false);
  });

  it('survives a recovery attempt that did not find the purchase', () => {
    // The provider can still be ingesting the transaction. One miss must not
    // retire the only signal that the user paid.
    markActivationPending('user-a');
    recordActivationRecoveryAttempt('user-a');
    expect(hasActivationPending('user-a')).toBe(true);
  });

  it('retires after a bounded number of failed recoveries', () => {
    markActivationPending('user-a');
    recordActivationRecoveryAttempt('user-a');
    recordActivationRecoveryAttempt('user-a');
    // Third attempt exhausts the budget, so it cannot keep spending reconciles
    // against the 20/hr and 100/day per-user ceilings.
    recordActivationRecoveryAttempt('user-a');
    expect(hasActivationPending('user-a')).toBe(false);
    expect(window.localStorage.length).toBe(0);
  });

  it('counting an attempt on a cleared marker does not resurrect it', () => {
    recordActivationRecoveryAttempt('user-a');
    expect(hasActivationPending('user-a')).toBe(false);
  });

  it('reads the legacy bare-timestamp format written by an older deploy', () => {
    // An activation in flight across a deploy must not be silently dropped.
    window.localStorage.setItem(
      'kallo.billing.activationPending.user-a',
      String(Date.now())
    );
    expect(hasActivationPending('user-a')).toBe(true);
  });

  describe('checkout outcome', () => {
    it('is absent for a marker written before checkout', () => {
      markActivationPending('user-a');
      expect(pendingCheckoutOutcome('user-a')).toBeNull();
    });

    it('is scoped per user', () => {
      markActivationPending('user-a');
      recordCheckoutOutcome('user-a', 'payment_pending');
      expect(pendingCheckoutOutcome('user-a')).toBe('payment_pending');
      expect(pendingCheckoutOutcome('user-b')).toBeNull();
    });

    it('keeps the checkout start time and recovery count', () => {
      markActivationPending('user-a', 1_000);
      recordActivationRecoveryAttempt('user-a');
      recordCheckoutOutcome('user-a', 'confirmed', 2_000);
      expect(
        JSON.parse(
          window.localStorage.getItem(
            'kallo.billing.activationPending.user-a'
          ) ?? '{}'
        )
      ).toEqual({ at: 1_000, attempts: 1, outcome: 'confirmed' });
    });

    it('stays on screen after the automatic recovery budget is spent', () => {
      markActivationPending('user-a');
      recordCheckoutOutcome('user-a', 'confirmed');
      recordActivationRecoveryAttempt('user-a');
      recordActivationRecoveryAttempt('user-a');
      recordActivationRecoveryAttempt('user-a');
      expect(hasActivationPending('user-a')).toBe(false);
      expect(pendingCheckoutOutcome('user-a')).toBe('confirmed');
    });

    it('retains the outcome for seven days without extending automatic checks', () => {
      markActivationPending('user-a', 1_000);
      recordCheckoutOutcome('user-a', 'unconfirmed', 1_000);
      expect(hasActivationPending('user-a', 1_000 + DAY_MS)).toBe(false);
      expect(pendingCheckoutOutcome('user-a', 1_000 + DAY_MS)).toBe(
        'unconfirmed'
      );
      expect(pendingCheckoutOutcome('user-a', 1_000 + 7 * DAY_MS)).toBeNull();
      expect(window.localStorage.length).toBe(0);
    });

    it('forgets the outcome but keeps bounded recovery', () => {
      markActivationPending('user-a');
      recordCheckoutOutcome('user-a', 'unconfirmed');
      forgetCheckoutOutcome('user-a');
      expect(pendingCheckoutOutcome('user-a')).toBeNull();
      expect(hasActivationPending('user-a')).toBe(true);
    });

    it('drops the record when forgetting after the budget is spent', () => {
      markActivationPending('user-a');
      recordCheckoutOutcome('user-a', 'unconfirmed');
      recordActivationRecoveryAttempt('user-a');
      recordActivationRecoveryAttempt('user-a');
      recordActivationRecoveryAttempt('user-a');
      forgetCheckoutOutcome('user-a');
      expect(window.localStorage.length).toBe(0);
    });

    it('ignores an unknown outcome in a stored record', () => {
      window.localStorage.setItem(
        'kallo.billing.activationPending.user-a',
        JSON.stringify({ at: Date.now(), attempts: 0, outcome: 'paid' })
      );
      expect(pendingCheckoutOutcome('user-a')).toBeNull();
      expect(hasActivationPending('user-a')).toBe(true);
    });

    it('reads no outcome from a legacy bare timestamp', () => {
      window.localStorage.setItem(
        'kallo.billing.activationPending.user-a',
        String(Date.now())
      );
      expect(pendingCheckoutOutcome('user-a')).toBeNull();
    });

    it('a fresh checkout clears an earlier outcome', () => {
      markActivationPending('user-a');
      recordCheckoutOutcome('user-a', 'unconfirmed');
      markActivationPending('user-a');
      expect(pendingCheckoutOutcome('user-a')).toBeNull();
    });
  });
});
