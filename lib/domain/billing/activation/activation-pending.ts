// A purchase may have completed at the provider while the server has not
// projected a grant. Recorded per user so the entitlement lifecycle sync can
// force provider recovery on a later visit.
//
// This exists because the server cannot infer the state. `reconciliationRequired`
// is derived from existing grant rows (see `lib/billing/entitlement/service.ts`),
// so a user whose FIRST purchase never projected has no rows, no winning grant, and
// therefore no signal at all — the one failure the automatic recovery path
// cannot see. Normally the signed webhook writes that grant within seconds; if
// it is lost or dead-lettered, this marker is what stops a paying customer
// sitting on the free tier.
//
// Two properties matter, and both were wrong in the first cut:
//
//  - It is written BEFORE checkout opens, not after the SDK promise resolves.
//    The likeliest interruption is the user paying and then closing the tab,
//    which never resolves that promise. A marker written afterwards would be
//    missing in exactly the case it exists for. The cost of marking early is
//    one wasted reconcile if the user abandons checkout without cancelling.
//
//  - One recovery attempt is not enough to clear it. The provider can still be
//    lagging when recovery runs, so clearing on attempt throws away the signal
//    while the user is still unpaid-for. It is instead retried a bounded number
//    of times, because "retry until premium" against a 15-minute lifecycle
//    cadence would approach the reconcile endpoint's 100/day per-user ceiling.
//
// Deliberately client-side and best-effort: it only ever causes an extra
// authenticated reconcile, never grants access. Access stays server-owned.

const KEY_PREFIX = 'kallo.billing.activationPending.';
// Long enough to survive a provider outage or a dead-lettered webhook replayed
// the next day; short enough that an abandoned marker cannot linger.
const MAX_AGE_MS = 24 * 60 * 60 * 1000;
const OUTCOME_MAX_AGE_MS = 7 * MAX_AGE_MS;
// Bounded so a permanently unprojectable purchase cannot spend reconcile budget
// indefinitely. Three attempts across a >=15-minute cadence comfortably outlives
// a lagging provider while staying far below 20/hr and 100/day.
const MAX_RECOVERY_ATTEMPTS = 3;

export type CheckoutOutcome = 'unconfirmed' | 'payment_pending' | 'confirmed';

const CHECKOUT_OUTCOMES: readonly CheckoutOutcome[] = [
  'unconfirmed',
  'payment_pending',
  'confirmed',
];

interface PendingRecord {
  at: number;
  attempts: number;
  outcome?: CheckoutOutcome;
}

function parseOutcome(value: unknown): CheckoutOutcome | undefined {
  return CHECKOUT_OUTCOMES.find((outcome) => outcome === value);
}

function storage(): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    // Safari private mode and similar throw on access rather than returning null.
    return null;
  }
}

function read(userId: string): PendingRecord | null {
  try {
    const raw = storage()?.getItem(KEY_PREFIX + userId);
    if (!raw) return null;
    // Tolerate the earlier bare-timestamp format so an in-flight activation
    // from a previous deploy is not silently dropped on upgrade.
    const parsed: unknown = raw.startsWith('{') ? JSON.parse(raw) : Number(raw);
    if (typeof parsed === 'number') {
      return Number.isFinite(parsed) ? { at: parsed, attempts: 0 } : null;
    }
    if (parsed && typeof parsed === 'object') {
      const { at, attempts, outcome } = parsed as Partial<PendingRecord>;
      if (typeof at === 'number' && Number.isFinite(at)) {
        return {
          at,
          attempts: typeof attempts === 'number' ? attempts : 0,
          outcome: parseOutcome(outcome),
        };
      }
    }
    return null;
  } catch {
    return null;
  }
}

function write(userId: string, record: PendingRecord): void {
  try {
    storage()?.setItem(KEY_PREFIX + userId, JSON.stringify(record));
  } catch {
    // Quota or disabled storage — recovery degrades to the webhook.
  }
}

/**
 * Record that a checkout is being opened. Call this BEFORE handing control to
 * the provider, not after it returns.
 */
export function markActivationPending(userId: string, now = Date.now()): void {
  write(userId, { at: now, attempts: 0 });
}

export function clearActivationPending(userId: string): void {
  try {
    storage()?.removeItem(KEY_PREFIX + userId);
  } catch {
    // Ignored; a stale marker expires on its own.
  }
}

/** True while a recent purchase is still unaccounted for by the server. */
export function hasActivationPending(
  userId: string,
  now = Date.now()
): boolean {
  const record = liveRecord(userId, now);
  if (!record) return false;
  if (
    now - record.at >= MAX_AGE_MS ||
    record.attempts >= MAX_RECOVERY_ATTEMPTS
  ) {
    if (!record.outcome) clearActivationPending(userId);
    return false;
  }
  return true;
}

function liveRecord(userId: string, now: number): PendingRecord | null {
  const record = read(userId);
  if (!record) return null;
  const maxAge = record.outcome ? OUTCOME_MAX_AGE_MS : MAX_AGE_MS;
  if (now - record.at >= maxAge) {
    clearActivationPending(userId);
    return null;
  }
  return record;
}

export function pendingCheckoutOutcome(
  userId: string,
  now = Date.now()
): CheckoutOutcome | null {
  return liveRecord(userId, now)?.outcome ?? null;
}

export function recordCheckoutOutcome(
  userId: string,
  outcome: CheckoutOutcome,
  now = Date.now()
): void {
  const record = liveRecord(userId, now);
  write(userId, {
    at: record?.at ?? now,
    attempts: record?.attempts ?? 0,
    outcome,
  });
}

export function forgetCheckoutOutcome(userId: string): void {
  const record = read(userId);
  if (!record?.outcome) return;
  if (record.attempts >= MAX_RECOVERY_ATTEMPTS) {
    clearActivationPending(userId);
    return;
  }
  write(userId, { at: record.at, attempts: record.attempts });
}

/**
 * Count one provider recovery that did NOT yield premium. Retires the marker
 * once the attempt budget is spent, so an unprojectable purchase cannot keep
 * spending reconcile budget for a day.
 */
export function recordActivationRecoveryAttempt(userId: string): void {
  const record = read(userId);
  if (!record) return;
  const attempts = record.attempts + 1;
  if (attempts >= MAX_RECOVERY_ATTEMPTS && !record.outcome) {
    clearActivationPending(userId);
    return;
  }
  write(userId, { ...record, attempts });
}
