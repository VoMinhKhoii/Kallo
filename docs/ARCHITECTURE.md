# Architecture — the module map

One line per folder, stating **the single concern it owns**. If you cannot state a folder's
concern in one line, it has more than one and needs splitting (AGENTS.md §5).

Read this before exploring the tree. It exists so an agent can locate the right folder without
grepping, and so a reviewer can tell at a glance when a change lands logic in the wrong layer.

**Status column:** `ok` = one concern, within limits · `split` = pending consolidation, more than
one concern or over the 10-entry cap · `exempt` = shape fixed by an external tool contract.

---

## Layers, top down

Dependencies point **downward only**. A violation of this ordering is an architecture bug, not a
style preference.

```
app/          routes and pages — orchestration only, no domain rules
components/   presentation — no data fetching, no domain math
hooks/        client state and queries — never imports from components/
lib/          domain, data, and infrastructure — imports from neither of the above
```

`bun check:conventions` holds the two lower layers to this: `lib/` importing `components/` or
`hooks/` fails `lib-import-ui`, and `hooks/` importing `components/` fails
`hooks-import-components`. The files frozen in `conventions-baseline.json` are the legacy
exceptions, to be moved. One of them is deliberate: `hooks/auth/use-google-identity.ts` reads
`useAuthDialog` from `components/auth/auth-provider.tsx`. That import is a hook consuming the React
context whose provider owns it, state depending on state and not on presentation, and the
context cannot move to `hooks/` without `hooks/` exporting a non-hook value.

---

## Rendering and caching

The optional web service worker stays off unless `NEXT_PUBLIC_ENABLE_SW` is
`true`. When a GET navigation fails, `public/sw.js` serves the cached
`public/offline.html` at the requested address. Its first path segment
selects English or Vietnamese, with the browser language as a fallback.
Try again reloads that address. The worker stores no meal drafts or writes.

`lib/seo/meal-data/download/` exports the committed food-page meal observations
as CSV and JSON at `/data/meal-calorie-variation.csv` and
`/data/meal-calorie-variation.json`. Both files contain both locale page sets;
filter by `locale` to reproduce one analysis page. They share the page's oil
checks and capture sources. A partial recapture dates the page by the newest
meal. Retained meals keep their original `capturedAt` on the variant so the page
and downloads can report both dates. On recapture, preserve the original article
date in `copy.publishedAt` so only `dateModified` advances in JSON-LD.
The JSON includes the method and caveats. Reuse is
licensed under CC BY 4.0 with credit to Kallo. These locale-free routes bypass
locale rewriting and session refresh, retain the origin lock, and are listed
in `/llms.txt`, not the sitemap.

The locale root loads only Be Vietnam Pro and Lora, including Vietnamese
subsets. The composer and its mention overlay use the same Be Vietnam Pro
sans token to keep their text aligned. Code and numeric monospace use the
device's built-in monospace stack, with no additional font download.

Next.js 16.5 with **Cache Components** and **Partial Prefetching** on (`next.config.ts`), which
together give Instant Navigations. The rules the build enforces, and the choices made here:

- **First paint on a slow connection.** No `next/font` face is preloaded (`app/[locale]/layout.tsx`),
  so nothing queues ahead of the stylesheet; the cost is a brief font swap on first load. The
  stylesheet stays a separate, cached file: `experimental.inlineCss` was tried and dropped, because
  Next repeats our ~200 KB stylesheet up to four times in every page's HTML (the landing page was
  205 KB gzipped with it, 82 KB plus a 33 KB stylesheet without). The landing page's phone
  controls work before hydration (real links, plus an early theme listener in `ThemeScript`), and
  Sentry loads after the window's `load` event, so an error thrown before then is not reported.
- **Request pipeline.** `proxy.ts` (the Next 16 name for `middleware.ts`; Node.js runtime) runs
  first on every matched request: origin lock, markdown negotiation, next-intl, and the Supabase
  session refresh. The session step (`lib/infra/supabase/middleware.ts`) also routes: a signed-in
  visitor on the landing page goes into the app (or to its `?next=`), and a signed-out page load
  of a private surface (`lib/seo/private-paths.ts`) gets a 307 to
  `/{locale}?auth=sign-in&next=<path>` before anything renders. A new `(app)` route must join
  `PRIVATE_PATH_PREFIXES` to get that redirect.
- **Content-Security-Policy — enforced, static, no nonce.** Set in `next.config.ts` `headers()`
  from `lib/infra/security/csp.ts`, so it also covers prerendered shells and paths outside the
  proxy matcher. A nonce is per-request and a build-time shell cannot carry one (Next documents
  nonces as incompatible with prerendered shells), and the inline RSC payload scripts differ per
  request, so neither nonces nor `experimental.sri` hashes work here: `script-src` has
  `'unsafe-inline'`. That is the price of instant navigation. Everything else stays strict
  (`connect-src`/`frame-src`/`img-src` allowlists, `object-src 'none'`, `base-uri`,
  `form-action`, `frame-ancestors`). Violations go to `/api/csp-report` (`report-to` +
  `report-uri`). Adding a third-party script, iframe or API host means adding it there first —
  the browser will refuse it otherwise. To remove `'unsafe-inline'` later, render the
  authenticated app dynamically and give those routes a nonce policy minted in `proxy.ts`.
  `instrumentation-client.ts` turns off Zod's `new Function` JIT probe, which the policy would
  otherwise report on every page.
- **Static shell first.** Every page is prerendered to a static shell at build time. Anything that
  reads the request — `cookies()`, `headers()`, `searchParams`, unknown `params`, the Supabase
  session, `connection()` — must sit inside a `<Suspense>` boundary, or the build fails. Push the
  read down to the smallest component; the rest of the page stays static. The `(app)` layout reads
  the session behind one boundary whose fallback is `components/app/shell/app-shell-skeleton.tsx`;
  each app page's `loading.tsx` is what shows during a client navigation into it.
- **Public pages keep their article outside `<Suspense>`.** React outlines a boundary over 12.8 KB:
  the content ships in a `<div hidden>` after the footer and a script moves it into place, even when
  it resolved at build time. Crawlers that run no JavaScript (OAI-SearchBot, PerplexityBot,
  ClaudeBot) read that as an empty page. So the docs, food, calculator and data routes render at the
  top level, and those with a dynamic param set `instant = false`, since a `params` read outside
  `<Suspense>` otherwise fails instant validation. `app/__tests__/crawlable-pages.test.ts` holds
  this.
- **Clock and random reads wait for `io()`.** Partial Prefetching makes `cookies()` and
  `headers()` readable in the runtime prefetch, so a `Date.now()`, `new Date()` or
  `Math.random()` reached right after them, before any network call, still lands in a prerender:
  `next dev` logs "unstable value `Date.now()` while prerendering" (the build does not catch
  it). Put `await io()` (`next/cache`) before the read. `createClient()` in
  `lib/infra/supabase/server.ts` does this, because the Supabase auth client checks the session
  cookie's expiry against the clock as soon as it is built.
