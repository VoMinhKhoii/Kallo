# Rate Limiting

How Kallo bounds request volume, what happens when the limiter itself breaks,
and how to operate it during an incident.

Code: `lib/infra/rate-limit/limiter/` (public entry `limiter.ts`).
SQL: `public.rate_limit_consume()`, tables `rate_limit_counters` /
`rate_limit_events` (see `docs/DATABASE.md`).

> This is the only limiter. The separate analysis guard (its own tables,
> window maths, event trail and `ANALYSIS_*` env overrides) was merged into it
> in October 2026: a policy can now hold a **one-at-a-time slot**
> (`concurrency`, taken with `acquireRateLimit`), and the app-wide AI spend
> brake reserves through the same SQL call. See "One at a time" and "The AI
> spend brake".

## The three layers

| Layer | Where | Scope | What it is for |
|---|---|---|---|
| 1. Cloudflare edge | `apps/kallo-proxy/` (the `kallo-proxy` Worker) | Per Cloudflare location | Coarse per-IP flood breaker (100/min per surface; 600/min on token refresh) on the anonymous surfaces, refusing in the same shapes the app uses before a request costs Cloud Run anything. See `apps/kallo-proxy/README.md`. |
| 2. In-process token bucket | `memory-bucket.ts` | One Cloud Run instance | Burst breaker. Stops one client's spike from costing one DB round trip per request. **Never a security boundary** — an attacker spread across instances walks past it. |
| 3. Postgres | `rate_limit_consume()` | Global, authoritative | The actual ceiling. One row per `(key_kind, key_hash, route)` holding minute/hour/day counters, updated by a single `INSERT … ON CONFLICT DO UPDATE … WHERE <headroom>`. |

### Why one statement

Postgres takes the row lock *before* evaluating the `DO UPDATE … WHERE`, so
concurrent consumes serialize on that lock and a request that fails the
headroom test writes nothing. That is what makes "a blocked request never
raises a counter" true without a transaction, without a read-then-write race,
and at one round trip per key.

### Windows are UTC-pinned

Every truncation uses the **three-argument** form,
`date_trunc('minute', v_now, 'UTC')`. The two-argument form truncates in the
*session* `TimeZone`, and under a transaction pooler the session is not one we
own — the same user would land in different day buckets depending on which
backend answered. The day window end is `+ interval '24 hours'` rather than
`+ interval '1 day'` for the same reason (day-typed intervals are resolved in
the session zone and shift across a DST transition).

### Counters are soft state

`rate_limit_counters` is `UNLOGGED` with `fillfactor = 70`. It writes no WAL,
so it is **truncated on crash recovery, not replicated, and absent from PITR**.
That is the deliberate trade: the table is written on every guarded request
(including unauthenticated auth-proxy traffic) and would otherwise be the
hottest WAL producer in the database, while losing it costs at most one window
of accumulated quota. `rate_limit_events` is ordinary LOGGED storage — an audit
trail that vanishes on the crash you are investigating is worthless.

## Policies

Registry: `policies.ts`. Data only — no env overrides, because a ceiling an
environment variable can move is a ceiling nobody can reason about from the
code.

| Policy | Key | min / hr / day | failMode |
|---|---|---|---|
| `authEmailIp` (signup, recover, otp, resend, email-change) | ip | 20 / 120 / 300 | degraded |
| `authEmailRecipient` (same ops, keyed on the target mailbox) | recipient | 2 / 6 / 20 | degraded |
| `authLoginIp` (password grant, verify, MFA) | ip | 30 / 300 / 1000 | degraded |
| `authLoginAccount` (password grant, keyed on the target account) | account | 10 / 30 / 100 | degraded |
| `authGlobal` (every proxied auth op that reaches the DB layer — the `email` and `login` classes; see "Wired surfaces") | global | 300 / 3000 / — | degraded |
| `authRefresh` (flood breaker, not a quota — a refusal here is a sign-out risk) | ip | 600 / — / — | memory |
| `authRefreshGlobal` (the botnet backstop for refresh) | global | 3000 / 60000 / — | degraded |
| `authOther` | ip | 60 / — / — | memory |
| `authLinkIp` (emailed verify links + the OAuth callback) | ip | 20 / 100 / — | degraded |
| `waitlistSignupIp` | ip | 5 / 20 / 50 | degraded |
| `waitlistSignupRecipient` (canonical mailbox; domain also enforces a rolling 5-minute send gap) | recipient | 1 / — / 5 | degraded |
| `waitlistConfirmIp` | ip | 20 / 100 / — | degraded |
| `waitlistGlobal` (app-wide backstop after per-IP admission; still runs with a null IP) | global | 30 / 300 / — | degraded |
| `healthzIp` | ip | 30 / — / — | memory |
| `groupLinkManage` | user | 30 / 120 / 300 | degraded |
| `inviteAccept` | user | 10 / 40 / 100 | degraded |
| `inviteLookupIp` | ip | 30 / — / — | memory |
| `cspReportIp` | ip | 30 / — / — | memory |
| `barcodeImageIp` (product photos; one per scanned product, then device-cached) | ip | 60 / — / — | memory |
| `chatMessageSend` | user | 30 / 600 / 3000 | degraded |
| `shareReply` | user | 20 / 300 / 1500 | degraded |
| `shareReaction` | user | 60 / 600 / — | degraded |
| `friendRequest` (send, accept, decline and cancel) | user | 15 / 80 / 200 | degraded |
| `friendBlock` (block + unblock share one budget) | user | 10 / 60 / 200 | degraded |
| `contentReport` (each report emails every admin) | user | 5 / 30 / 100 | degraded |
| `barcodeSearch` | user | 30 / 300 / 1500 | degraded |
| `avatarUpload` | user | 5 / 20 / 50 | degraded |
| `feedbackScreenshot` | user | 5 / 20 / 50 | degraded |
| `appleTokenLink` | user | 5 / 20 / 50 | degraded |
| `labelImageView` | user | 30 / 300 / — | degraded |
| `nutritionCandidates` | user | 30 / 300 / — | degraded |
| `accountExport` (**one at a time**, shared by web and mobile) | user | — / — / 5 | **closed** |
| `analyzeMeal` (typed meals + cheat mode; **one at a time**) | user | — / — / 30 | **closed** |
| `analyzeMealClarify` (a cheat-mode clarify answer, not one of the 30) | user | — / — / 30 | **closed** |
| `voice` (dictation, **one at a time**) | user | 5 / — / 30 | **closed** |
| `labelOcr` (**one at a time**) | user | 5 / 30 / 100 | **closed** |
| `relogCandidates` (**two at a time**) | user | 60 / 900 / 5000 | degraded |
| `relogWrite` (stage + instant save share it; **one at a time**) | user | 12 / 120 / 500 | degraded |
| `entitlementsReconcile` (**one at a time**) | user | 3 / 20 / 100 | degraded |
| `ogMacroCard` | user | 10 / 60 / 200 | degraded |
| `ocrGlobalDaily` | global | 60 / — / 5000 | **closed** |
| `pushGlobalHourly` | global | — / 20000 / — | degraded |
| `pushActorHourly` | user (actor) | — / 600 / — | degraded |

Shape of the numbers:

- **IP limits are deliberately generous.** CGNAT, campus NAT and corporate
  egress put thousands of unrelated people behind one address. A tight IP limit
  locks a university out long before it inconveniences a botnet.
- **`account` / `recipient` limits are the strict ones.** They are keyed on the
  thing being attacked — the mailbox being bombed, the account being
  brute-forced — so rotating source addresses does not escape them.
- **`global` budgets are the botnet backstop**, capping total spend even when
  no individual key looks abusive.
