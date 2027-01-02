# Billing & Entitlements Runbook

How subscriptions work in Kallo, how to configure the provider dashboards, how
to test in sandbox, and how to roll the paywall out (and roll it back).

## Architecture

RevenueCat (RC) is the **single brain** for purchase state across every
platform:

- **Apple App Store** in-app purchases (iOS)
- **Google Play** billing (Android)
- **Paddle Billing** for web checkout, exposed through RevenueCat's
  `@revenuecat/purchases-js`

Paddle is the web billing engine and **merchant of record**: it owns the
checkout, the prices, tax, receipts, and the customer portal. RevenueCat stays
the subscription brain — the same Web SDK and the same public Web API key are
used whichever billing engine backs them. Paddle was chosen because it onboards
Vietnamese individual sellers and pays out to Vietnam; RevenueCat Billing and
Stripe Billing both require a Stripe account we cannot open.

Clients never grant access to themselves. A purchase/restore flows through RC.
The signed **webhook** is the normal update path; an authenticated, rate-limited
reconciliation endpoint is the recovery path after a purchase, restore, or
missed webhook. Both fetch canonical CustomerInfo from RC and project it into
the same server-owned grant tables.

Both clients refresh the server snapshot once on authenticated launch/account
switch and at most once every fifteen minutes on resume — app resume on Flutter
(`entitlement_lifecycle_sync.dart`), tab visibility on web
(`lib/domain/billing/activation/entitlement-lifecycle.ts`). The server marks a snapshot for
reconciliation when an expired RevenueCat grant still says it will renew or when
an active RevenueCat projection has not been provider-confirmed for 24 hours.
Only then does a client invoke the provider recovery path. This heals delayed
webhooks, missed refunds/revocations, and TestFlight sandbox renewals without
spending RevenueCat/rate-limit budget on healthy launches. Failed lifecycle
checks preserve the last server snapshot and observe the same bounded retry
cadence. Keep the two implementations in step when either changes.

```
Apple / Google / Paddle
        │  purchase, renewal, cancel, refund, expiration
        ▼
   RevenueCat  ──webhook──▶  POST /api/webhooks/revenuecat
       ▲                             │
       └── server lookup ── POST /api/v1/account/entitlements/reconcile
                                     │ writes atomically
                                     ▼
                          entitlement_grants  (source of truth)
                                     │ read by
                                     ▼
  lib/domain/billing/entitlement/service.ts (getEntitlementState / checkFeatureAccess)
                                     │ served by
                                     ▼
                    GET /api/v1/account/entitlements
                             │                  │
                        web /pricing       Flutter paywall
```

### Source of truth: `entitlement_grants`

Each grant row (see `lib/infra/db/schema.ts`) records `entitlement_key` (`premium`),
`status`, `expires_at` (NULL = lifetime), `will_renew`, an environment-scoped
RC customer/product `external_ref`, and `store` (lowercased: `app_store`,
`play_store`, `paddle`, ...). `source`
is always `revenuecat`; **branch UI on `store`, never `source`** (the settings
"manage subscription" deep link keys on `store`).

The webhook does not reconstruct lifecycle state from one event's fields. For
purchases, renewals, cancellations, refunds, expirations, redemptions, and
transfers it fetches the affected customer's current RC CustomerInfo and
atomically replaces that environment's projection. Provider timestamps make
concurrent writes monotonic, so an older response cannot undo a newer refund
or renewal.

RevenueCat's v1 lookup creates an empty customer when an ID is missing. If that
happens while local active grants exist, `billing_provider_syncs` records
`customer_missing_since` and quarantines later 200/empty responses too. Only a
non-empty transaction-backed snapshot clears the latch; investigate any latch
before removing it manually because it usually means the REST key/project or
customer identity is wrong.

Ordinary lifecycle events resolve to exactly one existing local owner; aliases
are fallbacks, not additional recipients. Transfers reconcile every existing
source/destination in one transaction. A separate monotonic
`ownership_event_at` clock and `ownership_revoked` flag reject delayed transfer
events without comparing them to CustomerInfo timestamps. Event priority makes
a paired `TRANSFER` outrank a redemption/lifecycle event at the same
millisecond, with event ID as a deterministic final tie-breaker. All
participants must accept the event before any grant moves. Deleted aliases are
finalized as orphaned rather than poisoning webhook retries.

The webhook is idempotent on
`(source, external_event_id, deployment_environment)`. The deployment
environment is distinct from RC's event environment: deployments can receive
the same delivery while sharing a database without suppressing one another.
Grants and provider watermarks also include the RC transaction environment. A
failed attempt records a `processing_error` but leaves
`processed_at` NULL, so an RC redelivery **re-runs** the event instead of
short-circuiting as a duplicate.

### Welcome premium (no app-level trial)

There is **no app-level trial**. Every account instead holds 14 days of real
Premium, written as an ordinary `entitlement_grants` row (`source = 'promo'`,
`product_id = 'welcome_premium_14d'`, `external_ref = 'welcome:<user_id>'`) by
`supabase/migrations/20261002131554_welcome_premium_grants.sql`:

- **existing accounts** were backfilled with 14 days from the moment that
  migration applied;
- **new signups** get 14 days from signup via the
  `on_auth_user_created_welcome_premium` trigger on `auth.users`, so every sign-in
  path (email, OAuth, Apple, mobile) is covered;
- one welcome grant per account per environment, ever — the
  `(source, external_ref, environment)` unique key makes the backfill and the
  trigger idempotent, so re-running never extends anyone;
- rows are written for **both** billing environments, because prod and non-prod
  share one database and each reads only its own;
- because it is a grant, the account reads as `tier: 'premium'` with an
  `expiresAt` and `willRenew: false` ("Premium · ends <date>"), not a countdown.
  RevenueCat reconciliation replaces only `source = 'revenuecat'` rows, so a
  purchase never deletes it; the furthest-out active grant wins.