- **Nothing is cached unless marked.** `'use cache'` + `cacheLife` is only for data that is the
  same for every visitor: docs content (`lib/domain/docs/`), `/md`, `/llms.txt`, the OAuth
  resource metadata. Never put per-user data in a shared `'use cache'` scope. Results built from
  `content/` use the custom `deployment` profile (never revalidates while a deployment runs),
  because the standalone image does not ship `content/` and a runtime recompute would ENOENT.
- **No route segment configs.** `dynamic`, `revalidate`, `fetchCache`, `dynamicParams` and
  `runtime` are build errors under Cache Components (Node.js is the only runtime anyway). A `GET`
  route handler prerenders when it reads nothing from the request; read the request, or call a
  `'use cache'` helper, to choose.
- **`instant = false`** marks a segment that is allowed to block. Used only where that is the
  point, with an ADR in `docs/adr/` saying why. The `/` locale redirect is a route handler (`app/route.ts`), not a page:
  `/` is outside `[locale]`, and Next 16.4 refuses a page that no root layout covers.
- **Locale.** `[locale]` is the root param. `i18n/request.ts` reads it through `next/root-params`,
  so there is no `setRequestLocale`; Server Actions and Route Handlers, where root params are not
  supported yet, fall back to next-intl's header or pass `{ locale }` explicitly. `proxy.ts` imports
  `i18n/routing.ts`, never `i18n/navigation.ts` (which drags in the request config).
- **Runtime env in prerendered pages.** A `process.env` read during prerender is baked into the
  HTML. Values meant to be per-environment at runtime (e.g. `GOOGLE_WEB_CLIENT_ID`) are read one
  of two ways (both in `components/auth/request-config/`):
  - after `connection()` inside `<Suspense>`, which renders that page per request; or
  - from the client after load, so the page stays fully static. The calorie, tool, data and
    comparison pages fetch the sign-in values from `/api/v1/auth/client-config`
    (`ClientAuthRequestConfig`).
  A Route Handler that reads only env is prerendered at build time too, so such a handler calls
  `connection()` first (`app/api/v1/auth/client-config`, `app/api/startupz`).
- **Kept-alive routes.** Visited routes are hidden with React `<Activity>` instead of unmounted
  (up to 3), so `useState`, form inputs and scroll survive a round trip. Keep drafts; clear
  transient results (a "sent" confirmation, a "Saved" note, an error) with
  `hooks/ui/use-reset-on-reveal.ts`, which runs when the page is shown again — not in a hide-time
  cleanup, which misses a submission that settles after the user left. State seeded once from props
  or the URL (`useState(initialX)`) must re-sync when new values arrive, as `SharingRow` and
  `AuthProvider` do. Sign-out is a hard navigation, which drops all of it.

### Logging arrivals and draft ownership

`/{locale}/logging?meal=...` only fills and focuses the composer; the user sends
it. `useMealPrefill` reports that the text was applied, and `LoggingShell` removes
`meal` while preserving the selected date. A URL never starts paid analysis.
The producer sweep (web app, SEO/marketing, email templates, Flutter links and
docs, November 2026) found no current producer of a meal query: the dashboard
logs in place through `useDashboardMealLog`; historical dashboard handoffs remain
in `docs/superpowers/`. Flutter uses a single-use in-memory `pendingMealProvider`,
and its router does not read a `meal` query. A future web producer that needs
auto-send must use a same-origin, single-use handoff rather than URL text alone.

Logging, Dashboard and Circle all use `MealInput`. On Dashboard and Circle,
`InlineMealTrigger` gives each mounted bar its own in-memory draft. The quick
bars never load or flush the feed's text or manual rows. They use the manual
entry sheets at every width and invalidate the same caches as Logging after a
scan. The mode menu can open below a bar near the top of a page. See
[ADR 0005](adr/0005-dashboard-quick-capture-auto-saves-with-undo.md) for the
Instant and cheat meal save paths.