- **`memory` policies carry a `perMinute` and nothing else**, per instance. The
  per-instance bucket is a rate, not a quota: it has no calendar window to hang
  an hour or a day budget on, so declaring one would be a ceiling nothing
  enforces. The `RateLimitPolicy` type rejects it outright.

When a caller applies several policies to one request, the order is
`ip/user → global → account/recipient`: the caller's own budget must admit it
before budgets shared with other principals are charged. A block short-circuits;
earlier consumes are not refunded. On gated auth requests, the Turnstile verdict
also precedes shared budgets, after the IP policy. Missing IPs skip only that
policy, keeping the global backstop. The generic multi-key consumer uses the
same caller-first order (`ip → user → global → account → recipient`).

## One at a time: slots and leases

A policy with `concurrency: { limit, ttlSeconds, retryAfterSeconds }` also
holds a **slot** on the key's counter row (`slot_expiries`, one expiry per
holder).
It is taken with `acquireRateLimit(policy, key)` — or `withRateLimit`, which
releases on every exit — in the same `rate_limit_consume` call that counts the
windows, and freed by the returned lease's `release()` (`rate_limit_release`).
`assertRateLimit` refuses such a policy outright: counting its windows alone
would leave the slot unenforced while the registry says it is.

- **A crashed request frees its slot on its own.** Its entry reads as free
  once its own expiry passes (`ttlSeconds`). No reaper, no stale-counter
  reset. Each holder has its own expiry: later requests never extend a leaked
  one (they used to, with one shared expiry, and a person who kept retrying
  stayed refused — the Oct 2026 relog lockout).
- **Each lifetime is sized to its request**: just past the longest the
  request can run, because the lifetime is also how long a lost release
  refuses its holder. Meal analysis 90 s (the route's 60 s `maxDuration` and
  Cloud Run's 60 s timeout); label OCR 90 s (the slot covers the upload
  read, which has a size cap but no deadline, so Cloud Run's 60 s timeout is
  its bound); relog search 20 s and relog writes 30 s (queries
  of milliseconds, plus up to 10 s waiting for a pooled connection);
  entitlement reconcile 30 s (an 8 s RevenueCat call); account export 600 s
  (28 sequential reads, each with a 15 s statement timeout, plus headroom for
  acquiring the shared connection and assembling the document). Raising a request's
  deadline means raising its lifetime. `slot-lifetimes.test.ts` imports the
  OCR, RevenueCat and DB connect deadlines, so raising one of those fails it;
  analyze-meal's 60 s `maxDuration` must stay a literal in the route (Next
  reads it statically), so the test restates it and cannot catch a change.
- **A held slot answers with the policy's `retryAfterSeconds`** (15 s for a
  meal), not the slot's remaining lifetime: a request normally frees its slot
  long before the crash bound.
- **A window outranks the slot** in the refusal reason: waiting for the slot is
  pointless while a window is out.
- **`degraded` policies hold no slot while the database is down** — they fall
  back to the per-instance bucket like any degraded policy. `closed` policies
  answer 503.
- `release()` never throws and runs once; a failed release leaves the slot to
  its lifetime. It is awaited for up to 2 s and **never cancelled**: the
  consume cancels at its 400 ms deadline so an abandoned call charges nothing,
  but a cancelled release would keep its holder refused for the slot's whole
  lifetime, while a release that lands late still frees the slot.

**Meal analysis (`analyzeMeal`): 30 a UTC day per person, one at a time.** No
minute or hour window — logging a day's meals in one sitting is normal, and the
slot already caps one account at one analysis running. Premium gets the same
30. The day cap, the slot and the AI spend brake are checked in **one** call
(`createAiSpend('meal', { rateLimit })` → `acquireSpendLease`), and freed and
settled in one call when the stream closes or the client aborts.

- A **cheat-mode clarify answer** (`mode: 'cheat'` + `clarifyAnswer`) is the
  reply to the estimator's question, not a new meal: it takes the slot but is
  not one of the 30. It counts against `analyzeMealClarify` instead, because
  nothing ties the field to a question that was asked — without its own cap,
  sending it on every request would escape the meal cap. A typed meal carrying
  `clarifyAnswer` still counts as one of the 30.
- **App Review accounts** (`BILLING_SANDBOX_USER_IDS`) take the slot but are
  never counted against the day cap, the clarify cap or the brake.
- Every refusal is the **429 `RATE_LIMITED`** + `Retry-After` the apps already
  parse, worded for what refused (`errors.analysisDailyLimit`,
  `errors.analysisInFlight`, `errors.aiPaused`, else `errors.rateLimited`).
  Only an exhausted personal meal allowance adds `error.reason` set to
  `daily_limit` to the response. Logging uses this field to offer manual
  entry or keep the note. Clarification limits, concurrent requests and
  the service spending cap omit it, so clients never need to match translated
  messages to decide whether to open the dialog.

## Wired surfaces (PR 2)

Which routes actually call the limiter, what they key on, and — the part that
is easy to get wrong — **what a refusal looks like to the client that made it**.

| Route | Class / condition | Policies, in order | Keys | Refusal envelope |
|---|---|---|---|---|
| `POST /api/supabase-proxy/auth/v1/{signup,recover,otp,magiclink,resend}`, `PUT\|POST .../user` with an `email` **or `phone`** | `email` | `authEmailIp` → Turnstile where gated → `authGlobal` → `authEmailRecipient` | `ip`, `global:'auth'`, `recipient` (canonical target — see "What a target key is") | GoTrue: `{code:429, error_code:'over_request_rate_limit', msg}` + `Retry-After` |
| `GET\|POST .../reauthenticate` (sends a nonce by mail/SMS — an `email` op on BOTH verbs) | `email` | `authEmailIp` → `authGlobal` | `ip`, `global:'auth'` (no account key — the bearer token is unverified here) | same |
| `POST .../token?grant_type=password\|pkce\|id_token`, `POST .../verify`, `POST .../factors/{id}/{verify,challenge}` | `login` | `authLoginIp` → `authGlobal` → `authLoginAccount` | `ip`, `global:'auth'`, `account` (canonical target account) | same |
| `POST .../token?grant_type=refresh_token` | `refresh` | `authRefresh` → `authRefreshGlobal` | `ip`, `global:'auth:refresh'` | **503** `{code:503, error_code:'service_unavailable', msg}` + `Retry-After` — see "Why a refusal on refresh is a 503" |
| everything else under `auth/v1/` (`GET /user`, `logout`, `settings`, `authorize`, `callback`, unknown paths) | `other` | `authOther` | `ip` only | 429, as above |
| `auth/v1/admin/*` and `auth/v1/invite` (any letter case), and any path that fails canonicalization (see below) | — | none (never forwarded) | — | `404 {"error":"Not found"}` — admin and invite are service-key surfaces no client of this proxy holds a key for |
| `POST /api/v1/waitlist` | — | `waitlistSignupIp` → `waitlistGlobal` → `waitlistSignupRecipient` (skip IP only when null) | `ip`, `global:'waitlist'`, canonical `recipient` | IP / global: app envelope `{error:{code:'RATE_LIMITED',…}}` + `Retry-After`. Recipient: the normal `{ok:true}` after the signup floor, with nothing stored or sent (the refusal is about one address, so it answers like a signup) |
| `GET /api/v1/waitlist/confirm` | — | `waitlistConfirmIp` → `waitlistGlobal` (global-only with a null IP) | `ip`, `global:'waitlist-confirm'` | same |
| `GET /api/healthz` | — | `healthzIp` | `ip` | same (never health JSON — a throttled probe learned nothing about the service) |
| `POST /api/csp-report` | — | `cspReportIp` (skipped when the IP is null) | `ip` | app envelope + `Retry-After`; browsers ignore it. Memory-only: a violation report never costs a DB round trip |