- **complimentary is not paid.** When every active Premium grant is a promo
  and there is no active subscription, the entitlements response carries
  `complimentary: true`. Features stay unlocked, but every purchase and
  activation decision keys on *paid* Premium (`hasPaidPremium` on web and
  mobile), so a welcome user can still check out on `/pricing` or the mobile
  paywall, settings shows an Upgrade action, and a purchase counts as landed
  only once the paid grant arrives (`complimentary` flips false).
- **mobile onboarding ends on the welcome face.** A complimentary user finishing
  onboarding lands on the normal paywall with today's buy band unchanged in
  shape: the gold button reads "First {days} days of Premium on us" (no charge,
  into logging), the caption "Free until {date}. No card needed.", and the
  secondary slot "Subscribe now · {price}" buys the selected plan. Opened later
  from settings, the paywall is the ordinary purchase face.
- **lifecycle fields follow the subscription.** The winning grant decides
  access, but a renewing store subscription owns `expiresAt`/`willRenew`, so a
  longer promo never reads "ends <date>" while the store keeps charging. The
  web ending-soon banner uses free-Premium copy when the winner is a promo.

To stop granting new signups, switch the welcome offer off on admin.kallo.fit → Premium
(or give it an auto-off date); its length is set there too.

Store-side introductory offers (App Store intro offer, Paddle
`trial_period.unit_price`; see [Pricing](#pricing)) are configured in each store
and are independent of this — the paywall discloses whatever the store says the
customer is still eligible for.

### Admin console (admin.kallo.fit → Premium)

The founder manages free Premium from four tabs on admin.kallo.fit (the
`kallo-aws-analytics` repo; Kallo has no in-app admin). Paying accounts
(any active non-promo premium grant or store subscription) are excluded from
every selection, so nothing here ever changes a subscriber.

- **Overview** — counts (on free Premium, ending in 3 days, paying, upgraded
  during free Premium), the **welcome offer** form and the soonest endings.
  The offer is the single `premium_settings` row (on/off, 1–365 days, optional
  auto-off date) that the signup trigger reads
  (`20261004145400_welcome_offer_from_settings.sql`), so a change applies to
  the next signup with no deploy and never touches existing grants.
- **Give or end** — Who: picked accounts (searched by name, email or handle),
  a group (plan: on Free / on free Premium / anyone not paying, plus an
  optional signup window) or everyone. Give: 1–365 days or until a date,
  *add on top* (from the end of their free time) or *start from today*. End:
  cancels active promo grants only. Both preview the count first, require a
  reason, and require typing EVERYONE / END when the Who is everyone.
- **Look up an account** — plan, every grant with its source, and +7/+14/+30
  days or end-now buttons.
- **Activity** — every give, end, offer change and undo with reason and admin.
  **Undo** reverses exactly one action: grants it created
  (`external_ref = 'admin:<action id>:<user id>'`) are canceled, grants it ended
  (`entitlement_grants.canceled_by_action = <action id>`) come back, an offer
  change restores the previous settings. An action is undone at most once.

Every write goes through the dashboard's `POST /api/admin/premium`: founder
session and same-origin check first, then the zod schema, then one transaction
that writes the change and its `premium_grant_audit` row. Grants are written for both billing
environments. `premium_settings` and `premium_grant_audit` are server-only
(RLS on, no policies, revoked from `anon`/`authenticated`).

### Enforcement kill-switch

`BILLING_ENFORCEMENT_ENABLED` (default `false`) gates whether the server
actually blocks. Gating is always *computed*; it is only *enforced* when the
flag is on. Standard gates read the flag **first**, before any entitlement or
profile query, so a flag-off deployment costs nothing at the chokepoints and
cannot lock anyone out through a database failure.

Voice input shares the `ai_analysis` gate, so any Premium opens it, free days
included. `GET` and `POST /api/v1/logging/voice` refuse a Free account with 402
before any audio is captured or processed.
The microphone shows for everyone. A tap from a Free account opens the paywall
before any permission prompt, also when the server is the one to refuse because
the plan hadn't loaded. On the web, a Free account starts in Manual mode, so the
microphone shows there too. If Premium ends mid-recording, the user stays in the
composer with their draft and a **View plans** button.
`DELETE` remains available after downgrade or AI consent withdrawal. See
[Meal dictation](VOICE.md).

The shared helpers live in `lib/domain/billing/feature-gate.ts`:
`assertFeatureAccess` throws the locked error, `checkFeatureGate` returns the
verdict for callers that would rather degrade than fail (the nutrition overview
strips its micronutrient sections instead of refusing the whole response). A
blocked actor gets HTTP **402** with `code: "feature_locked"`; clients key on
the 402 status to open the paywall.

On **web** there is no paywall dialog: `usePremiumGuard()`
(`components/billing/premium-guard-provider.tsx`) turns `openPaywall()` /
`requirePremium()` into navigation to `/{locale}/pricing?from=<current path>`,
and Settings' "Upgrade" links there too. `/pricing` is the purchase page — the
same `PricingSection` cards as the landing band, with live Paddle prices
(`hooks/billing/use-web-prices.ts`, message-file fallbacks) and, for a
signed-in visitor, a checkout: `PricingCheckoutProvider`
(`components/landing-page/pricing/checkout/`) reads the entitlement, loads the
offering only while `purchasesEnabled` is on and the visitor is Free, runs the
purchase through `usePaywallPurchase`, and swaps the cards for
`PaywallStatus` once it completes. Free reads "Current plan"; signed out, both
buttons open sign-up. The session and `?from=` are request reads streamed in
behind `<Suspense>`, so the page shell stays prerendered.

Only the composer's mode choice marks a locked option before the tap: a soft
blue "Premium" chip (`components/billing/premium-chip.tsx`) at the right end of
the row, shown when `locked(feature)` is true (enforcement on and the feature
not allowed). Colours are the `--kallo-premium-*` tokens, and the locked option
is never dimmed. Every other locked action carries no chip, dot or padlock. Tapping
any locked action goes to `/pricing` on web and to the paywall in the app. A
free user's composer also starts on Manual
rather than Instant (`hooks/meals/feed/use-logging-mode.ts`) until they pick
a mode themselves.

The API surface reports the flag too: the entitlements endpoint returns
`enforcementEnabled` alongside the snapshot, so a client can tell "you are not
entitled" from "nothing is being enforced yet" without guessing from env.

#### Gate matrix

| Feature key | What it gates | Server chokepoints |
|---|---|---|
| `ai_analysis` | Text meal analysis, including fresh cheat-meal estimates and natural-language refinement | `POST /api/analyze-meal` |
| `ai_analysis` | Dictating a meal | `GET` and `POST /api/v1/logging/voice` |
| `label_scan` | Nutrition-label OCR scan and the log that follows it | `scanNutritionLabelAction`, `stageOcrMealAction` (`lib/actions/logging/nutrition-ocr.ts`); `POST /api/v1/nutrition-label/scan`, `POST /api/v1/nutrition-label/log` |
| `micronutrients` | Viewing any nutrient beyond calories/protein/carbohydrate/fat, including fiber and sodium; computation and storage remain complete for every user | `getNutritionOverview` (`stripMicronutrients`, flagged `micronutrientsLocked`); `POST /api/v1/nutrition/candidates`; barcode search (`searchBarcodeProductForViewer`); persisted-meal readers and mutations via `scopeMealResponseForViewer` in `lib/actions/meals/viewer-scope/viewer-scope.ts` (inventory below) |
| `relog` | Duplicate / log-again, and relog from the slash picker | `duplicateMealAction`, `stageRelogAnalysisAction`, `relogMealItemsAction` (reading the relog candidates stays open; a scan-only submit through `stageRelogAnalysisAction` is NOT gated — barcode carries no key) |
| `cheat_meal` | Cheat repeat and cheat confirm | `stageCheatRepeatAction`; `assertCheatConfirmAllowed` in `lib/actions/meals/cheat/confirm.ts`, called from `confirmPendingMealAction` for web and through `confirmAndSaveMealAction` for the API (reading cheat occasions stays open) |
| `copy_split` | Sending a copy/split offer, and "log this too" from the wall | `shareMealWithFriendsAction`, `logSharedMealAction` |
| `unlimited_circle` | Creating a group, sending group messages and exceeding the free-tier circle caps | `createChatGroup`, `sendChatGroupMessage`, `addChatGroupMembers`, `acceptInvite`; quota helpers in `lib/domain/social/quota/circle-quota.ts` |

Notes the table cannot hold:

- **Direct friend requests.** `respondToFriendRequest` applies
  `assertFriendCapacity` to both people at acceptance, just like `acceptInvite`.
  Pending requests do not count against either friend's allowance.
- **Persisted meals are scoped only on return.** `loadMealsByDate`,
  `loadLoggingDay`, `saveManualMealAction`, `confirmPendingMealAction`,
  `updateMealAction`, `duplicateMealAction`, `relogMealItemsAction`,
  `logSharedMealAction`, `acceptMealShareInviteAction`, and
  `shareMealWithFriendsAction` resolve the viewer's micronutrient gate once,
  alongside their reads/transaction and outside its connection. Locked responses
  set all other nutrient keys to `null` on the meal, each dish and each ingredient.
  This covers `/api/v1/meals`, `/logging/day`, `/dashboard`, `/meals/manual`,
  `/meals/confirm`, `/barcode/log`, `/nutrition-label/log`, `/meals/[mealId]`
  (PATCH), `/meals/[mealId]/duplicate`, `/meals/relog`, `/groups/shares/log`,
  `/groups/invites/accept`, and `/groups/meal-share` (all under `/api/v1`).
  Staged `parsedMeal` cards already expose only the four macros. All nutrients
  are always computed and saved, including when editing, copying or splitting;
  upgrading reveals existing history on the next read. `null` means hidden or
  unknown, never zero. The web and Flutter meal cards and dashboard use only
  the four macros from these responses.
  If the parallel entitlement lookup fails, the response degrades to locked:
  the read or the committed write still returns, with micronutrients hidden,
  and the failure is logged.
- **Group links.** `manageGroupLink` checks `unlimited_circle` on the owner
  when they create a link. A downgraded owner can still disable one, and a
  live link keeps working until it expires. `acceptInvitation` checks the
  joining person's own group or friend allowance.
- **"Visual edit" has no key.** The pre-confirm portion ruler is only reachable
  from the AI-analysis and relog flows, both gated, so it is premium
  transitively; a dedicated gate would be a second lock on the same door.
- **Accepting a meal share is free.** `acceptMealShareInviteAction` never
  requires Premium to accept (its response still respects the viewer's
  micronutrient access): the sender already paid for the copy/split and their
  meal has already been halved, so gating the recipient would strand a premium
  user's split with no one able to take the other half.
- **Group messages only.** `sendChatGroupMessage` gates `kind = 'group'`; direct
  messages stay free.
- **Adding friends to existing groups is free.** Any member can add their
  accepted friends. The caller needs membership in the named group, and the
  group must stay at or below 50 people. Each new member must have room under
  their own group limit. Adding someone does not use another slot for the caller.
- **Free-tier circle caps.** Free users get at most 2 groups (checked per added
  user, so the cap follows whoever is being added) and 10 friends (checked for
  *both* parties when an invite is accepted). Relationships that already exceed
  a cap are grandfathered — the caps block new growth, they do not tear down
  what exists.
- **409, not 402, across users.** When the *other* party's quota is what blocks
  an action, the server returns HTTP **409** with `code: "CIRCLE_LIMIT_REACHED"`
  rather than 402. A 402 would pop the paywall in front of the wrong person —
  the actor cannot buy their way past someone else's full circle. Denials that
  are genuinely the actor's own stay 402 `feature_locked`. When creating a
  group or adding members hits a selected friend's group cap, the envelope
  also carries `memberId`: the ID of that friend, taken from the IDs the
  caller sent. Friend-cap denials carry no `memberId`, and clients fall back
  to the message when it is missing.

Routes that spend no gated capability — `cheat-occasions`, `barcode/*`,
`ingredients/search`, and the read side of the relog/cheat pickers — remain
open on purpose.

`BILLING_PURCHASES_ENABLED` is a separate default-off commerce switch. When it
is false, free users do not see paywalls/upgrade upsells and both web and mobile
purchase boundaries refuse to load offerings. Disable purchases first during
rollback, independently of access enforcement.

### Checkout recovery

If a deep link or gated action opens the mobile paywall with commerce switched
off or the RevenueCat key missing, the plan comparison stays visible with
purchasing disabled. There is no retry for a closed store.

On signed-in web and mobile, Monthly and Yearly stay selectable during a plan
check and after a price lookup fails. A dash replaces the missing price. The
purchase button stays visible and disabled. Try again retries the account or
offer lookup and keeps the selected period. Only a purchase starts checkout.

| Store response | What the customer sees | What the action does |
| --- | --- | --- |
| The result is unknown | Purchase unconfirmed | Check plan reconciles the account. A successful Free result reopens plan selection. |
| The provider reports a pending payment | Payment pending | Check again reconciles the account. Free leaves the payment pending. |
| The store confirms the purchase before access is active | Activating Premium | Kallo first checks for activation. Check again checks the account if activation takes longer. |

Each status keeps its explanation visible during a check. A failed check
preserves the status. Only paid Premium from the server confirms activation.
Closing the screen and returning to the same account restores the recorded
outcome when local storage is available. An unresolved outcome can persist
for seven days. Automatic recovery on launch or resume has a separate limit
of three attempts within 24 hours. A checkout start marker alone never
establishes that a payment was made.

**The face itself (2026-09-10).** `PaywallScreen` is the `StartAurora` sweep,
the wordmark header, then `PaywallPurchaseFace`: the guide bun saying what the
yearly plan saves, "Choose your plan", a
monthly/yearly toggle whose yearly half wears the gold, and an eight-row
`PlanComparison` of the gate matrix in `entitlement/features.ts`. Two of those
rows tick in BOTH columns on purpose — manual entry, barcode and macro tracking
are ungated forever, and reading/reacting/replying in Circle are never gated, so
a table showing Free as empty would be a claim the code does not support. The
buy button, its renewal line, "Stay on Free", the consent sentence and
Restore/Terms/Privacy are pinned to the bottom edge; only the table scrolls.
Per Apple's April 2026 removal of Cal AI, the renewal line leads with the amount
actually billed and carries the derived per-month figure in brackets after it,
is never behind a toggle, and there is no second paywall on dismiss.

The 402 body:

```json
{
  "error": {
    "code": "feature_locked",
    "status": 402,
    "retryable": false,
    "message": "<localized>",
    "feature": "ai_analysis",
    "reason": "not_entitled"
  }
}
```

`reason` is always `not_entitled` (the field stays so clients can key on it).
Feature entries in the entitlements response carry `reason` `entitled` or
`not_entitled`; there is no `trial` object. Clients read any retired value
(`trial`, `trial_expired`) from an older server as `not_entitled` and keep the
server's `allowed` verdict.

## Environment variables

| Var | Default | Purpose |
|---|---|---|
| `BILLING_ENVIRONMENT` | required | `sandbox` outside production; `production` only in production. Isolates DB projections and webhook idempotency. |
| `BILLING_ENFORCEMENT_ENABLED` | `false` | Global kill-switch. Turn on only after the welcome-premium migration has applied (it is what keeps existing accounts unlocked) and the RC app allowlist is set. |
| `BILLING_PURCHASES_ENABLED` | `false` | Independent commerce switch. Hides and blocks new checkout while false. |
| `BILLING_SANDBOX_USER_IDS` | empty | Comma-separated UUIDs for dedicated App Review accounts. On production only these users reconcile/read sandbox grants. |
| `REVENUECAT_REST_API_KEY` | required for reconciliation | App-specific public v1 SDK key used only for CustomerInfo reads. Do not put a project-wide secret key in the runtime. |
| `REVENUECAT_CUSTOMER_DELETE_API_KEY` | required for account deletion | Server-only v2 secret key restricted to `customer_information:customers:read_write`; used only to erase the authenticated user's RevenueCat customer. |
| `REVENUECAT_PROJECT_ID` | required for account deletion | Public RevenueCat project identifier used by the v2 customer deletion endpoint. |
| `REVENUECAT_WEB_API_KEY` | unset → web purchases unavailable | Runtime public Web SDK key returned only to an authenticated web client. Issued by RevenueCat for the Web app regardless of which billing engine (Paddle) backs it. |
| `REVENUECAT_WEB_API_KEY_SANDBOX` | unset | Public Web SDK key for the **sandbox** Paddle config. Required on production only if `BILLING_SANDBOX_USER_IDS` is non-empty: those users reconcile the sandbox environment, so serving them the production key would open checkout in a catalog the grant projection never reads. Without it they are served no key at all (fail closed). A wholly sandbox deployment does not need it. |
| `REVENUECAT_APPLE_API_KEY` | unset → iOS purchases unavailable | Client-public iOS SDK key. A Test Store key may be used locally. |
| `REVENUECAT_GOOGLE_API_KEY` | unset → Android purchases unavailable | Client-public Android SDK key. A Test Store key may be used locally. |
| `REVENUECAT_WEBHOOK_SECRET` | unset → webhook returns 503 | Shared secret; RC echoes it verbatim in the `Authorization` header |
| `REVENUECAT_WEBHOOK_HMAC_SECRET` | optional, inactive until configured in the dashboard | Dashboard-generated HMAC key for `X-RevenueCat-Webhook-Signature`; when set, raw-body signature and 5-minute timestamp are required. The current deployments use static Authorization until this one-time secret is captured. |
| `REVENUECAT_INFER_MISSING_EVENT_ENVIRONMENT` | default `false` | Production override. Set `true` only after the production integration is environment-filtered and verified. Allows valid transfer/redemption events that omit `environment` to inherit that authenticated boundary. |
| `REVENUECAT_ALLOW_OWNERSHIP_TRANSFER` | `false` | Break-glass only. Kallo dead-letters cross-account transfers unless a separately reviewed ownership-migration workflow explicitly enables them. |
| `REVENUECAT_ALLOWED_APP_IDS` | required for billing webhooks | Comma-separated Apple, Google, and Web app IDs accepted from grant-mutating webhook events. |

## Account deletion policy

Deleting a Kallo account is available immediately even when a renewable
subscription is active. The confirmation UI warns that **no** subscription is
canceled by deletion — Apple, Google, and Paddle all continue billing until
canceled in their own surface. Cancellation is recommended but never required
to erase the account.

> RevenueCat cancels a **RevenueCat Billing** subscription when its customer is
> deleted, but Paddle is a separate billing engine and merchant of record, and
> RevenueCat does not auto-cancel other engines' subscriptions (it explicitly
> does not for Stripe). Until a sandbox deletion proves otherwise, assume a
> Paddle subscription survives account deletion. This is why the deletion copy
> no longer promises web cancellation — promising it and being wrong means
> charging a user who believes they have left.

Deletion requires a server-verified authentication method used within the last
10 minutes. The server removes all public avatar objects with fail-closed
pagination, cleans local audit data, and persists a provider-erasure outbox job
before deleting the Supabase Auth user. It then erases RevenueCat immediately;
transient provider failures leave the local account deleted and are retried
hourly by `.github/workflows/account-deletion-retry.yml`. Concurrent deletion
requests reuse one outbox row and atomically claim the immediate provider
attempt through a recoverable, fenced processing lease; stale processors cannot
overwrite the current owner's state. Scheduled retry runs do not overlap.
The retry job declares no GitHub environment. A scheduled run that waits for
an environment's approval is cancelled when the next run starts, so the job
would never run (`scripts/ci/__tests__/scheduled-workflows.test.ts`).
Successful erasure scrubs the user UUID from the payload and retains a
short-lived hashed completion tombstone until normal billing retention prunes
it. This avoids duplicate erasure calls or canceling a web subscription while
leaving a live Kallo account after a later failure. RevenueCat `200`, queued
`202`, and already-absent `404` results are idempotent successes. RevenueCat
customer deletion does not cancel Apple/Google store subscriptions, and must not
be assumed to cancel the Paddle subscription either — see the note above.

Sign in with Apple token revocation runs beside this, in its own outbox
(`apple_token_revocations`), so neither can block the other: a revocation that
can never succeed (lost key, revoked `.p8`) parks as `dead` after 10 hourly
attempts while RevenueCat erasure proceeds, and a RevenueCat outage never delays
the revocation. Setup and the web-OAuth limitation:
[Google Cloud Run → Sign in with Apple token revocation](./GOOGLE_CLOUD_RUN.md#sign-in-with-apple-token-revocation-optional-until-configured).

## Pricing

The stores own the numbers; the app never hardcodes a billed price (the web
marketing page keeps display fallbacks in `messages/*/landing.json`). Current
list prices, set 2026-09:

| Plan | Intl web (Paddle) | Intl iOS (App Store) | VN web (Paddle `VN` override) | VN iOS (App Store Vietnam) |
|---|---|---|---|---|
| Annual | $29.99 | $34.99 | 449,000₫ | 499,000₫ |
| Monthly | $7.99 | $8.99 | 49,000₫ | 59,000₫ |
| Paid first week (both plans) | $0.89 | — (none) | 7,999₫ | — (none) |

- **Web**: one Paddle price per plan (ids in `lib/domain/billing/products.ts`)
  with a `VN` `unit_price_overrides` entry, plus `trial_period` = 7 days with a
  `unit_price` (and a matching `VN` override) — Paddle's native paid trial,
  which RevenueCat records as an introductory offer. Paddle picks the price by
  the buyer's country, so a Vietnamese buyer pays VND whatever the site locale.
- **iOS**: base country US; Vietnam set as a manual price; every other
  storefront is Apple's equalized US price. **No introductory offer** — the App
  Store cannot sell a paid 1-week intro on a monthly or annual plan (paid intro
  durations start at 1 month; only a free intro can be a week), so iOS sells
  the free tier or the full price and the paid first week is web-only. The
  Flutter paywall still reads any intro the store declares (free or paid) and
  only promises it when RevenueCat reports the customer eligible.
- **Web live prices**: `/pricing` shows each signed-out visitor's own Paddle
  price via `Paddle.PricePreview` (client-side token
  `NEXT_PUBLIC_PADDLE_CLIENT_TOKEN`, Paddle → Developer tools → Authentication
  → "kallo-web-pricing"). Signed-in visitors read the RevenueCat offering their
  checkout uses, so only one Paddle.js ever runs on the page. Note: live
  Paddle.js leaves a price's `trialPeriod` fields snake_case.

## Owner dashboard setup checklist

### RevenueCat

1. Create the RC project; add an **iOS app**, an **Android app**, and a **Web**
   app (its billing engine is Paddle — see the Paddle section below).
2. Create one entitlement: **`premium`**.
3. Create products and attach them to `premium`. Apple and Google use the
   canonical ids from `lib/domain/billing/products.ts`: `kallo_premium_monthly`,
   `kallo_premium_annual`, and `kallo_premium_lifetime`. Google reports the
   subscription products with their exact `:monthly` and `:annual` base plans.
   Web products are imported from Paddle and may carry Paddle price ids
   instead — see step 7 of the Paddle checklist.
4. Build an **offering** with the three packages.
5. In Project settings → General, set **Restore behavior** to **Keep with
   original App User ID**. Kallo requires login before purchase; this prevents
   one signed-in account from silently taking another account's purchase.
   Keep `REVENUECAT_ALLOW_OWNERSHIP_TRANSFER=false` as defense in depth.
6. Add one production-only, environment-filtered webhook after `kallo.fit` is
   deployed. Use the HMAC signing secret when available; otherwise configure
   an `Authorization` value equal to `REVENUECAT_WEBHOOK_SECRET`. For sandbox
   server testing, use a local or explicitly approved temporary tunnel with a
   separate secret.
7. Put every production dashboard app ID in `REVENUECAT_ALLOWED_APP_IDS`.
   Production must receive production events only. Never point an unfiltered
   sandbox integration at production.
8. Copy the matching app-specific public v1 SDK key and public Web SDK key into
   `REVENUECAT_REST_API_KEY` and `REVENUECAT_WEB_API_KEY`.
9. Create a v2 secret key with only
   `customer_information:customers:read_write`, store it as
   `REVENUECAT_CUSTOMER_DELETE_API_KEY`, and set
   `REVENUECAT_PROJECT_ID=proj5c917f9b`.
10. Confirm monthly/annual/lifetime packages map to the matching product id and
   cadence. Unknown or mismatched products are intentionally hidden and cannot
   grant server access.

### App Store Connect (iOS)

1. Sign the **Paid Apps** agreement (Apple pays nothing until this is signed).
2. Create the **3 IAPs** matching the mobile product ids above.
3. Create a **sandbox tester** account for testing.

### Google Play Console (Android)

1. Complete the **merchant / payments profile**.
2. Create the matching subscription + one-time products.

### Paddle (web)

Sandbox and production are **separate Paddle accounts** with separate price ids,
so every step below is done twice. Sandbox needs no domain approval; production
does, and approval has lead time — start it early.

1. Create the Paddle account. This is a merchant/financial setup step and must
   be completed by the account owner. Paddle's domain review expects the site to
   show the product, pricing, contact details, terms, and a refund policy —
   `/terms` and `/privacy` already cover refunds; confirm they also name Paddle
   as merchant of record.
2. Paddle → **Checkout settings**: if no default payment link is set, enter
   `https://pay.rev.cat`.
3. Create a Paddle API key with **exactly** these permissions. A missing scope
   fails at "Connect to Paddle" with the unhelpfully generic *"API key is
   invalid, expired, revoked, or lacks the required permissions"* — it is
   almost always a missing scope, not a bad key. Paddle allows editing an
   existing key's permissions, so this is recoverable without regenerating.

   The reliable recipe is **tick `All → Read`**, then grant `Write` on exactly
   these six:

   | Write permission | Why |
   |---|---|
   | Client-side tokens | mints the token `purchases-js` uses at checkout |
   | Customer portal sessions | mints `management_url` |
   | Notification settings | required by *Automatic* purchase tracking |
   | Transactions | |
   | Subscriptions | see caveat below |
   | Adjustments | see caveat below |

   Leave **Customer authentication tokens** off. Paddle dims `Read` wherever
   `Write` is granted — write implies read.

   Transcribed from the sandbox key that RevenueCat actually accepted, after an
   earlier hand-written subset of this table cost two failed "Connect to
   Paddle" attempts. Prefer `All → Read` over enumerating: the working key
   includes reads this doc kept omitting (Checkout domain, Metrics,
   Notification simulations, Reports, Subscription history), and an over-broad
   *read* scope is far cheaper than another round of the generic error.

   Caveat: `Subscriptions (Write)` and `Adjustments (Write)` are on that key
   partly because QA needed them to cancel and refund by API. RevenueCat may
   not require either. They are the two worth trimming on a production key —
   one at a time, reconnecting after each — since together they allow
   cancelling subscriptions and refunding real money.

   Two of these carry consequences worth knowing:
   - **Customer portal sessions (Write)** — without it RevenueCat cannot mint
     `management_url` at all and the settings "manage subscription" link
     degrades to `manageUnavailable`. Granting it does *not* make the link
     authenticated; see "Known limitations" for what the customer actually
     sees.
   - **Notification settings (Write)** — required by *Automatic* purchase
     tracking, where RevenueCat creates the webhook destination inside the
     Paddle account for you.
4. Create the prices: monthly and annual recurring, plus lifetime as a one-time
   price (`billing_cycle: null`). A Paddle **price** maps to a RevenueCat
   **product**, so one Paddle product with three prices yields three RC
   products.
5. RevenueCat → **Web** in the lower section of the project sidebar (not
   *Integrations*, which is analytics destinations, and not *Project settings*)
   → create a web config for **Paddle** → **Set secret** → paste the Paddle API
   key → **Set**. There is no sandbox/production toggle here: the environment
   follows whichever Paddle account issued the key.
6. **Product catalog → Products → Import**, pick the Paddle config, and import
   the three prices.
7. **Record the RevenueCat product identifiers the import produces.** If RC lets
   you set them, use the canonical ids from `lib/domain/billing/products.ts`. If RC
   assigns the Paddle price id (`pri_…`), those ids must be added to the catalog
   in `lib/domain/billing/products.ts` — `canonicalProductId()` matches exactly and
   refuses anything unknown, so an unmapped id means a paying customer gets no
   grant.
8. Attach the products to the existing `premium` entitlement and to the packages
   in the current `default` offering.
9. Copy the **public** Web SDK key into `REVENUECAT_WEB_API_KEY`. A
   Paddle-backed config issues it with a `pdl_` prefix (`rcb_` is RevenueCat
   Billing); both are accepted by `WEB_CLIENT_KEY_PATTERN` in
   `app/api/v1/account/billing-config/route.ts`. Any other shape is withheld
   and the paywall reports `available: false`.

   > **Do not confuse this with the Paddle server secret**, which now shares the
   > `pdl_` prefix (`pdl_sdbx_apikey_…` / `pdl_live_apikey_…`). That value is
   > the one from step 3 and belongs only in RevenueCat's dashboard — never in
   > `REVENUECAT_WEB_API_KEY`, which is served to the browser. The pattern
   > rejects it because of the underscores in `_apikey_`; that guard is
   > covered by a test and must not be loosened.
10. Review prices and tax treatment with the account owner before publishing; do
   not infer them from mobile store fees. Paddle handles tax as merchant of
   record.
11. Never surface or promote web pricing inside the iOS app without a separate
   App Review policy check.

## Sandbox test plan

- **RC test events**: fire `TEST` and lifecycle events from the RC dashboard;
  confirm rows land in `billing_webhook_events` and grants update.
- **StoreKit config**: use a local StoreKit configuration file to exercise the
  iOS purchase flow in the simulator.
- **TestFlight + sandbox tester**: full iOS purchase/restore against the App
  Store sandbox.
- **Paddle sandbox checkout**: run the web flow end-to-end against the sandbox
  Paddle account with Paddle's test cards. Confirm the grant lands with
  `store='paddle'`, the settings management link opens the Paddle customer
  portal, and a portal cancellation flips `will_renew` to false. Verified
  2026-08-02 for monthly, annual, and lifetime. The portal cancellation is the
  one to re-run after any change to the projection: RevenueCat set
  `unsubscribe_detected_at` within seconds, and reconciling left the customer
  on `tier=premium` with `willRenew=false` and `expiresAt` unmoved — cancelled
  but still entitled until the period ends, which is the behaviour a
  premature revoke would silently break.
- **Paddle lifetime (blocking for the lifetime plan only)**: RevenueCat reports
  one-time purchases under `non_subscriptions`, and
  `nonSubscriptionForProduct` requires an exact `purchase_date` match against
  the entitlement plus a matching `is_sandbox`. Confirm the grant lands with
  `expires_at = NULL`. If the timestamps do not match exactly the grant is
  dropped and the customer pays for nothing — ship monthly/annual only until
  the matcher is relaxed.
- **Paddle refund — measured 2026-08-02, and it proves the fail-closed branch
  is load-bearing.** Refunds are not issued on request: `POST /adjustments`
  creates the adjustment as `pending_approval`, and approval is a Paddle
  dashboard action with no public API (`/adjustments/{id}/approve` is 404).
  Once approved, RevenueCat set `subscriptions[…].refunded_at` in the same
  second — but the `entitlements.premium` object was **still present**, still
  carrying its original future expiry. A projection that trusted the
  entitlement object would have left a refunded customer on premium
  indefinitely. `parseRevenueCatSnapshot` requires a non-refunded backing
  transaction (`lib/domain/billing/revenuecat/snapshot.ts`), so it emitted zero grants and
  user dropped to `tier=free`, `hasActiveSubscription=false`. Never relax that
  check to trust `entitlements` alone.
- **Paddle account deletion — measured 2026-08-02: deletion does NOT cancel
  billing.** A Kallo account holding an active annual Paddle subscription was
  deleted; the Paddle subscription stayed `status=active` with no
  `scheduled_change` and a live `next_billed_at`. Deleting the RevenueCat
  customer does not reach Paddle. This is why the deletion copy tells the
  customer to cancel first and promises nothing — a customer who deletes
  without cancelling keeps getting charged with no account left to see it
  from. Re-measure before changing that copy.
- **CSP**: the Content-Security-Policy is ENFORCED, so a checkout host missing
  from it is refused, not merely reported. Run a sandbox checkout end to end and
  watch the browser console and the `[csp-report]` log lines from
  `/api/csp-report`: any violation names the host to add. Once clean, narrow the
  `https://*.paddle.com` wildcard in `lib/infra/security/csp.ts` to the hosts
  the checkout actually used.
- **Account isolation**: on one device/store account, buy as app account A,
  sign out, sign in as B, and restore. With **Keep with original App User ID**,
  B must not acquire A's entitlement or management URL.
- **Lifecycle matrix**: verify monthly purchase, annual purchase, lifetime,
  cancel-at-period-end, renewal, billing grace period, refund, expiration,
  already-owned, payment-pending, app resume, and A→B account switching.
- **Plan changes**: monthly↔annual changes happen in the Apple/Google/web
  management surface. Upgrades may be immediate and downgrades normally apply
  at the next renewal according to store rules; both remain the same `premium`
  entitlement. Lifetime is hidden from already-premium users to avoid a second
  concurrent charge.

Note: sandbox webhook events (`environment=SANDBOX`) are always recorded, but
in **production** they do NOT mutate grants (recorded as
`environment_ignored:sandbox`). A local server with
`BILLING_ENVIRONMENT=sandbox` applies them for testing. The submitted App Store
binary uses Apple's sandbox during TestFlight/App Review; add only the dedicated
review account UUID to `BILLING_SANDBOX_USER_IDS`. That account reconciles its
sandbox CustomerInfo on production without making sandbox grants valid for any
normal production account. Because the production webhook intentionally ignores
sandbox lifecycle events, the launch/resume recovery check is what keeps that
allowlisted account aligned across accelerated sandbox renewals.

## Rollout runbook

Apply the data boundary first, then ship dark and flip switches:

1. **Apply migrations**: the owner runs
   `20260728123331_add_billing_reconciliation.sql` followed by
   `20260728123400_harden_billing_trial_anchor.sql`. Verify the three billing
   tables, RLS, revokes, constraints, indexes, and trial-anchor trigger before
   deploying code. Dark mode still reads these tables, so code must never
   precede the schema.
2. **Ship dark**: deploy with `BILLING_ENFORCEMENT_ENABLED=false` and
   `BILLING_PURCHASES_ENABLED=false`. Everything is computed, nothing blocks.
3. **Configure webhooks**: create the production-only integration after the
   endpoint is deployed. Keep
   `REVENUECAT_INFER_MISSING_EVENT_ENVIRONMENT=false` until production delivery
   and app-ID filtering are verified; only then may the production variable be
   set to `true` for transfer/redemption events that omit environment.
4. **Configure dashboards**: complete the remaining store checklists.
5. **Start welcome premium at launch**: `20261002131554_welcome_premium_grants.sql`
   gives every existing account 14 days from the moment it applies, and each
   new signup 14 days from then on. The prod deploy workflow
   (`cloud-run-prod.yml`) applies pending migrations automatically
   (`supabase db push`), so **the first prod deploy carrying this migration
   starts the clock** — deploy it at launch, not days before. Re-running never
   resets or extends the window (`ON CONFLICT DO NOTHING`); to give a later
   launch window, use admin.kallo.fit → Premium → Everyone.
6. **Announce** the launch to users.
7. **Open commerce**: set `BILLING_PURCHASES_ENABLED=true`, verify offerings,
   prices, and purchase activation, then set `BILLING_ENFORCEMENT_ENABLED=true`.
   Locked-out
   users now get the paywall (web 402 → `/pricing`; Flutter 402 → paywall).

Monitor `billing_webhook_events` for `processed_at IS NULL`. RevenueCat retries
webhooks only for a bounded period; schedule the replay command below (for
example every five minutes) in each environment, and alert when it exits
non-zero:

```bash
bun --env-file=.env.local scripts/ops/replay-revenuecat-webhooks.ts
```

The command re-enters the authenticated/idempotent handler, processes up to
`BILLING_REPLAY_LIMIT` rows (default 100), and is safe to run repeatedly.

Webhook rows contain only the explicit replay/identity envelope, not provider
passthrough fields or subscriber attributes. Run
`scripts/ops/prune-revenuecat-webhooks.ts` daily: successfully processed envelopes
default to 30 days of retention and dead letters to 90 days. Pending rows are
never pruned. Override those windows only after product/privacy review.

```bash
bun --env-file=.env.local scripts/ops/prune-revenuecat-webhooks.ts
```

Dead letters are terminal by design. After fixing the underlying cause, an
operator may requeue one reviewed event by clearing `dead_lettered_at`, setting
`next_attempt_at = now()`, and leaving `processed_at` NULL. Never bulk-requeue
without checking `processing_error`; the replay worker will claim the row on
its next scheduled run.

**Rollback**: set `BILLING_PURCHASES_ENABLED=false` first, then
`BILLING_ENFORCEMENT_ENABLED=false`. New checkout and enforcement stop
independently; existing grants are untouched.

## Known limitations

- **Temporary outage grants**: RevenueCat says SDK/API CustomerInfo already
  reflects these short grants, but v1 entitlement objects do not expose an
  environment flag. The server intentionally requires a matching backing
  transaction to prevent sandbox access leaking into production. During the
  rare store-validation outage, the device SDK may show temporary access
  before the server projection does; never weaken environment isolation to
  remove this availability tradeoff.
- **The web "manage subscription" link costs the customer an email round-trip.**
  Paddle authenticates its customer portal with a `?token=pga_…` JWT that a
  freshly minted `POST /customers/{id}/portal-sessions` returns and that expires
  in 24 hours. The `management_url` RevenueCat reports is the bare
  `https://sandbox-customer-portal.paddle.com/cpl_…?action=overview` link with
  no token, so opening it lands on Paddle's sign-in wall, which emails a magic
  link. Measured 2026-08-02 with the portal-session scope granted, so this is
  Paddle/RevenueCat behaviour and not a misconfiguration. Cancellation still
  works and still reaches us (verified below); it just is not one click. Apple
  and Google have no equivalent step, so expect more web cancellation support
  mail than mobile. Closing this would mean minting portal sessions ourselves
  from the Paddle API at click time instead of trusting `management_url`.
- **Multiple stores**: CustomerInfo exposes one management URL. If a customer
  somehow buys renewable subscriptions on more than one store, access remains
  correct but the app cannot display every store's cancellation link. Treat
  duplicate subscriptions as a support/refund case and monitor provider data.
- **No in-app plan switching, and on web no self-serve switching at all.** The
  paywall stops offering packages once the tier is `premium`
  (`usePaywallOfferings`, which /pricing uses), so an existing subscriber cannot be charged twice by
  accident. Apple and Google absorb this: their management surfaces let a
  customer move between plans in the same subscription group, and on mobile a
  paywall purchase *is* the upgrade because the store prorates it. Paddle does
  not — plan changes there are a server-side `PATCH /subscriptions/{id}` that
  replaces the price item with an explicit proration mode, and its customer
  portal covers payment methods, invoices, and cancellation but not switching.
  So a monthly web subscriber's only route to annual today is to cancel and
  resubscribe. Closing this means a new authenticated endpoint plus a proration
  policy; deliberately out of scope for the checkout rail.
- **No VietQR / direct-bank web payment yet.** Web checkout goes through
  Paddle's card/wallet methods. The entitlement model (`source`, `store`) is
  designed to allow adding another gateway later without schema changes; the
  `source` CHECK already reserves `payos` for a future VietQR rail.
- **Tax and payout configuration requires owner review.** Paddle is merchant of
  record and handles sales tax/VAT, but confirm payout schedule, currency, and
  local reporting obligations before enabling real charges.