The web Logging feed stores text and relog picks under `nham:meal-input-*` keys
scoped by account and selected date. The first date opened adopts the account's
previous undated text and picks. Manual rows remain account-wide. Leaving a date
flushes the current input and closes its picker. Cancel and payment refusal
restore the original draft only into an empty slot on that day. A late pick-only
response removes only the picks it actually submitted. If storage is unavailable,
the mounted feed keeps drafts in memory. Old global keys are discarded once per
document, never assigned to whoever signs in next. `clearComposerDrafts()` purges
every key with that prefix on successful menu sign-out, Settings sign-out,
account deletion, and a `SIGNED_OUT` auth event (including another tab's) in a
document that held a session; the `SIGNED_OUT` auth-js emits when it drops a
stale stored session on a signed-out page is ignored. It
also blocks writes for the rest of the document so pending debounce, unmount and
`beforeunload` flushes cannot restore departing drafts. All exits hard-navigate;
a new document starts with persistence enabled. `FeedArea` is keyed by user id so
an account change replaces its in-memory composer and staged picks too. Flutter's
composer state already watches `loggingUiOwnerProvider` and resets on owner change.
These changes add no UI copy in either locale.

---

## `lib/` — domain, data, infrastructure

Top-level entries are grouped by what a thing *is*.
Dependencies run `core` <- `infra` <- `domain` <- `actions`/`api`; a domain module importing
another domain module is a smell worth a second look.

### `lib/core/` — primitives with zero domain knowledge

| Folder | Concern |
|---|---|
| `async/` | bounding a slow operation: deadline, timeout, bounded concurrency |
| `date/` | local-day and timezone math — the only place it may live, including `time-of-day.ts`, the morning→late-night buckets the empty-day prompt and the surface-state illustrations both read |
| `errors/` | the error taxonomy and its two edges: HTTP response, browser parse |
| `regional/` | how a day, a range and a time are written for a language and a country ([ADR 0044](adr/0044-dates-and-times-come-from-one-regional-module.md)); `regions.json` is generated from CLDR |
| `text/` | string shaping for display and input parsing |
| `theme/` | the colour themes (light, Graphite `dark`, `aurora`), the four Settings choices, the localStorage key and the per-theme browser-chrome colour; `theme-store.ts` (the stored choice, no in-memory copy) and `paint-theme.ts` (self-contained, also serialised into the before-paint script). The tokens live in `app/globals.css`; `components/providers/theme/` applies them to the app's pages only — the landing page too (it has a theme switch in its header) — docs and legal pages stay light |
| `types/` | cross-cutting DTOs |
| `ui/` | Tailwind class merging, the five-second Undo window and single-use commit or restore callbacks in `undo-toast.ts`, and the loader pool in `loaders/` |
| `validation/` | Zod request schemas: primitives (incl. the shared gram cap), the password policy mirrored from Supabase Auth (`password.ts`, kept for the reset page old iOS builds still reach — see `docs/AUTH_SECURITY.md`), plus one file per domain |

### `lib/infra/` — edges to the outside world

| Folder | Concern |
|---|---|
| `apple-auth/` | Sign in with Apple REST: the per-call ES256 client secret, the authorization-code exchange and refresh-token revocation (`apple-auth.ts`), each returning a typed verdict instead of throwing; `null` config when the `APPLE_*` vars are unset |
| `auth/` | session/profile guard, redirect and next-param safety, and the email-code request + its error copy (`email-code.ts`). `signing-keys/` shares one JWKS fetch across boot and signed-in requests per process. Boot retries a timeout once in the background when the cache is empty. Only requests with a token wait for an in-flight load or initiate a new one after failure. If that fetch fails, auth-js can fetch independently. Held keys refresh in the background with a 30-second retry delay. |
| `crypto/` | dependency-free primitives on `node:crypto`: the ES256 JWT signer Apple's APNs and Sign in with Apple both need (`es256-jwt.ts`), and `secret-box.ts` — versioned AES-256-GCM for credentials held at rest |
| `db/` | Drizzle schema and client |
| `email/` | transactional send through the provider registry (Amazon SES, Cloudflare, Resend), the templates, and the admin-editable overrides (`docs/EMAIL.md`) |
| `platform/` | runtime environment detection from the user agent |
| `push/` | the native-push transport: the `PushSender` seam, the dependency-free APNs HTTP/2 sender (iOS) and FCM sender (Android), and the router that drops messages for a platform whose vars are unset |
| `route-template/` | the app's route tree as data (`app-route-patterns.ts`, checked against `app/` by a test) and `routeTemplate`, which redacts a URL path by segment position — shared by CSP reports and telemetry |
| `rate-limit/` | the one rate limiter (`limiter/`: policies, keys, Postgres consume, failMode; `limiter/lease/`: one-at-a-time slots and the app-wide AI spend brake's reserve/settle) plus `ocr-guard.ts`, which orders OCR's per-user slot, global budget and brake |
| `security/` | webhook signatures, the enforced CSP + violation-report parsing, request IP, and Cloudflare Turnstile (`turnstile.ts`: the server-side siteverify + rollout mode; `turnstile-script.ts`: the browser widget loader) |
| `storage/` | object storage on Cloudflare R2 (`object-storage.ts`: put / list / delete / prefix purge / presigned read over the S3 API; `r2-client.ts` holds the credentials and bucket naming; `usage-cap.ts` is the hard cap at 95% of the R2 free tier) — `docs/STORAGE.md` |
| `telemetry/` | what leaves the app about how it behaves (`docs/MONITORING.md`): `telemetry-url.ts` (every outgoing URL → origin + route template), `analytics/` (PostHog: EU init, the typed event list, `track`/identify/reset) and `monitoring/` (Sentry: options shared by browser, Node and Edge, the payload scrubbers, `reportError`) |
| `supabase/` | client factories (browser, server, admin, middleware), `cookie-options.ts`, the one definition of the session cookie's name, `Secure`, `SameSite` and `Max-Age` that all three session clients share, `shared-refresh.ts`, the `fetch` shared by server clients, middleware and `/api/supabase-proxy` that sends one refresh per refresh token + API key however many requests carry it, `browser-session.ts`, which refreshes an expired browser cookie once before a waking tab fires parallel `/api/v1/*` requests, and `account-start.ts`, the time an account counts as new from (ADR 0048) |
| `uploads/` | image and avatar file handling |

### `lib/domain/` — the product's nouns

| Folder | Concern |
|---|---|
| `account-deletion/` | queued deletion jobs and their retry |
| `account-export/` | the self-service data export: per-area loaders (profile, meals, social, chat, notifications, support, billing, activity) composed by `build-export.ts`, and `coverage.ts` — the table-by-table personal-data inventory a test holds against the schema |
| `apple-sign-in/` | the sealed Sign in with Apple refresh token kept only so deletion can revoke it: `refresh-tokens.ts` (link = key check + exchange + subject check + seal + upsert; read; open), `revocation-outbox.ts` (the deletion-time revocation outbox, independent of RevenueCat erasure: enqueue, claim, process, hourly retry with an attempt cap), `contracts.ts` (route body + Apple-subject lookup) |
| `barcode/` | Open Food Facts and USDA lookup and decode (unit, micronutrients, photo), cached per barcode in `vietnamese_food_composition` and re-fetched once when a row predates `BARCODE_DATA_VERSION`; `providers/zero-macros.ts` sets a missing protein/carbs/fat to 0 when the label's listed macros account for its calories to within 5 kcal per 100g (never for a blank carbohydrate line beside listed fiber, which proves it is not zero, and never for any blank when polyols are listed — OFF `polyols_100g`, FDC nutrient 299, read for this decision only and never persisted; a refresh clears a stored 0 macro the provider now leaves blank); `premium-scope.ts` strips micronutrients from the search response for non-Premium viewers (never from what is saved); `image/` the product-photo proxy helpers behind `/api/v1/barcode/image/{code}`; plus `meal-item.ts`, the one builder both the one-shot scan and a composer barcode pick produce their frozen meal item with, and `errors.ts`, the `BarcodeServiceError` + `BARCODE_*` envelope mapping every surface refuses an uncached scan through |
| `billing/` | `revenuecat/` (the purchase side, incl. its `webhook/` intake), `entitlement/` (the grant side) and `activation/` (the browser's bounded recovery loops for a purchase the server has not projected); `entitlements-client.ts` is the browser's read of the contract |
| `cheat/` | cheat-meal slider math |
| `dashboard/` | dashboard aggregations |
| `docs/` | in-app docs loader, toc, nav, search |
| `health-sync/` | what the app exchanges with Apple Health and Health Connect: `meals.ts` and `weights.ts` list what to write, `weights.ts` also saves and removes readings from the phone, `steps.ts` keeps daily totals ([ADR 0050](adr/0050-the-phones-health-store-is-synced-from-the-app.md)) |
| `ingredients/` | `search/` — the food-composition picker: recents, lexical + semantic arms, rank fusion, then `card-enrichment.ts` attaching each row's display fields in one query; `display/` — those fields from the row's food card: clean English name, a raw/cooked label only where the card says so, brand, and the vessel family its amount ruler offers |
| `launch/` | the marketing launch engine run by the 15-minute tick: lucky numbers, the two Premium missions, the prize, and their emails (`store.ts` reads and writes, `outbox.ts` claims and renders emails, `tick.ts` runs one pass) — `docs/LAUNCH.md` |
| `logging/` | meal logging and relog, plus the contracts its UI and hooks share: `types.ts`, `meal-input-handle.ts`, `stream-ticker.ts`; `manual-logging.ts` / `manual-display.ts` — manual logging's rows, totals, default meal title, and what its sheets print and compute (subtitle, vessel default, gram steps); `drafts/` owns account-scoped browser persistence and the account-exit write barrier |
| `meals/` | dish quantity edits and the macro rescaling they imply, `rounded-rows.ts` (whole-number dish rows that add up to the shown total, largest remainder first, and day totals that add up the rounded meal figures; Dart twin in the Flutter `logic/rounding/`), plus `meal-edit/` (the meal edit dialog's model: servings, amount and whole-meal steps per dish, and the saved/unsaved payloads it produces; Dart twin in the Flutter `logic/meal_edit/`), `save/` (the optimistic-meal builders and the cache choreography a save runs through) and `query-keys.ts`, the cache addresses that write side shares with `hooks/meals/` |
| `notifications/` | the activity layer's shared vocabulary: `types.ts`, `group-keys.ts` (the aggregation identities), `notify.ts` (the single write path producers call inside their tx), the isomorphic `contracts.ts`, the after-commit push fan-out (`push.ts` + its server-side `push-copy.ts` templates, `push-devices.ts`, the one owner of `push_tokens` rows: registration, device reads, booking send results), plus `client.ts` and `query-keys.ts` |
| `notifications/invite-outcomes/` | Tracks the newest offer visible when an invite is answered. Older Activity rows stay settled through a stale refresh and a later offer with the same invite ID stays actionable. |
| `reminders/` | meal reminders, the pushes Kallo sends on its own: `schedule.ts` (the four checkpoints, each one record: line, copy, iOS category, close button), `facts.ts` (who is due on their own clock, loads bucketed per user into gate facts), `gates.ts` (pure should-it-fire), `load.ts` (every batched read + the send claim), `tick.ts` (the 15-minute orchestration), `send.ts`, `copy.ts`, the lock-screen close-day token (`action-token.ts`, `close-day.ts`) and `contracts.ts` (docs/NOTIFICATIONS.md → "Reminders") |
| `nutrition/` | nutrition overview, catalog, pattern analysis, plus the OCR label contracts (`ocr/schema.ts`, `ocr/camera-types.ts`) its UI and hooks share, and `label-images/` — keeping each scanned label photo with its scan outcome (private `nutrition-labels` R2 bucket + `nutrition_label_images`) |
| `scan/` | what the scan dialog computes on a scanned product or label before it is saved: `amount.ts` (the gram clamp, per-100g scaling and mode→grams resolution the quantity picker runs on), plus the editor, food, format and nutrient helpers |
| `onboarding/` | onboarding steps, schemas, TDEE, country data; actions validate full profile writes and step-keyed partial writes before reading or updating a profile; country fields use the existing 100-character bound and exclude angle brackets and embedded CR/LF; partial Settings edits and empty skips remain valid |
| `privacy/` | consent to third-party AI processing (App Store 5.1.2(i)): `ai-consent.ts` (the server gate every AI entry point asks — `hasAiConsent` / `assertAiConsent`, 403 `ai_consent_required`), `consent-status.ts` (whether a consent is older than the current text, so the client asks again: [ADR 0038](adr/0038-ask-again-when-the-consent-is-older-than-its-text.md)) and `consent-gate.ts` (the `AiConsentGate` interface the client entry-point hooks receive). `voice-client.ts` sends a clip only on request. `voice-review.ts` checks the consent version and manages the opt-in review sample. |
| `settings/` | the contracts the settings dialog, its pages and hooks share: `pages.ts` (page ids, rail groups, the `?settings=` URL param), `profile-form.ts` (the profile form's data model) |
| `social/` | `identity/` `feed/` `shares/` `chat/` — the circle and its group chats, plus `query-keys.ts`, the cache addresses its write side shares with `hooks/social/`; `moderation/` (App Store 1.2): `blocks.ts` (the one symmetric block predicate over `user_blocks`, and the pair lock block/accept/remove share), `removals.ts` (`hasRemoved` over `friend_removals`: a removed friend cannot reconnect through the remover's link), `text-filter.ts` over the curated `objectionable-terms.ts` (422 `objectionable_content` on UGC writes), and `report-targets.ts` (resolves a reported target to its owner, gated on what the reporter could see ignoring blocks). Visibility seams every read folds in: `shares/share-visibility.ts` (`shareAccessSql` for share-by-id, `groupShareVisibleSql` for group reads), `chat/message-visibility.ts` (`visibleChatMessageSql`) and `shares/shareable-meal.ts` (the text filter at the moment a meal becomes visible to others); `group-picks/` keeps a group's picks to friends still eligible in the latest list and ties a refused submission to the exact selection it was raised for |
| `waitlist/` | signup, confirm, token |
| `weight/` | `current-weight.ts`: whether the typed weight or a newer scale reading counts as current; `typed-weight.ts`: saving a weight someone typed |

### `lib/` root

| Folder | Concern |
|---|---|
| `ai/` | everything that talks to an LLM — see its own section below |
| `actions/` | Server Actions, grouped by the surface they serve |
| `actions/meals/persisted-meal-loader/` | builds the saved meals for a day and recovers a caller's confirmed meal after a lost response |
| `api/` | route-handler plumbing: auth guard, respond, query parse, client fetch |
| `app-links/` | builds and paths claimed by the mobile apps in the Apple and Android association documents, and the App Store listing URL. Invites open Circle. Flutter routes English and Vietnamese links to Today, Log, and Circle in `apps/mobile-flutter/lib/shell/launch/app_link.dart` |
| `admin/` | the admin plane's logic — see its own section below |
| `brand/` · `i18n/` | small single-concern modules; `brand/` holds the vector wordmark paths plus `illustrations/` — the generated Koboyo surface-state cast and its `cast.ts` picker |
| `sidebar/` | the rail's cookie persistence, its vocabulary, and `state-machine.ts` — the pure 3-state FSM `useSidebarState` binds to |
| `seo/` | metadata and structured data, plus `og/` (the Satori share card's palette, geometry and fonts) |

### `lib/flags/`

`flags.ts` resolves `meal_pipeline_v3` once per precise request, after the guards
and before logging. The stream and trace share that decision. Each instance caches
the database row for 30 seconds and evaluates each user separately. Disabled flags
exclude everyone. A deny overrides an allow, then the first four bytes of
SHA-256(`key:userId`), read unsigned big-endian modulo 100, select buckets below
`rollout_pct`. Anonymous users qualify only at 100%.

### `lib/ai/`

| Folder | Concern | Status |
|---|---|---|
| `provider/` | the only folder allowed to touch an LLM SDK: Gemini (AI Studio / Vertex), plus `claude/` — Claude structured output (text + supported base64 images) and the router that sends `claude-*` models there with a per-call Vertex Claude → Gemini fallback (`createPipelineLlm`) | ok |
| `transcription/` | Validates bounded PCM, prepares a WAV for Gemini Transcribe 1 on Vertex AI and returns text to review. See [meal dictation](VOICE.md). | ok |
| `cost/` | the model rate card, mirrored by `scripts/bench/ai-cost.sql` (`docs/AI_COST.md`); the per-request spend meter the provider layer feeds (`spend-meter.ts`) and the brake wrapper over it (`ai-spend.ts`, `docs/RATE_LIMITING.md`) | ok |
| `types/` | the shared vocabulary, split by stage | ok |
| `cache/` | every pipeline cache in one place | ok |
| `prompts/` | `text/` (the strings) vs `build/` (the builders) | ok |
| `portion/` | `data/` (the tables) vs the resolver logic | ok |
| `portion/vessel/` | vessel classification and envelopes (`envelope.ts`), dish and ingredient counts (`counts.ts`), shared tier arithmetic (`geometry.ts`), piece dominance (`piece.ts`) and client vessel types (`types.ts`) | ok |
| `matching/` | `match-ingredients.ts` returns card candidates or empty lists when matching is unavailable. `cards/` owns card retrieval and `cards/search-index/` runs vector searches in a worker. `retrieve/` supports offline measurement. `candidate.ts`, `rank/` and `alias/` hold candidate types, ranking and aliases. | ok |
| `streaming/` | SSE event encoding and parsing, plus the browser side of the stream: `client-state.ts` (the state an analysis streams into, folded frame by frame) and `pre-stream-refusal.ts` (402 paywall / `ai_consent_required` / error, read from the body code — never a bare 403) | ok |
| `language/` | language detect + guard | ok |
| `pipeline/` | `contracts/ config/ input-screen/ single-call/ grounded/ estimator/ resolve/ assemble/ stream/ telemetry/` | ok |
| `pipeline/estimator/` | provider-agnostic Call-2 seam | **reference shape** |
| `pipeline/estimator/nutrition-photo/` | the Nutrition photo reader: one call reads a nutrition table, a menu card, or a pack with no table (estimated and marked, ADR 0037); runs `claude-sonnet-5-5` through `createPipelineLlm` with Vertex Claude → `gemini-3.1-flash-lite` (`MINIMAL`) fallback | ok |
| `pipeline/estimator/label-ocr/` | printed nutrition-table tokens → app units, used by `nutrition-photo/` | ok |
| `pipeline/grounded/call-two/selector/` | per-ingredient candidate selector beside Call 2: re-ranks Call 2's candidates against the user's words, overrides only mass-equivalent rows | ok |
| `pipeline/grounded/review.ts` | reviews Call 2's row picks around the rescue (`reviewPicks`, the one entry): a row contradicting Call 2's own estimate becomes a rejection; a fried dish's separate oil is dropped when its foods matched rows that are already fried; last, weighed dishes are scaled (`resolve/served-mass.ts`) | ok |
| `pipeline/grounded/rescue/` | dish rescue: an ingredient Call 2 rejects, or a mixed dish logged as one ingredient, is re-run as a mini-meal and replaced by its single foods, scaled to the main run's shipped mass | ok |
| `pipeline/resolve/estimate-scale.ts` | scales one Call 2 ingredient estimate (mass, plate mass, every macro bound) by one factor; shared by the served-mass step and the dish rescue | ok |
| `pipeline/resolve/served-mass.ts` | a dish the user weighed (Call 1 `servedMassG`) has its unpinned parts scaled so their plate grams (Call 2's `servedG` for a part on a raw or dry row) add up to the typed weight; a part with a typed count or measure keeps Call 2's size while others can move, and a dish whose typed part weights already reach its weight is left alone; a soup or braise with no listed liquid only shrinks | ok |
| `pipeline/grounded/text-checks/typed-amounts.ts` | reads the weights and calorie figures a meal text states, the shares and multiples the text allows, and the food named beside one | ok |
| `pipeline/grounded/text-checks/weights.ts` | holds Call 1's weights to the text: untyped weights removed, a dish weight that repeats its parts removed, a food's weight put back on that food | ok |
| `pipeline/grounded/text-checks/calories.ts` | holds Call 1's calories to the text: untyped figures removed, a typed figure put on the dish or the one food named beside it, a per-unit figure multiplied by its count, figures about the day ignored | ok |
| `pipeline/grounded/text-checks/described.ts` | what Call 1 wrote about a food beside its amounts: a weight on a food it describes as dry or raw is a raw weight; a Vietnamese name the user did not type shows in English in an English answer | ok |
| `pipeline/grounded/text-checks/dish-count.ts` | holds a whole dish's count (`dishCount`: "2 burgers", "nửa dĩa cơm chiên") to the text: lifts a count Call 1 copied onto every part (main's old reading of such counts), strips the copies, keeps Call 1's own count (logged when the text reader cannot find it; a zero must be typed), and keeps a one-food dish's count on both the dish and its food; after it, a part's count is always that part's own amount | ok |
| `pipeline/grounded/text-checks/typed-counts.ts` | whether a meal text states a count: digits, fractions, halves ("nửa", "rưỡi") and number words; guards a typed zero and logs a dish count it cannot read | ok |
| `pipeline/grounded/text-checks/typed-facts.ts` | on the finished meal: sets a dish to the calories the user typed for it and marks the parts whose amount the user typed, so the plain-read hold leaves them | ok |
| `pipeline/assemble/result-scale.ts` | arithmetic on a finished meal: scale a part's nutrients and carry the change into its dish and the meal totals (typed calories, the plain-read hold) | ok |
| `pipeline/precise-analysis.ts` | a typed meal as the app shows it: the single call by default, or (switch off) the pipeline with the plain read beside it, held near the read; the precise branch and the offline captures (SEO food pages, landing) all call it | ok |
| `pipeline/input-screen/` | asks Google's decision model whether a typed text is an attack or holds no food (ADR 0043); runs beside the reader, with Haiku as its backup | ok |
| `pipeline/single-call/` | one Opus call reads a typed meal (ADR 0040): `run.ts` (the one entry, `analyzeMealSingleCall`), `prompt.ts` and `schema.ts` (what is asked and answered), `typed-amount.ts` (reads the typed-amount string), `shape.ts` (answer → Call 1's shape, text checks, typed-weight locks), `rows.ts` (three-tier per-part row pricing), `assemble.ts` (the `PipelineResult`), `stream.ts` (dish events and streamed matching), `run-record.ts` (the run row) | ok |
| `pipeline/single-call/identity/` | parallel Haiku identity checks on a fixed five-verdict schema; `identity-check.ts` filters and pre-ranks up to eight card candidates, `prompt.ts` formats the measured identity prompt | ok |
| `pipeline/stream/` | the analyze-meal SSE state machine: cheat vs precise outcome, gates, staging | ok |
| `pipeline/telemetry/cloud-trace/` | bounded structured stdout trace capture, privacy filtering and final result summaries; request counters/model names are held for at most 1,024 concurrent traces, swept after two minutes on the next start. `ingest-sink.ts` copies each line, fire-and-forget, to the kallo-trace-ingest Worker (Cloudflare D1) | ok |

### `lib/admin/`

| Folder | Concern | Status |
|---|---|---|
| `authz/` | who counts as an admin (`ADMIN_EMAILS`): moderation report alerts | ok |

The admin console itself is admin.kallo.fit, a separate repo (`kallo-aws-analytics`); Kallo has no in-app admin pages.

## `packages/kallo-icons/` — shared icon package

[Kallo Filled](FILLED_ICONS.md) provides the same 24-unit drawings to web and Flutter. Bun resolves `@kallo/icons` through the root workspace. Flutter resolves `package:kallo_icons/kallo_icons.dart` through the app's path dependency. The package owns the named React components in `react/`, Flutter constants in `lib/`, the font in `assets/` and the combined license. Author the art under `scripts/assets/filled-icons/`.

## `components/` — presentation

| Folder | Concern | Status |
|---|---|---|
| `ui/` | shadcn primitives — CLI-managed, never hand-edited | exempt |
| `activity/` | the Activity page — the notification feed, its sections, rows and the mobile heart entry point | ok |
| `brand/` | logo marks | ok |
| `app/` | application chrome present on every page. `navigation/mobile/` owns the floating five-position bar and its upward Add menu. `mobile-tab-rail.tsx` computes the icon spacing, selection and curved cutout together. | split |
| `auth/` | auth dialog, forms, OAuth edge cases | split |
| `auth/email-code/` | email sign-in, code-only: the email step (asks for a code), the code step (enter it, resend, change address) and the Turnstile slot both share | ok |
| `auth/request-config/` | the auth dialog's request-time inputs (runtime Google client ID and Turnstile site key, `?auth=`/`?next=` intent) streamed into prerendered pages | ok |
| `billing/` | the Premium guard (locked features link to `/pricing`), `subscription/` (manage the plan) and `activation/` (what shows while a purchase lands) | ok |
| `dashboard/` | dashboard sections and charts | split |
| `design-system/` | style-guide showcase — a dev tool, not product UI | split |
| `docs/` | MDX docs chrome | ok |
| `groups/` | circle shell, feeds, sharing, friends | split |
| `groups/outage/` | One retry for the failed Circle reads when the feed has no usable data. | ok |
| `groups/navigation/` | URL-driven Circle feed selection and locale-aware shallow feed links; only the active feed mounts, using the existing five-minute TanStack cache. The All and group route pages render the same client panel under Suspense, preserving Next's route validation, focus and scroll handling. Feed-to-feed selections use native history (Next's `usePathname` integration), avoiding an RSC round trip; post threads and friends management keep normal routing. The switcher uses the read-marker poll alone for All unread, without fetching the ambient wall. | ok |
| `groups/member-picker/` | choosing friends for a new or existing group: flat rows with no hairlines between them, placeholder rows or a Try again while the friends list loads, and the line above the submit button when a pick is refused, naming the friend when the server returns their ID | ok |
| `groups/share-thread/` | The post and reply list share a text column. The composer grows to four lines. The draft survives temporary refresh failures and keeps a reply ID for manual retries of the same message. | ok |
| `landing-page/` | marketing page | split |
| `landing-page/media/` | the landing page's clip and still paths, and the product video player | |
| `landing-page/section-text/` | the landing page's section title and card caption | |
| `landing-page/pricing/checkout/` | /pricing as the purchase page — the signed-in checkout state, its request-time inputs (session, `?from=`) and the back link | ok |
| `logging/` | meal logging surface | split |
| `logging/feed/failed-attempt/` | a failed analysis and the actions available for that attempt | ok |
| `logging/feed/meal-card/` | dish rows and macro legends shared by the web log cards. The legend keeps macros and calories on one line when possible, hiding all three icons before wrapping the values. | ok |
| `logging/feed/persisted/` | Tap anywhere on a saved meal card to toggle its breakdown below the title divider. Cards without details have no toggle. Regular meal cards use the composer's neutral ring and soft shadow in review and after saving. Saved cheat meals have a single thin tan outline and show saved portions and alcohol grams when expanded. The approximate calorie total includes any alcohol. | ok |
| `logging/input/` | every way to start a meal — `composer/` (the growing text field, `mode-picker/` menu and send button), `voice/` (inline waveform, recording controls and transcription into the draft), `manual/` (DB-backed ingredient rows on md+; `sheet/` the phone's stacked manual-log sheets — meal, search, food page with the vessel tape — mirroring the Flutter `sheets/manual/`), `scan/` (the one scan dialog for a barcode or a nutrition label: `camera/` `frame/` `panel/` `editor/` `result/`), `relog/` | ok |
| `logging/feed/meal-edit/` | editing a logged or staged meal: the edit dialog (whole meal, then each dish's Servings / Amount / Size, whose vessel tape from `meal-entry/portion/tape/` is always open), and the card menus that open it — the ⋯ button and the right-click / press-and-hold menu, which also carry Remove or Discard. Saved cheat meals offer only Remove in both menus, with the same confirmation and undo as other saved meals. | ok |
| `logging/sidebar/calendar/` | the sidebar's month-picker dialog: DayPicker config (`timeline-calendar-panel.tsx`, loaded on demand), the per-day calorie ring and its day button, the legend | ok |
| `nutrition/` | nutrition page — primitives/rows/sections/states | **reference shape** |
| `onboarding/` | onboarding wizard, step screens and footer that keeps a failed save beside the action | split |
| `privacy/` | `AiConsentProvider` gates meal analysis, label scans and Settings. Reviewing consent never submits the draft. Circle sharing is a separate choice on the first meal save, even with an empty circle. | ok |
| `providers/` | root client providers: TanStack Query, the auth listener that keeps PostHog/Sentry identity in step, and `ComposerDraftSession` (purges composer storage on `SIGNED_OUT`, even without telemetry); `theme/` paints Settings → Appearance onto the app's own pages (a before-paint script plus an applier that re-reads the stored choice on every reveal, so pages kept alive by Next never disagree) and forces the marketing pages light (`LightOnly`) | split |
| `settings/` | `dialog/` (the settings dialog: desktop rail, phone sheet, page switch) and `chrome/` (the rows every page renders into) plus one folder per panel — `account/` `appearance/` `feedback/` `identity/` `privacy/` `profile/` `reminders/` `sharing/` | ok |
| `seo/tools/` | public calculators with bilingual copy and math in `lib/seo/tools/`. BMI compares WHO, Asia-Pacific, South Korean and Malaysian weight categories with Singapore’s risk bands | ok |
| `seo/food-page/` | public food pages and their read-only meal examples, including dish rows and rounded totals | ok |
| `shared/` | cross-feature UI atoms | split |
| `shared/form-controls/` | Settings and the public protein calculator use the same rows, option strips and field styles. The calculator divides the daily target across two to five meals. | ok |
| `shared/app-toaster/` | places notifications inside the top safe area on phones and tablets and at the bottom right on desktop | ok |
| `shared/pull-refresh/` | progress indicator shared by Dashboard and Logging during pull-to-refresh | ok |
| `shared/surface-state/` | the one shape every empty, error, 404 and offline surface takes — illustration → title → subtitle → one action, plus its retry button | ok |
| `settings/feedback/` | The form locks the draft during submission. An unchanged retry reuses its report ID and any uploaded screenshot. The server checks for a matching report from the same account before counting it against the hourly limit. | ok |
| `shared/inline-retry/` | The retry action sits below a message by default. Compact rows opt into the adjacent layout, where the action follows the text and wraps as a unit. | ok |
| `shared/older-pages/` | the loading indicator, retry action and scroll trigger below the last row in Circle and Activity | ok |
| `shared/invite-confirm/` | the confirm in front of accepting or dismissing a meal-share offer — shared by the Circle deck card and the Activity row | ok |

## `hooks/` — client state

| Folder | Concern | Status |
|---|---|---|
| `auth/` · `billing/` · `dashboard/` · `profile/` · `weight/` | one feature's client state each | ok |
| `gestures/` | touch handling for pulling down at the top of a scrollable view to refresh it | ok |
| `settings/` | Dialog state and links use `?settings=<page>`. `useAutoShareSetting` checks the saved sharing preference after a failed write. When the check fails, Check again only reads the setting. | ok |
| `meals/` | meal lifecycle, one folder per stage — a directory index, no direct files | ok |
| `meals/queries/` | the read-only TanStack wrappers: a day's meals, ingredient search, cheat chips, adjacent-date prefetch | ok |
| `meals/mutations/` | one file per write: confirm, manual save, update, duplicate, delete | ok |
| `meals/analysis/` | the SSE stream lifecycle and the two effects that ride it | ok |
| `meals/feed/` | the day-feed controller and its handler hooks | ok |
| `meals/entry/` | the non-streaming ways into the composer: manual rows, label OCR, URL prefill (never auto-submits) | ok |
| `meals/relog/` | relog composer state | **reference shape** |
| `notifications/` | the Activity feed, badge poll, seen and read mutations, and local outcomes for answered invites | ok |
| `pagination/` | decides when a feed can fetch more rows and when the viewer must retry or reload the feed | ok |
| `recovery/` | `useQueryRetry` keeps a failed query's retry action in place while the read runs and avoids restarting an active request. `useKeptRead` distinguishes unavailable data from a matching cached result during a refresh. | ok |
| `privacy/` | `useAiConsentController` manages the notice, saved permission and verification after a failed write. `useConsentRefusal` lets the user revisit consent after a refused analysis. | ok |
| `social/circle/` | friends, thread feed, circle wall, invites, group chats, and the group picker's picks and friends-list readout | ok |
| `social/sharing/` | sharing a meal, checking recipients, logging shared meals, Circle and Activity invite responses | ok |
| `social/responses/` | Send replies and toggle reactions on shared meals. | ok |
| `theme/` | the Settings → Appearance choice and the resolved theme, read straight from storage (`lib/core/theme/theme-store.ts`) | ok |
| `ui/` | Device, browser and navigation state, including the hydration-safe clock in `use-is-late-night.ts`. In `use-async-action.ts`, `useKeyedAction` locks related actions together while only the pending key owns progress. | ok |

## `app/` — routes

| Folder | Concern | Status |
|---|---|---|
| `[locale]/(app)/` | authenticated pages, thin compositions | ok |
| `api/v1/` | public REST surface — thin delegators to `lib/` | ok |
| `api/analyze-meal/` | SSE meal-analysis stream — the machine is `lib/ai/pipeline/stream/`; `_lib/` holds the pre-stream guards | ok |
| `api/webhooks/` | inbound provider webhooks — thin delegators to `lib/` | ok |
| `api/og/` | Satori-rendered share cards — card in `_components/`, tokens in `lib/seo/og/` | ok |
| `api/csp-report/` | anonymous CSP violation collector — parsing and sanitizing in `lib/infra/security/csp-report.ts` | ok |
| `auth/` | OAuth callback and verify routes | ok |

## `apps/mobile-flutter/lib/` — Flutter

| Folder | Concern | Status |
|---|---|---|
| `theme/` | design tokens | **reference shape** |
| `models/` | DTOs mirrored from the web contracts, grouped by domain: `nutrition/` `logging/` `social/` `profile/` | ok |
| `services/` | infrastructure edges: `http/` (API client, uploads, cache policy) · `voice/` (meal transcription and sample deletion) · `auth/` (Supabase client, session) · `billing/` · `analytics/` (PostHog + route-pattern screen tracking) · `monitoring/` (Sentry) · `push/` · `health/` (Apple Health and Health Connect: the channel, the sync rules and what is turned on, ADR 0050) · `env/` | ok |
| `shared/widgets/` | cross-feature widget primitives, one folder per primitive, no loose file at its root: `avatar/` `badges/` `brand/` `chrome/` `dialog/` `feedback/` (skeleton, empty, refresh, announced error note, inline retry, progress) `form/` `gauge/` `icons/` `list/` `mascot/` `menu/` `motion/` `nutrition/` `panes/` (the two-pane and bounded-column frames) `sheet/` `surface/` (the screen frame, the card/button, the scroll hairline) `toast/` `typography/` | ok |
| `shared/widgets/icons/` | Tinted SVG widgets, including Bell and the brush check. [Kallo Filled](FILLED_ICONS.md) comes from `kallo_icons`. | ok |
| `shared/regional/` | how a day, a range and a time are written, the twin of `lib/core/regional/`; `regions.dart` is generated | ok |
| `shared/logic/` | shared calculations and formatting, plus `keyed_action_lock.dart` for mutually exclusive actions with individual progress | ok |
| `shared/data/` | static tables more than one feature reads — `countries.dart` | ok |
| `shell/` | app scaffold and navigation: `header/` (the in-flow app bar and its slots), `nav/` (the floating bottom bar with its Add menu, the side column with its Add sheet, and `swipe_back/`, the app-wide full-width back gesture installed through the theme), `launch/` (the launch intro curtain over the whole app, which plays once per process and lifts when the router has settled), `window/` (what the window's size and insets ask of the layout: control column, two panes, the fold), plus the routed surfaces the shell itself owns (`tab_scaffold.dart`, `route_error_screen.dart`, `splash_screen.dart`) and `health_sync_listener.dart`, which starts a health sync and refreshes the screens an imported weight changes | ok |
| `features/circle/widgets/` | `invite/` `groups/` `feed/` `share/` `states/` | ok |
| `features/circle/data/requested_invite/` | Matches the invite in a notification to the active account’s inbox and orders the visible offers. A fresh read is required to declare an invite unavailable. | ok |
| `features/circle/widgets/invite/link/` | the invite link: copy with a selectable fallback when the clipboard refuses, the editable link ending, and Share link only for the saved link | ok |
| `features/circle/logic/groups/` | group picks: which picks are still eligible, the refused-submission message (named or generic) and the draft a picker keeps across sheet levels | ok |
| `features/circle/logic/replies/` | Reply length, the near-limit counter, and the identity of a send attempt. Editing a draft or successfully posting it retires its reply ID. | ok |
| `features/circle/data/feed_refresh/` | rebase in-flight local reaction/reply changes onto the fresh feed head and reset pagination to revalidate older history | ok |
| `features/circle/data/feed_access/` | Keep authorized posts during a temporary outage and drop them after access loss. | ok |
| `features/circle/data/foreground_poll/` | Refresh the Circle wall while the app is active and cancel polling when the reader closes. | ok |
| `features/circle/data/page_reads/` | Coordinate page retries across Circle groups, invites and posts. | ok |
| `features/circle/data/read_state/` | apply server read receipts conservatively and coalesce group-list reconciliation | ok |
| `features/dashboard/widgets/` | `today/` `progress/` (the Month / 90 days section: `page/` `weight/` `days/`) `weight/` (the weigh-in form) `heatmap/` (the confirm sheet) `chrome/` `states/` | ok |
| `features/onboarding/widgets/states/` | `SetupSaveError` shows that local answers are safe and offers a retry after a failed save | ok |
| `features/feedback/logic/` | `FeedbackSender` reuses an uploaded screenshot and the report ID for an unchanged retry. `FeedbackProblem` distinguishes file selection, upload, delivery and limit errors. | ok |
| `features/nutrition/widgets/` | `summary/` `charts/` `nutrients/` `scope/` `states/` | ok |
| `features/settings/widgets/` | `profile/` handles profile recovery, `list/` and `chrome/` compose the Settings pages, and `account/` includes `AutoShareRow`, which verifies the stored preference after a failed change. | ok |
| `features/<f>/` | one product surface each — auth, circle, dashboard, feedback, logging, nutrition, onboarding, paywall, privacy (the AI and Circle sharing dialogs, gates and records), settings, today_widget (keeps a private account-bound copy of today’s last reading and sends a snapshot without an account ID to the iOS and Android widgets, see `apps/docs/mobile/today-widget.md`) | split |

There is no `lib/data/`. Everything that folder held was infrastructure, so it merged into
`services/`; no genuinely static table was left to justify keeping it.

`onboarding/` and `settings/` were a copy-paste fork of six files. The three where the copies
carried the same **data** — the TDEE maths, the constant tables it reads, and the country list —
are now single copies in `shared/`, with `test/shared/logic/tdee_test.dart` reading the web
TypeScript to keep the third copy honest. The rest of the fork is gone: Settings' profile pages
now host the onboarding step bodies themselves (`settings/widgets/chrome/settings_step_page.dart`),
so its own form, selects, slider and `option_strip` skins were deleted rather than merged, and
it reads the profile through onboarding's `profileProvider` — one fetch, one cache.

Within a feature: `screens/` (routed pages) · `widgets/` (presentation) · `logic/` (pure
functions and context helpers) · `data/` (providers and static tables) · `providers/` (Riverpod
wiring). Widget subfolders group by sub-concern — e.g. `settings/widgets/chrome/` (the
settings stack's navigator and step-page host) and `settings/widgets/profile/`
(the profile card and its photo sheet). There is no `controls/` or
`panels/`: both held widgets, and naming them otherwise hid them from the 200-line widget
budget.

Two sub-concern names are shared vocabulary rather than per-feature invention. `states/` is a
surface's loading / error / empty views — circle, dashboard and nutrition all use it, matching
the web's `components/nutrition/states/`. `chrome/` is a surface's own furniture: the settings
tab's one top bar and its nested navigator, the dashboard's week strip, section labels and meal
FAB.

The Flutter tree has no barrels. `shared/widgets/widgets.dart` re-exported seven modules and hid
who depended on what — three of the seven had no direct importer left anywhere. A module may
re-export a file **in its own folder** (its public entry speaking for its internals); it may not
re-export another folder's module, which is what `card_skeletons.dart` and
`friend_list_skeleton.dart` were doing with `shared/widgets/feedback/skeleton.dart`.

## Supporting trees

| Folder | Concern | Status |
|---|---|---|
| `scripts/_lib/` | helpers shared by the scripts themselves | ok |
| `scripts/assets/` | brand and PWA asset generation, and the Koboyo illustration generator | ok |
| `scripts/assets/filled-icons/` | [Kallo Filled](FILLED_ICONS.md) drawings, Lucide inventory, export tools and offline comparison gallery. | ok |
| `scripts/bench/` | cost, KPI and baseline SQL rollups | ok |
| `scripts/ci/` | CI gates, including `check-structure/` (the structure gate: sizes, folders, test placement, barrels and folder layout), `check-comments/` (the comment ratchet) and `check-conventions/` (the convention ratchet: import, route config, migration and library rules) | ok |
| `scripts/cloud-run/` | Cloud Run deploy and smoke checks | ok |
| `scripts/data/` | one-off data pipelines: `usda/`, `vtn_fct/`, `translate-usda-vietnamese/`; `food-cards/` (card seed SQL and sync, and `search-artifact/`, the deploy-time builder of the card search artifact) | ok |
| `scripts/db/` | backfills and coverage probes run against a live database | ok |
| `scripts/dev/` | local developer conveniences | ok |
| `scripts/enrich/` | NIN food enrichment ingestion | ok |
| `scripts/ops/` | scheduled and manual production operations | ok |
| `scripts/seo/` | search-engine notifications: the IndexNow submitter (its key file is in `public/`) | ok |
| `supabase/migrations/` | append-only SQL ledger — flat by CLI contract (§7) | exempt |
| `i18n/` + `messages/` | next-intl config and message catalogues | ok |
| `content/docs/{en,vi}/` | user-facing MDX documentation | ok |
| `docs/` | engineering runbooks; `docs/adr/` holds the architecture decision records that replace code comments, `REVIEW_RULES.md` what reviewers follow | ok |
| `apps/docs/mobile/` | mobile-specific runbooks | ok |
| `apps/kallo-proxy/` | the `kallo-proxy` Cloudflare Worker in front of Cloud Run (forwarding, per-IP flood breakers, cached copies of public pages for crawlers); deployed by hand with wrangler | ok |

---

## Standing decisions

Context and decision, all active. A new decision a future editor would otherwise undo gets an ADR in `docs/adr/`.

| Decision | Why / tradeoff |
|----------|----------------|
| Diacritic queries → `search_text`, ASCII → `search_text_ascii` | Diacritics are load-bearing; routing complexity preserves meaning |
| `BoundedNutrition {low,mid,high}` in the pipeline; flat numerics in persisted meal history | Uncertainty preserved during estimation without bloating rows |
| One-shot SSE ReadableStream (no WebSocket); raw fetch for the SSE consumer (no TanStack) | Serverless-compatible; purpose-built state machine beats fighting the abstraction |
| 768-dim `gemini-embedding-001` vectors | Better multilingual quality |
| Locket-style link invites instead of `@handle` search | No discovery surface; forwarded-link risk mitigated by remove-friend, which withdraws consent (`friend_removals`: the removed person's accept of the remover's link is refused until the remover accepts theirs). A handle someone gave up is never reissued to anyone else (`released_handles`), so an old link cannot reach a stranger |

---

## Enforcement

`bun check:structure` checks file size (400 hard / 200 component, 100–200 target), folder size
(≤10 direct source files), test placement (`__tests__/`, and no dot folder, which `bun test` skips), barrel files and folder layout (a file
named like its sibling folder, a subfolder in `supabase/migrations`, and the Flutter rules: no
`lib/data/`, `controls/` or `panels/`, no loose file at a feature's root, no export-only file, no
layer folder under `test/features/<feature>/`). Size and folder rules are ratcheted against
`file-size-baseline.json`; the rest fail outright. `bun check:conventions` checks what a file
says (imports across layers, route config exports, what `hooks/` exports, migration
`search_path`, banned libraries, repo paths named in docs) against
`conventions-baseline.json`. CI and the push gate run both.

Every `split` above is tracked work. When a folder reaches one concern, change its row here in
the same commit.