**Turnstile runs alongside these limits** on the email-sending POSTs
(`_lib/captcha-gate.ts`, staged by `TURNSTILE_MODE` — `docs/AUTH_SECURITY.md`).
A request that owes a token and has none is refused (`400 captcha_failed`)
before any limiter round trip; a token is checked with Cloudflare only after
the IP policy passes, before global and recipient budgets. Enforced invalid
tokens return `400 captcha_failed` without charging shared counters; IP refusals
make no siteverify call. Cloudflare unreachable while enforcing → `503`
(retryable), also without shared charges. Monitor mode still charges shared
budgets because it admits the request. The password grant and `/verify` are
never gated.

Classification lives in `app/api/supabase-proxy/_lib/auth-path-policy.ts` and is
covered by an exhaustive test table; body reading in `_lib/auth-body.ts`, target
extraction in `_lib/auth-target.ts`, enforcement order in `_lib/enforce-limits.ts`,
and the whole pre-forward sequence in `_lib/guard-auth-request.ts`.

**Before any of that, the path is canonicalized** (`_lib/canonical-auth-path.ts`,
KALLO-11). Each catch-all segment, as Next decoded it once, must match
`^[A-Za-z0-9._~-]+$` and not be all dots; the first two must be exactly `auth`
and `v1`. Anything else — a leftover `%` (double encoding), `;`, `\`, an empty
segment, whitespace or a control byte — is the same generic 404, with no limiter
call and no upstream fetch. The upstream URL is then rebuilt from those segments
rather than resolved from the caller's string, and the resolved origin and
pathname are re-checked as a second layer. On the way back, a `Location` header
is rewritten by `_lib/upstream-location.ts`: Supabase `auth/v1` targets move onto
`/api/supabase-proxy/…`, other Supabase paths and `*.run.app` hosts are refused
(a redirect becomes `502 {"error":"upstream_redirect_refused"}`), and external
targets such as `accounts.google.com` pass through untouched.

### What a target key is, and why a request without one is refused

The `recipient` / `account` budgets are the only controls an attacker cannot
escape by rotating source addresses, so the value they key on has to match what
GOTRUE will act on — not what our own clients happen to send:

- **Case-insensitive field lookup.** GoTrue is Go, and `encoding/json` binds
  struct fields case-insensitively. `{"Email":…}` and `{"EMAIL":…}` mail the
  same stranger `{"email":…}` does; an exact-key lookup returned "no recipient"
  and skipped the mail-bombing budget entirely.
- **Form encoding too.** `ParseForm` accepts
  `application/x-www-form-urlencoded`, so the same request re-encoded slipped
  past a JSON-only reader. The parser is chosen by trying JSON then form —
  never from `content-type`, which the attacker also writes.
- **Plus-addressing and Gmail dots are collapsed on known-alias domains**
  (`canonicalizeEmailForKey` in `lib/core/text/email.ts`):
  `victim+1@gmail.com` … `victim+9999@gmail.com` are one mailbox and must be one
  counter. Both collapses are applied to `gmail.com` / `googlemail.com` only,
  because on an arbitrary domain the operator is free to provision `a@d.com` and
  `a+x@d.com` as SEPARATE mailboxes — collapsing them would let a flood at one
  exhaust the other's budget. **For the key only** — the address forwarded
  upstream is always the one the caller typed.
- **Phones are keyed as `phone:<digits>`**, matching GoTrue's own
  `formatPhoneNumber` (which strips every non-digit), and namespaced so a phone
  can never share a counter with an email.
- **Length is a CAP, not a filter.** An over-long value is truncated onto a
  (shared, therefore stricter) key at 320 chars. Dropping it was a bypass: a
  255-character address became "no target".
- **`requiresTarget` fails closed.** Mail-sending ops and the password grant are
  refused locally with `400 {"error_code":"validation_failed"}` when no email or
  phone can be extracted — forwarding an unkeyed `signup`/`recover` is exactly
  the mail bomb the recipient budget exists to stop. `/verify` (a `token_hash`
  link names nobody), `/reauthenticate`, the PKCE/id_token grants and MFA are
  deliberately exempt.
- **A refresh must be JSON with a plausible `refresh_token`** (non-empty string,
  ≤ 2048 chars) or it is refused the same way. That also removes a grant
  confusion: Go's `ParseForm` merges the body into `r.Form` with the body taking
  precedence over the query string, so a form-encoded `grant_type=password`
  body sent to `?grant_type=refresh_token` would be a password grant upstream
  and a cheap memory-bucket `refresh` to us.

### Why a refusal on refresh is a 503

`POST /token?grant_type=refresh_token` is the one request where "slow down"
cannot be spoken as 429. supabase-js's `_callRefreshToken` and
supabase-flutter's gotrue both call `_removeSession()` on any **non-retryable**
error, and only auth-js's `NETWORK_ERROR_CODES` (502, 503, 504, 520-524, 530)
are retryable. A local 429 on refresh is therefore a forced sign-out of a user
whose only crime was a shared IP.

So a limiter block on `op === 'refresh'` answers **503 + `Retry-After`**
(`limiterUnavailableResponse`): the client backs off and keeps the session.
`handleError` short-circuits on the status before reading the body, so on this
path supabase-js never parses `error_code`/`msg` at all — the status is the
whole message. Everything else keeps its 429.

### Why the auth proxy speaks GoTrue's dialect

supabase-js and supabase-flutter do not know they are talking to a proxy. Both
feed every non-2xx response to gotrue's error handler, which reads the code
from `error_code` (the numeric HTTP status sits in `code`, failing its
string check) and the message from `msg`. Answering in **our** envelope would
surface as the generic "something went wrong" line in both apps — the wrong
copy for the one failure a user most needs to understand. `over_request_rate_limit`
is the code the clients map to their localized "too many attempts" string —
supabase-flutter has since launch (`auth_form_controller.dart`), and the web
forms were taught to (`lib/infra/auth/rate-limited.ts`, read by
`emailCodeErrorKey` in `lib/infra/auth/email-code.ts` for the email-code forms,
copy at `auth.emailCode.errors.rateLimited` in both locales). Speaking the dialect is what makes the right copy POSSIBLE on
each client; it does not by itself make it correct there. Builder + test:
`_lib/gotrue-error.ts`.

### Guard rails at these call sites

- **A policy is never applied with zero keys.** `getRequestIp` returns `null`
  in production whenever `cf-connecting-ip` is absent, so every per-IP policy is
  called under `if (ip)`. A call that resolves no key counts nothing and throws
  `RateLimitPolicyMisuseError` outside production.
- **A `null` IP is not unlimited** on the auth proxy: email/login still pay
  `authGlobal`, and refresh still pays `authRefreshGlobal`. Only the per-IP
  policy is skipped. `other` has no shared policy, so without an IP there is
  genuinely nothing to enforce.
- **The waitlist has an app-wide backstop, not only a per-IP one.**
  `waitlistGlobal` (30/min, 300/hr) runs after the per-IP policy admits the
  signup or confirm; requests refused per IP leave the shared counter unchanged.
  With no usable IP signup still pays global then recipient; confirm pays global
  alone. Signup's `waitlistSignupRecipient` counts the canonical mailbox on
  every attempt, regardless of membership or whether mail is sent. Gmail dot
  and plus spellings share a budget; other domains retain distinct plus
  addresses. The domain takes the same canonical advisory lock and checks
  recent confirmation rows through `canonicalizeEmailForKey` to enforce the
  rolling five-minute send gap across Gmail aliases without a migration.
  The recipient policy adds a five-attempt UTC daily cap; like other degraded
  policies its outage fallback is per instance, while the domain cooldown
  remains transactional. An exhausted global budget
  may still leave the caller's earlier IP charge spent; that affects only that
  caller. Signup and confirm key it on distinct values
  (`waitlist` / `waitlist-confirm`), so each gets its own counter under the same
  ceiling. A null IP in production means the request did not come through
  Cloudflare (something already holding the origin secret); the global cap makes
  that a bounded edge rather than a hole.

  Membership does not change the signup response: new, pending, cooling-down
  and confirmed addresses all complete at a 4.5-second minimum measured from
  the domain call, covering the 4-second send deadline plus transaction
  headroom. Work that exceeds that headroom can still exceed the floor.
  Confirmation sends stay inside the request for Cloud Run; a send failure
  clears `confirmationSentAt` where possible, logs and reports the error, and
  still returns `{ok:true}`. Retry attempts still pay the same recipient budget.
- **`other` skips every DB policy**; `refresh` carries `authRefreshGlobal`
  instead of `authGlobal`. `authRefresh` is per-IP and per-instance, so a botnet
  replaying stolen refresh tokens from a million addresses looks like a million
  ordinary phones to it and is visible only in a total. That backstop costs one
  database round trip on the path that keeps every signed-in user signed in —
  the exact cost the memory-only design of `authRefresh` was meant to avoid —
  and it is accepted deliberately: one shared counter row, `degraded` so a
  limiter outage never blocks refresh, sized far above anything the real fleet
  produces. `authRefresh` itself is loose (600/min per instance) because it is a
  flood breaker, not a quota: one carrier-NAT address fronts thousands of
  phones, and a refusal there is a sign-out risk rather than a delay.

### Bodies are bounded before they are buffered

`lib/infra/http/bounded-body.ts` — `content-length` prefilter plus a streaming
cap, so a lying or absent header buys nothing. `readBoundedJson` layers
`JSON.parse` on top; a body that is not valid JSON is **400
`VALIDATION_FAILED`**, never the bare `SyntaxError` that used to reach
`serializeError` as a retryable 500 (KALLO-08). Over the cap is **413
`PAYLOAD_TOO_LARGE`**, not 400, and not retryable: the same bytes will be
refused again.

`readJsonBody` (`lib/api/auth.ts`) is `readBoundedJson` with a default
`DEFAULT_JSON_BODY_MAX_BYTES` (64 KB) cap, and is how every protected `/api/v1`
JSON route reads its body. Those routes authenticate (`requireAuthAndProfile` /
`requireUserId`) BEFORE calling it, so an anonymous caller gets a 401 without
the server reading or parsing a byte. `handleRouteError` also maps any stray
`SyntaxError` to 400, as a safety net for code that parses on its own.

| Reader | Cap | Refusal |
|---|---|---|
| `/api/supabase-proxy/auth/v1/*` | 64 KB | GoTrue `{code:413, error_code:'payload_too_large', msg}` |
| `POST /api/v1/waitlist` | 8 KB, read before the limiters (an in-memory refusal is cheaper than a limiter round trip) | app envelope, via `handleRouteError` |
| `POST /api/csp-report` | 32 KB | app envelope, via `handleRouteError` |
| Protected `/api/v1` JSON routes and `/api/analyze-meal`, via `readJsonBody` | 64 KB | app envelope, via `handleRouteError` / `serializeError` |
| `POST /api/v1/logging/voice` | `VOICE_BODY_BYTES` (640,000 PCM bytes, Base64 framing plus 512 bytes), 256 bytes for `DELETE` | app envelope via `handleRouteError` |
| `POST /api/v1/nutrition-label/scan` | `ceil(OCR_MAX_IMAGE_BYTES × 4/3) + 4 KB` (base64 inflation + JSON framing), derived from the image cap so the two cannot drift | app envelope, via `mapNutritionLabelError`'s pass-through → `handleRouteError` |
| RevenueCat + Supabase auth-hook webhooks | unchanged | `readBoundedWebhookBody`, now a thin adapter over the same reader, still throwing `WebhookPayloadTooLargeError` so each handler answers in its provider's shape |

### Upstream sees one IP, and that — not `authGlobal` — is the real ceiling

The proxy does **not** forward `X-Forwarded-For`. Supabase honours a
caller-supplied client address only via `Sb-Forwarded-For` presented with a
secret API key this layer does not hold, so every proxied user already shares
one bucket in Supabase's per-IP auth limits: this service's Cloud Run egress
address. Sending a header upstream ignores would only look like a fix.

Be precise about what follows from that, because the comfortable version is
wrong. **Supabase's per-IP auth limits are the app's real auth ceiling**, and
they apply to the entire user base at once:

| Supabase limit (`supabase/config.toml`) | Value | Applies to |
|---|---|---|
| `sign_in_sign_ups` | 30 / 5 min **per IP** | every proxied sign-in and sign-up, together |
| `token_verifications` | 30 / 5 min **per IP** | every OTP / magic-link verification, together |
| `token_refresh` | 150 / 5 min **per IP** | every session refresh, together |

**Email sign-in is code-only now, which spends both buckets.** Every email
sign-in is one `/otp` (`sign_in_sign_ups`) plus at least one `/verify`
(`token_verifications`), and resends and wrong codes count too. At the
defaults, about 30 people signing in within five minutes would lock the whole
app out. **Raise both in the dashboard before code-only sign-in is deployed**
(`docs/PROD_DOMAIN_SETUP.md` §8); the structural fix can follow.

The hosted project's dashboard values are what actually run — `config.toml` is
the local-dev source and the documented default shape, not the deployed
setting. `authGlobal` is **not** sized against these and cannot be: it is a
botnet backstop that caps total spend when no individual key looks abusive, and
it is not a fairness mechanism between our users. Raising the dashboard limits
is an ops action, tracked in `docs/PROD_DOMAIN_SETUP.md` along with the
structural fix (a `Sb-Forwarded-For` + secret-key proxy redesign).

## Wired surfaces (PR 3 — authenticated surfaces)

The authenticated routes an attacker reaches only *after* signing in: spend
(OCR), the push fan-out, and a few per-user reads/writes. All are user-keyed
except invite lookup (IP) and the two global budgets.

| Route / action | Policies | Key | Refusal, and what the client sees |
|---|---|---|---|
| `GET /api/v1/account` + `exportMyDataAction` | `accountExport` (5 per UTC day, one in flight) | `user` | Route → **429** `RATE_LIMITED` + `Retry-After` (5 s for an in-flight export, otherwise time until UTC midnight). The direct web action returns the same error envelope and `retryAfterSeconds`; both clients show localized export retry copy. Limiter unavailable → **503**, no export starts. `DELETE` on this route remains a separate erasure action. |
| `POST /api/v1/logging/voice` | `voice` and spend brake before reading audio, 90 s lease, 15 s provider deadline | `user` | **429** on limit, **503** on limiter failure. No paid call for malformed or silent audio. Access checks and sample deletion never consume the allowance. |
| `POST /api/v1/nutrition-label/scan` + `scanNutritionLabelAction` (via `withOcrGuard`) | `labelOcr` (5/min, 30/hr, 100/day, one at a time) **then**, immediately before the Gemini call, `ocrGlobalDaily` and the AI spend brake | `user`, then `global:'ocr'` | Per-user/concurrency block → **429** + `Retry-After`, and it spends nothing app-wide. Global budget exhausted → **429**; its limiter down (fail-closed) → **503** `RATE_LIMITER_UNAVAILABLE` + `Retry-After: 10`. An oversized body → **413** `PAYLOAD_TOO_LARGE`. All pass through `mapNutritionLabelError` untouched; the web action folds them to the `rate_limited` / `server_error` codes. |
| `sendChatGroupMessage` (`POST /api/v1/chat-groups/{groupId}/messages`) | `chatMessageSend`, charged before any database read | `user` (actor) | Route → **429** + `Retry-After` via `handleRouteError`. Placed after `requireGroupAccess` it bounded neither the membership lookup nor the circle-quota read, so bogus group ids drove unlimited reads on a two-connection pool. |
| `createShareReplyAction` (`POST /api/v1/groups/shares/reply`) | `shareReply` | `user` (actor) | same |
| `toggleShareReactionAction` (`POST /api/v1/groups/shares/reaction`) | `shareReaction` | `user` (actor) | same |
| `POST /api/v1/groups/friends/requests` | `friendRequest` | `user` (actor) | **429** + `Retry-After`, charged after authentication and before reading the request body. |
| `POST /api/v1/groups/friends/block`, `POST /api/v1/groups/friends/unblock` | `friendBlock` (one shared budget) | `user` (actor) | **429** + `Retry-After`, charged after auth and before the body is read. |
| `POST /api/v1/reports` | `contentReport` | `user` (reporter) | **429** + `Retry-After`, charged after auth and before the body is read — it bounds the admin email each accepted report sends. |
| Push fan-out — inside `sendNotificationPush` (including chat) | `pushActorHourly` **before** `pushGlobalHourly`, only after building a non-empty fan-out | `user:payload.actor.id`, then `global:'push'` | **Skip, not block.** An exhausted actor skips only their push and never charges the shared counter. Both budgets count one non-empty fan-out, not each device; the committed user action remains successful. Both blocks record limiter events and are caught locally, with skip logs throttled to one per 30 s per instance. Chat uses the sender; friend acceptance, shares, invites, reactions, replies and group changes use the user who acted. All current remote push producers have an actor; future system pushes without one must keep the global guard without assigning a recipient as actor. |
| `searchBarcodeAction` + `GET /api/v1/barcode/search` | `barcodeSearch` | `user` | Route → **429** + `Retry-After`. Web action → typed `{success:false, code:'rate_limited'}`. |
| `GET /api/v1/barcode/image/{code}` | `barcodeImageIp` | `ip` (skipped when null) | **429** + `Retry-After`, before the product lookup. Anonymous because `<img>` and Flutter's image cache send no bearer token; it only serves photos of barcodes already in the store, so a null IP admits. |
| `POST /api/v1/feedback/screenshot` | `feedbackScreenshot` | `user` | **429** + `Retry-After`. Auth runs FIRST and the guard before `formData()`, so an anonymous or throttled caller never makes the server buffer the multipart body — the route previously read it before asking who was calling. A missing / non-numeric / oversized `Content-Length` is a 400 `VALIDATION_FAILED`, also pre-buffer. |
| `POST /api/v1/auth/apple/token` | `appleTokenLink` | `user` | **429** + `Retry-After`, charged after auth and before the body is read or Apple is called. The iOS client fires this once per Apple sign-in and ignores the outcome, so a refusal never affects sign-in. |
| `POST /api/v1/groups/profile/avatar` | `avatarUpload` | `user` | **429** + `Retry-After` (via `serializeError`), before the body is buffered. |
| `POST /api/v1/chat-groups/{groupId}/link` | `groupLinkManage` | `user` (actor) | **429** + `Retry-After`. Creating and disabling share a budget. |
| `POST /api/v1/invites/{ref}/accept` | `inviteAccept` | `user` (actor) | **429** + `Retry-After`, charged after sign-in. |
| `GET /api/v1/invites/{ref}`, `GET /api/og/invite/{ref}`, `GET /api/v1/groups/invite/{slug}` | `inviteLookupIp` | `ip` (skipped when null) | **429** + `Retry-After`. Anonymous viewers are allowed, so a null IP admits. This only slows a flood. What keeps a code from being guessed is its 48 bits over a seven-day life ([ADR 0050](adr/0050-one-short-link-for-every-invitation.md)). |
| `GET /auth/verify`, `GET /auth/callback` | `authLinkIp` | `ip` (skipped when null) | **A redirect, never JSON.** Both are browser navigations, so a block lands on the same `?error=verify_failed` / `?error=oauth_exchange` screen a failed verify or exchange already produces. |
| `getFoodSourceCandidates` (`POST /api/v1/nutrition/candidates`) | `nutritionCandidates` | `user` | **429** + `Retry-After`. Guarded in the action, not the route: the web calls it directly as a Server Action. |
| `DELETE /api/v1/groups/profile/avatar` | `avatarUpload` | `user` | **429** + `Retry-After`. The same policy the POST carries: a delete still writes storage and the profile row. |
| `GET /api/v1/nutrition-label/images/{imageId}` | `labelImageView` | `user` | **429** + `Retry-After`, charged right after auth and before the row read and the Storage signing request. |

### The server-action 429 contract

`serializeError` only runs at the *route* edge, so a `RateLimitedError` thrown
inside a Server Action does not become an HTTP 429 on its own. What the web
caller actually receives depends on how it reaches the action:

- **Account export.** `exportMyDataAction` holds its lease with `withRateLimit`,
  releasing in `finally` on success or failure. Admitted attempts count toward
  the day even if a read fails; refused concurrent calls do not. On a throttle,
  it returns `{error, retryAfterSeconds}` so production's Server Action error
  redaction cannot hide the reason. The REST route maps this to the standard
  429 envelope and header; the web shows `settings.account.exportRateLimited`
  without downloading an error as JSON. Flutter reads the same code from the
  route and shows the same localized copy. Other failures keep the existing
  generic export error.

  The builder uses the existing DB client, one read-only `repeatable read`
  transaction, and sequential reads (one outstanding query). `SET LOCAL
  statement_timeout = '15s'` leaves room for a complete history read while
  stopping any single slow statement; it is per statement, not a total export
  deadline. The local setting expires with the transaction, including rollback.
  A failed read aborts the entire export; no rows are truncated and no partial
  document is returned. JSON assembly/serialization still happens in memory;
  this change does not impose a byte cap or introduce streaming. Production
  uses the transaction pooler and an 8-connection instance pool (local default:
  2); the transaction stays on one connection in both environments. This path
  has not been exercised against the production pooler as part of this change.

- **Reply / reaction / chat.** The web does NOT call these actions directly. It
  goes through `lib/domain/social/circle-client.ts`, which `fetch`es the REST
  routes; the route's `handleRouteError` → `serializeError` produces the 429 +
  `Retry-After`, and `client-fetch.ts` reads it back as an `ApiError` the
  TanStack `onError` turns into a toast. The thrown error surfaces correctly on
  both the Flutter (route) and web (route-via-fetch) paths — no typed result is
  needed, and adding one to the action would be dead code.
- **Barcode.** The web calls `searchBarcodeAction` DIRECTLY as a Server Action
  (`components/logging/input/scan/use-lookup.ts`). A thrown error there is caught by the
  action and returned as `{success:false, code}` — before this change a limiter
  block folded to `code:'server_error'`, a generic error with no `Retry-After`.
  So barcode grew a `rate_limited` code (`BarcodeErrorCode`), which the dialog
  maps to the "scanner is busy" copy, plus a `retryAfterSeconds` field — an
  action has no response headers, so `Retry-After` has nowhere else to go. The
  Flutter route path keeps its 429.
- **OCR.** `scanNutritionLabelAction` already returns a `rate_limited` code (via
  `scanErrorCode`), so its web path needed nothing new.

### Where the OCR guard charges what, and why the order changed

`withOcrGuard` used to consume `ocrGlobalDaily` FIRST, before the per-user
check. The global daily counter is never refunded, so a request the per-user
guard was about to refuse still burned one unit of the app-wide 5000/day
budget: **one trial account posting 5000 empty bodies took label scanning away
from every user for the rest of the UTC day.** The order is now

1. `labelOcr` via `acquireRateLimit` — the per-user windows and the single
   slot. A block throws the 429 and consumes nothing app-wide; like every
   refusal it is a `rate_limit_events` row.
2. `work`, running INSIDE that slot: the bounded body read, the schema, and the
   `sharp` decode. All of it is metered by the per-user windows and the slot,
   which is the reason the slot wraps it rather than only the provider call.
3. `chargeGlobal()` — handed to `work` and called immediately before the Gemini
   request, so the app-wide budget counts provider calls and nothing else.
4. The slot is released in an outer `finally` on **every** exit — validation
   throw, global 429/503, work failure, success — and the release never
   throws, so a failed release can never turn an already-paid-for result into
   a client error.

`ocrGlobalDaily` also carries a `perMinute` now. A policy that declares only
`perDay` gets no per-instance bucket in front of it (`burstConfig` reads
`perMinute`), so every request in a flood reached Postgres — on the one policy
whose DB failure is a 503 for everybody. 60/min is far above real OCR traffic
and caps what one instance can push at the limiter.

## The AI spend brake

A **$50 per UTC day** ceiling on what the whole app spends on AI, across every
paid path. The owner set it for launch on 2026-12-24; it was $10. A meal costs
about $0.010 on the single call and $0.005 on the grounded pipeline, so $50 is
roughly 4,900 to 10,000 meals. A busy day can reach it, not only an attack or a
bug; when it does, every AI call is refused until the next UTC day. The owner is
warned at 50% and 80% and alerted when it trips. Code: `lib/infra/rate-limit/limiter/lease/`
(`acquireSpendLease`, limits in `spend-limits.ts`) and `lib/ai/cost/ai-spend.ts`
(`createAiSpend`). SQL: the 11-argument `rate_limit_consume`,
`rate_limit_release`, table `ai_spend_days` (`docs/DATABASE.md`).

**Reserve, run metered, settle.** Before a call, `rate_limit_consume` books the
kind's estimate against the day's spend, refusing if the booking would cross
the limit. The work then runs inside an `AsyncLocalStorage` meter
(`lib/ai/cost/spend-meter.ts`) that the provider layer feeds on **every** model
attempt — Gemini streaming and non-streaming, Claude, retries, Claude's Gemini
fallback — so no pipeline stage can spend money the brake does not see. When the
work ends, `rate_limit_release` swaps the estimate for the metered cost.

| Kind | Path | Reserved | Settled by |
|---|---|---|---|
| `meal` | `POST /api/analyze-meal` (typed meals, cheat mode; dish rescue and chunked Call 2 run inside it) | $0.03 | the stream's guard release (close or client abort) |
| `voice` | `POST /api/v1/logging/voice` after Premium and AI consent checks | $0.005 | route `finally`, using Vertex usage or the estimate for an unpriced attempt |
| `labelOcr` | `withOcrGuard` (REST scan + web action), reserved inside `chargeGlobal` right before the provider call | $0.02 | `withOcrGuard`'s `finally` |

Rules that keep the count honest:

- **An attempt that cannot be priced keeps the whole estimate counted** (no
  usage reported, or a model missing from `lib/ai/cost/pricing.ts`). A call
  that dies before settling also keeps its estimate. Both err toward stopping
  early, never late.
- **A cost that lands after the settle is added on its own.** A client abort
  settles the meal at once, but dish rescue can still finish a model call a few
  seconds later; the meter sends that cost as a separate positive delta.
- **Embeddings are not metered.** Query embeddings cost a fraction of a cent
  per thousand meals and do not go through the attempt hooks.
- **The day is the reservation's UTC day**, returned by the SQL, so a call
  straddling midnight settles where it reserved.

**What callers see.** A tripped brake is the same **429 `RATE_LIMITED`** every
other limit uses, with `Retry-After` set to the next UTC midnight — so the iOS
build in review and every older client handle it with no change. Only the
message differs: analyze-meal sends `errors.aiPaused` in the request's locale
("AI logging is paused for everyone until tomorrow. Barcode scans and
relogging still work." — scan-only and relog-only submits go through
`stageRelogAnalysisAction`, not the AI). OCR keeps its own client copy for
`RATE_LIMITED`. The brake
**fails closed**: when its row cannot be read within 2 s, the call is a **503
`RATE_LIMITER_UNAVAILABLE`** + `Retry-After: 10` — admitting would be spending
with no ceiling. (The deadline is longer than the counters' 400 ms because the
reservation waits on the same pool the analysis's own queries use.)

**Order.** On analyze-meal the brake is checked in the same call as the
user's day cap and slot: the brake row is locked and checked first, then the
user's counters, and the reservation is booked only when both admit — a
refusal of either writes nothing. On OCR the per-user slot and
`ocrGlobalDaily` come first and the brake reservation last.

**App Review accounts are never refused.** Users in `BILLING_SANDBOX_USER_IDS`
are booked with `enforce: false`: no check, but their real cost still counts
toward everyone else's limit.

**The alert.** The first refusal of a UTC day on each instance logs
`[ai-spend-brake] AI spend brake tripped …` and sends a Sentry exception with
the fingerprint `['ai-spend-brake', <day>]` — a new Sentry issue per day, so
the project's new-issue alert fires every time, not once ever. Every refusal is
also a `rate_limit_events` row (`route = 'ai:spend:<kind>'`, `reason =
'budget'`), and `ai_spend_days.first_blocked_at` records the first one.

**The warnings.** `warnOnSpendLevel` (`lease/spend-alerts.ts`) sends the same
kind of report, named `AiSpendWarning`, once the day's spend reaches 50% and
again at 80% (`aiSpendWarningPercents`). The fingerprint is
`['ai-spend-warning', <day>, <percent>]`, so each level is one new Sentry issue
a day. The spend is what the consume statement saw before its own reservation:
the subquery reads the statement's snapshot, so a warning can come one
reservation late. It includes the estimates of calls still running. A new
instance reports only the highest level already passed. App Review spend is
counted but never triggers a warning itself.

```sql
-- Today's spend, and whether the brake has tripped.
SELECT day, spent_micro_usd / 1e6 AS spent_usd, first_blocked_at
FROM public.ai_spend_days ORDER BY day DESC LIMIT 7;

-- Lift the brake for today (e.g. a false trip from a pricing bug).
UPDATE public.ai_spend_days SET spent_micro_usd = 0
WHERE day = (now() AT TIME ZONE 'UTC')::date;
```

The limit and the estimates are constants in `spend-limits.ts`, deliberately
not environment variables.

## Route inventory

`lib/api/route-inventory.ts` is the checked-in map of how every route handler in
`app/**` is protected — `[auth, bodyBound, rateLimit]`, plus `guardedIn` when
the guard lives in the action a route delegates to. `route-inventory.test.ts`
enforces it.

**It walks `app/**`, not `app/api/**`.** Keying on `app/api/` is what let six
handlers sit outside the map entirely — including `/auth/verify` and
`/auth/callback`, two anonymous endpoints that call GoTrue directly and had no
limit at all until `authLinkIp`.

What the test actually proves:

| Check | What fails it |
|---|---|
| Coverage | A `route.ts(x)` on disk with no entry, or an entry with no file. |
| `bodyBound: true` | The file reads a body (`req.json()`, `formData()`, `text()`, `arrayBuffer()`) with no cap in sight (`readBounded*`, `readJsonBody()`, or an explicit `content-length` guard). |
| `bodyBound: false` | The file DOES bound its body — the map claims a hole that is not there. |
| A named policy | Neither the route nor its `guardedIn` file both calls the limiter (`assertRateLimit(`, `consumeRateLimit(`, `acquireRateLimit(`, `withRateLimit(` or `createAiSpend(`) and names the policy in quotes. |

`auth` and `none-cheap` are **not** machine-verified, and cannot be: both are
judgements about who may call a route and what it costs. `none-cheap` means a
maintainer looked at the handler and decided it is a cheap read or mutation
that does not need a ceiling. Its value is the **review gate** — a reviewer
seeing `none-cheap` on a new route that fans out to a provider, scans a table
or spends model quota is supposed to push back — not a runtime guarantee.
`v1/nutrition/candidates` sat there wrongly (an unindexed sequential scan per
call) until this pass, which is exactly the failure mode the gate exists for.

The regex checks are heuristics on purpose. They catch the drift that actually
happened — a bound removed while the declaration stayed, a policy renamed out
of a route — and they cannot see a body read that a route delegates to a lib
(`webhooks/revenuecat` is bounded inside `lib/domain/billing/`, and declares
`true` honestly). A heuristic that fired on that would be turned off within a
month, which is worth less than one that never cries wolf.

## failMode: what happens when the limiter cannot answer

A consume is raced against `LIMITER_DB_TIMEOUT_MS` (default 400 ms). The pool
is 2 connections per instance, so a consume queues behind whatever else that
isolate is running; postgres.js `connect_timeout` bounds *establishing* a
connection, not waiting for one.

When the deadline wins, the query is **cancelled**, not merely abandoned
(`PendingQuery.cancel()`, which is why the consumer goes through
`db.$client.unsafe` rather than drizzle's `execute`). A query left in the
postgres.js queue would later take one of the two connections anyway and commit
a consume for a request that had already been refused — the counter would climb
for traffic nobody served. A queued query is dropped and rejected with SQLSTATE
57014 immediately; an in-flight one is cancelled over a separate socket, so this
works even when the pool is the exhausted resource.

| failMode | On DB error or timeout | Used by |
|---|---|---|
| `closed` | Throw `RateLimitUnavailableError` → **503 + `Retry-After: 10`** | AI spend paths and account exports (whose bulk-read admission bound must hold) |
| `degraded` | Fall back to a per-instance bucket at the policy's raw `perMinute` (no burst) and keep serving; result `source: 'degraded'` | Auth proxy, cheap IP routes, authenticated surfaces |
| `memory` | Never touches the DB at all; the bucket *is* the policy (`perMinute` only, per instance) | healthz, invite lookup, auth refresh |

**Fail-closed is reserved for spend and bulk exports.** AI spend policies
cannot admit unmetered provider calls. `accountExport` is the capacity
exception: degrading a per-day-only policy would admit bulk reads without
either its daily cap or its concurrency slot. It therefore refuses with 503
while the limiter cannot answer. Auth and lightweight read policies degrade;
`consume.test.ts` pins the complete `closed` set.

`pushActorHourly` and `pushGlobalHourly` are `degraded` and have no `perMinute`,
so during a limiter outage they admit. Push remains best-effort: an exhausted
budget skips delivery without failing the already-committed user's action.

Push registration retains the ten most recently registered/refreshed tokens per
user. POST serializes on a per-user transaction advisory lock, upserts the current
token, then deletes older registrations in the same transaction. A timestamp tie
keeps the current token first, then orders by id. The next registration also
trims pre-existing excess rows; no migration or bulk cleanup is needed.

## Keys and hashing

Kinds: `user`, `ip`, `account`, `recipient`, `global`.

- Values are HMAC-SHA256'd under `ANALYSIS_GUARD_HASH_SECRET` with payload
  `rl.v1:<kind>:<value>`, and stored as `v1:<hex>`. Nothing identifying reaches
  the database.
- Kinds are domain-separated: the same address as an `account` key and as a
  `recipient` key hash differently and cannot share a counter.
- `ip` is canonicalized before hashing; **IPv6 is aggregated to its /64
  prefix**. A residential IPv6 customer is handed a /64 (often a /56 or /48), so
  a per-address limit is no limit at all. IPv4-mapped addresses fold back to the
  IPv4 form — their /64 is a single constant, and aggregating them would
  collapse every mapped client onto one counter. The fold is detected on the
  *expanded* address, so every spelling behaves identically:
  `::ffff:1.2.3.4`, `::ffff:0102:0304`, `0:0:0:0:0:ffff:1.2.3.4` and the
  bracketed form all hash to the same key as `1.2.3.4`.
  `::ffff:0:1.2.3.4` is **not** mapped-v4 — that is the SIIT translation prefix
  `::ffff:0:0/96`, a different block, and it aggregates to its /64 like any
  other IPv6 address.
- `account` / `recipient` values are normalized (NFC, lowercased) **by the
  caller**; the limiter hashes them as given.
- An unparseable IP raises `RateLimitKeyError` and that key is **skipped**, not
  passed: the call's remaining keys (and the caller's other policies, in
  practice the global budget) still apply.
- If a call resolves **no** usable key at all — wrong `kind` for the policy, an
  empty value, or every key unparseable — then nothing was counted and the
  request was not limited. Outside production that throws
  `RateLimitPolicyMisuseError` (fail fast: a silently unenforced limiter reads
  as enforced in review). In production it admits, logs once per route per 30 s,
  and records an event with `reason = 'misuse'` and **`source = 'none'`** — never
  `'db'`, so an unenforced route cannot hide among the enforced ones.

### Where the IP comes from

`lib/infra/security/request-ip.ts`. In production (`ORIGIN_SHARED_SECRET` set,
so the origin lock is active and traffic arrives through Cloudflare) it returns
**`cf-connecting-ip` only**, and `null` when that header is absent. It never
falls back to `x-forwarded-for`: XFF is client-writable, and a limiter keyed on
a header the attacker chooses is not a limiter. Non-production falls back to
`x-forwarded-for[0]` then `x-real-ip` so local dev works.

### Key versioning and pepper rotation

The `v1:` prefix exists so a pepper rotation is an explicit migration and not a
silent global quota reset. To rotate:

1. Add the new pepper and bump the prefix constant in `key-hash.ts` to `v2`.
2. Deploy. New requests mint `v2:` rows; old `v1:` rows stop being read.
3. Do nothing else — `reap_rate_limit_counters()` removes the orphaned `v1:`
   rows within two days.

There is a window (one deploy) in which every key gets a fresh budget. Rotate
during low traffic, or accept it: the alternative is re-hashing rows you cannot
re-derive, because the pepper is the only thing that could.

## Operations

### Reset one key's quota

Counters are soft state; deleting a row is safe and takes effect immediately.

```sql
-- You need the hashed key. Recompute it with the same pepper:
--   printf 'rl.v1:ip:203.0.113.5' | openssl dgst -sha256 -hmac "$PEPPER" -r
DELETE FROM public.rate_limit_counters
WHERE key_hash = 'v1:<hex>' AND route = 'auth:email:ip';
```

To clear an entire route (e.g. after a bad limit ships):

```sql
DELETE FROM public.rate_limit_counters WHERE route = 'auth:email:ip';
```

The per-instance memory buckets cannot be cleared from SQL; they drain on their
own within a minute, or on the next deploy.

### Telemetry

Every block, and every fail-closed outage, is counted into `rate_limit_events`
(fire-and-forget — telemetry never fails a request).

**One row is an aggregate, not one block.** The writer coalesces identical
`(route, key_kind, key_hash, reason, source)` tuples in memory and flushes at
most 200 rows in a single `INSERT`, at most once every 5 s per instance. Writing
one row per blocked request turned the flood breaker into database write
amplification: the harder the flood, the more writes it generated into a LOGGED,
indexed table, on the same two-connection pool the limiter exists to protect.

Consequences for reading this table:

- **Count with `sum(hits)`, never `count(*)`.** `count(*)` counts flushes.
- `created_at` is the FIRST block in the aggregate, `last_seen_at` the most
  recent. A row spans the interval between them.
- The in-memory buffer holds 2000 distinct tuples per instance; past that,
  further *new* tuples in that window are dropped and logged (existing ones keep
  counting). A dropped-events log line means an attack with extreme key
  cardinality — the shape is still visible in what was kept.
- Up to one flush interval of events is lost if an instance dies. This is
  attack *visibility*, not billing.

```sql
-- 429 rate by route and reason over the last hour.
SELECT route, reason, source, sum(hits) AS blocks
FROM public.rate_limit_events
WHERE created_at > now() - interval '1 hour'
GROUP BY route, reason, source
ORDER BY blocks DESC;

-- Distinct keys hitting a route: a spike in cardinality is a distributed
-- attack; a spike in volume on FEW keys is one bad client.
SELECT route,
       count(DISTINCT key_hash) AS keys,
       sum(hits) AS blocks
FROM public.rate_limit_events
WHERE created_at > now() - interval '15 minutes'
GROUP BY route
ORDER BY keys DESC;

-- The worst offenders on one route (hashes only — join nothing, identify
-- nobody; use this to size limits, not to chase individuals).
SELECT key_kind, key_hash, sum(hits) AS blocks
FROM public.rate_limit_events
WHERE route = 'auth:email:recipient'
  AND created_at > now() - interval '24 hours'
GROUP BY key_kind, key_hash
ORDER BY blocks DESC
LIMIT 20;

-- Limiter outages, SPLIT BY CAUSE. `unavailable_timeout` means the DB deadline
-- fired: the pool is saturated and we are shedding — a capacity problem.
-- `unavailable_error` means the round trip failed outright: the database is
-- unreachable — an outage. Same 503 to the client, opposite response from you.
SELECT route, reason, sum(hits) AS blocks, max(last_seen_at) AS latest
FROM public.rate_limit_events
WHERE reason IN ('unavailable_timeout', 'unavailable_error')
  AND created_at > now() - interval '1 day'
GROUP BY route, reason;

-- Policies applied with no usable key: these requests were NOT limited.
-- Any row here is a bug at a call site, not an attack.
SELECT route, sum(hits) AS calls, max(last_seen_at) AS latest
FROM public.rate_limit_events
WHERE reason = 'misuse' AND created_at > now() - interval '7 days'
GROUP BY route;

-- Counter table growth (IPv6 /64 keys are the growth driver).
SELECT count(*), min(updated_at), max(updated_at)
FROM public.rate_limit_counters;
```

### Retention

Two nightly `pg_cron` jobs, installed by
`20260901194715_rate_limit_retention.sql`:

| Job | Function | Horizon |
|---|---|---|
| `reap-rate-limit-counters-daily` (03:53) | `reap_rate_limit_counters()` | `updated_at` older than 2 days, deleted in 50k batches |
| `reap-rate-limit-events-daily` (03:54) | `reap_rate_limit_events()` | `created_at` older than 30 days |

The same migration also reaped the legacy analysis guard's tables; those tables,
their reapers and `analysis_guard_events` were dropped by `20261025185300` +
`20261025185310` after the guard was merged into this limiter.

## Testing

`lib/infra/rate-limit/limiter/__tests__/rate-limit-consume.db.test.ts` pins the
SQL against a real Postgres; CI runs it in the `migrations` job through the
local transaction pooler, which is how production connects. Every case goes
through the pooler, including the two that switch role.

### Do not execute a denied function AS `anon` or `authenticated`

`supautils`, loaded by the Supabase Postgres image, decorates permission-denied
errors with a `GRANT … TO <role>` hint for the roles in its
`supautils.hint_roles` GUC (`anon, authenticated, service_role`). On supautils
3.2.0–3.2.1 — shipped by Postgres images before `17.6.1.155`, which older
local Supabase CLIs still install — the FUNCTION arm of that hint
dereferences a NULL relation name and **segfaults the backend**:

```
LOG:  server process (PID …) was terminated by signal 11: Segmentation fault
DETAIL:  Failed process was running: SELECT * FROM public.rate_limit_consume(…)
```

The postmaster then terminates every other backend (SQLSTATE `57P02`) and runs
crash recovery, so a single such call takes down everything else connected. It
is not the pooler (a plain `psql` on the direct port crashes identically), not
postgres.js, and not this function — any EXECUTE-denied function does it, while
denied tables, sequences and schemas are fine. The neighbouring
`GRANT <role> TO CURRENT_USER` crashes the same way; spell the grantee out by
name.

Two consequences:

- **In tests**, the "anon really cannot execute it" case runs as a throwaway
  role that INHERITS `anon` rather than as `anon` itself. An inheriting member
  holds exactly anon's privileges plus PUBLIC's and owns nothing, so both
  `REVOKE … FROM anon` and `REVOKE … FROM PUBLIC` still have to hold for the
  call to be refused — but the role is not in `hint_roles`, so the error
  arrives as a clean `42501`.
- **In production**, the same shape is reachable from the internet: `public` is
  a PostgREST-exposed schema, so `POST /rest/v1/rpc/rate_limit_consume` runs as
  `anon` and hits the identical denied-function path. Upstream fixed it in
  supautils 3.2.2 (supabase/supautils #196, #200, #214, #225); hosted projects
  on an image `17.6.1.155` or newer are not affected, and neither is CI.

## Known edges

- **The memory bucket is per-isolate.** A 20-instance fleet has 20 independent
  buckets, so the effective in-process burst ceiling is 20× the configured one.
  The DB layer is what actually holds; the bucket only exists to keep a flood
  off the connection pool.
- **`console.error` throttling is per-isolate too** (one line per route per
  30 s, per instance). During a real limiter outage expect up to one line per
  instance per window.
- **Counters are truncated by a crash.** See "soft state" above.
- **A blocked request costs one statement on the first key that refuses it**
  (the block is cheap, not free) — but its telemetry is amortised: identical
  blocks are coalesced in memory and flushed as one batched `INSERT` at most
  every 5 s, so a flood does not multiply into telemetry writes. A block caught
  by the memory prefilter costs no statement at all.
- **A `null` IP is not "unlimited".** It means that key is unavailable; the
  caller's other policies still apply. Any surface that relies on the IP key
  alone must also carry a global budget.
- **NAT64 traffic shares one bucket.** The well-known prefix `64:ff9b::/96`
  puts every IPv4 destination behind a single /64, so all NAT64 clients of one
  translator land on one `ip` counter. The IP limits are already sized for
  CGNAT-scale sharing, and the `account` / `recipient` keys are the controls
  that do not degrade under aggregation.
- **No secondary index on `rate_limit_counters`.** The only reader is the
  primary key; an `updated_at` index would be written on every consume purely
  to serve one nightly reaper, which is why the reaper batches instead.
- **The counters reaper is a FUNCTION, so it cannot `COMMIT` between batches.**
  The 50k batching bounds each *statement*, not the transaction. If the table
  ever outgrows one transaction, the fix is a `PROCEDURE` invoked with `CALL`,
  not a larger batch.
