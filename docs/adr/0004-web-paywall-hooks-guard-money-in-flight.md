# 0004. The web paywall hooks never drop a checkout that may still be moving money

Status: Accepted (2026-12-02)
Code: `hooks/billing/use-paywall-offerings.ts` (`usePaywallOfferings`), `hooks/billing/use-paywall-purchase.ts` (`usePaywallPurchase`), `hooks/billing/use-entitlements.ts` (`useEntitlements`), `lib/domain/billing/activation/activation-pending.ts`

## Context

On `/pricing` a signed-in Free visitor buys through RevenueCat's Web SDK and Paddle (`docs/BILLING.md`). The tier flips only when the RevenueCat webhook reaches the server, so after a checkout the page polls (`pollUntilPremium`) until the server snapshot says Premium. The reconcile endpoint (`POST /api/v1/account/entitlements/reconcile`) allows 3 requests a minute, and the post-purchase activation poll needs that budget more than the paywall's first frame does.

`/pricing` stays alive under `<Activity>` across a sign-out or an account switch. A promise started for one account can settle while another account is on the page.

The RevenueCat offering is shared with iOS and Android, so the web receives packages it does not sell, such as lifetime today.

## Decision

- `usePaywallOfferings` reads a fresh entitlement snapshot before it touches the provider, writes it into the entitlements cache, and returns no packages to a user who already has paid Premium. It calls `reconcileEntitlements` only when the server's last snapshot set `reconciliationRequired`, or when `hasActivationPending` says an earlier checkout is still unaccounted for. Every other open uses the cheap `fetchEntitlements` read.
- It keeps only packages that `isAllowedWebProduct` accepts. A product the catalog knows but defers stays quiet; only an id that `canonicalProductId` cannot resolve logs `[billing] Ignoring unexpected web product`.
- `usePaywallPurchase` calls `markActivationPending` before it hands control to the provider. The likeliest interruption is a user who pays and then closes the tab, and then the purchase promise never resolves; a marker written after it would be missing in exactly that case. An abandoned checkout costs one wasted reconcile, while a lost one costs a customer their money. Only an explicit `cancelled` result clears the marker, because then no money moved.
- `activationAttempt` is a generation counter. Every new poll, `reset` and owner change bumps it, and a poll whose generation is no longer current changes nothing. Without it a poll for an earlier purchase, or one for a closed dialog, could flip the UI to Premium for a purchase that is no longer the current one. This is why purchase and activation live in one hook apart from the dialog that renders them.
- `owner` holds the user id the checkout belongs to. Every state update after an `await` first checks that it still matches; when the user changes, the hook bumps the generation and clears its state.
- `clearReceipt` clears only `succeeded`. Unresolved state (`activationPending`, a running check) survives, because money may still be moving and dropping it would bring the buy button back and invite a second checkout. `hooks/billing/__tests__/use-paywall-purchase.test.tsx` holds this case.
- `useEntitlements` uses a `staleTime` of 30 s. The tier can flip out of band when a RevenueCat webhook lands after a purchase, and the success poll leans on refetches settling quickly.

## Consequences

Moving `markActivationPending` after the provider call, clearing it on anything but `cancelled`, or letting `clearReceipt` drop pending state can lose track of a paid checkout or sell the same plan twice. Removing the generation or owner checks lets a stale poll show Premium to the wrong purchase or the wrong account. Reconciling on every paywall open spends the 3/min budget the activation poll needs.
