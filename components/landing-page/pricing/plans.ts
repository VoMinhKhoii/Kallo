/**
 * The pricing matrix, as a stack rather than a grid.
 *
 * Each tier lists only what it adds to the one before it — Free names what it
 * has, Premium says "everything in Free, plus…", Lifetime the same again. A
 * three-column comparison would have repeated Free's whole list twice, because
 * Premium and Lifetime include all of it.
 *
 * Ids only. Every visible string is a message key under `landing.pricing`.
 * Free's and Lifetime's prices are message strings; Premium's are the
 * visitor's live prices once they load, with message-file fallbacks until
 * then (`lib/domain/billing/pricing/premium-display.ts`).
 *
 * Premium's card owns the one billing-period switch (Yearly / Monthly). Both
 * periods quote a monthly rate, and the fine print carries what each renewal
 * bills and the paid first week.
 *
 * Note this describes the plan Kallo is launching with, not what the code
 * enforces. The catalog in `lib/domain/billing/entitlement/features.ts` gates
 * seven features — `ai_analysis`, `label_scan`, `micronutrients`, `relog`,
 * `cheat_meal`, `copy_split` and `unlimited_circle` — which is what the Premium
 * list below is drawn from. Voice has no key either: it needs a paid plan, so
 * the free Premium days leave it out (`docs/BILLING.md`). "Visual edit" has no
 * key of its own: the portion picker it names is only reachable from the AI-analysis and
 * relog flows, so gating either one already puts it behind the paywall and a
 * dedicated gate would only be a second lock on the same door.
 */
export type PlanId = 'free' | 'premium' | 'lifetime';

/**
 * The plans the page shows, in order.
 *
 * Lifetime is held back for now — it keeps its copy, its features and its place
 * in the type, so putting it back is adding one string to this array. Removing
 * the rest would throw away a tier that is only paused. The pricing Markdown
 * (`lib/seo/markdown/pricing.ts`) lists the same plans and needs the same edit.
 */
export const PLAN_IDS = ['free', 'premium'] as const;

/** Feature keys per tier, resolved against `landing.pricing.features`. */
export const PLAN_FEATURES: Record<PlanId, readonly string[]> = {
  free: ['barcode', 'manualLogging', 'joinGroups', 'friends', 'macros'],
  premium: [
    'textLogging',
    'voiceLogging',
    'labelScan',
    'visualEdit',
    'micros',
    'relog',
    'cheatMeal',
    'copySplit',
    'unlimitedCircle',
  ],
  lifetime: ['payOnce', 'futureUpdates'],
};
