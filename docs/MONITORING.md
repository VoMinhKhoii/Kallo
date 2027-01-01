# Monitoring: Sentry (errors) + PostHog (product analytics)

Two tools, both on the web app and the Flutter app. Sentry is in its **US region** (the
existing `vo-minh-khoi` organisation, which cannot change region); PostHog is on its
**EU cloud**:

| | Sentry | PostHog |
|---|---|---|
| Answers | "What broke, for whom, since which release?" | "What do people do, and where do they drop off?" |
| Sends | Unhandled + reported errors; 10% of web traces (URLs scrubbed); no mobile tracing | The typed events below, plus page/screen views |
| Never sends | Request bodies, cookies, headers, query strings, email, IP, screen recordings | Meal text, body metrics, email, clicks (no autocapture), screen recordings |
| Off when | `NEXT_PUBLIC_SENTRY_DSN` / `SENTRY_DSN` is empty | `NEXT_PUBLIC_POSTHOG_KEY` / `POSTHOG_KEY` is empty |

Both are **key-gated no-ops**: local dev, CI and tests send nothing unless a key is set.
They are listed as providers in the privacy policy (`content/docs/{en,vi}/legal/privacy.mdx`
§2, §4, §5, §9, §12). Change what they collect → update the policy in the same PR.

## Setup (one-time, by a person)

1. **Sentry**: done. The `vo-minh-khoi` organisation (US region) already has two projects,
   `kallo-web` (Next.js) and `kallo-mobile` (Flutter). Each DSN is under Settings →
   Projects → *project* → Client Keys (DSN). A region is fixed when an organisation is
   created; moving to the EU means a new organisation plus changing the `connect-src`
   host in `lib/infra/security/csp.ts` and §5/§9 of the privacy policy.
   - Settings → Subscription → set the on-demand / pay-as-you-go budget to **$0** so the
     free tier can never bill.
   - Done: an Organization Auth Token `kallo-ci-sourcemaps` (scope `org:ci` — source-map
     upload and releases only) is stored as the `SENTRY_AUTH_TOKEN` secret.
2. **PostHog**: done. The `Kallo` organisation on eu.posthog.com (**EU cloud**) has one
   project ("Default project") for both clients; its key (`phc_…`) is under Settings →
   Project → General. Autocapture and exception autocapture are off; session replay
   was never on.
   - Settings → Project → turn **Session replay OFF**, **Autocapture OFF**,
     **Exception autocapture OFF** (the code pins these off too; this keeps the dashboard
     honest).
   - Billing → set a billing limit of **$0** per product.
3. **GitHub → Settings → Secrets and variables → Actions** (all of these are set):

   | Kind | Name | Value |
   |---|---|---|
   | Variable | `NEXT_PUBLIC_SENTRY_DSN` | `kallo-web` DSN |
   | Variable | `NEXT_PUBLIC_POSTHOG_KEY` | PostHog key |
   | Variable | `SENTRY_ORG` / `SENTRY_PROJECT` | org slug / `kallo-web` (source maps only) |
   | Secret | `SENTRY_AUTH_TOKEN` | org auth token (source maps only) |
   | Variable | `KALLO_SENTRY_DSN` | `kallo-mobile` DSN (iOS TestFlight lane) |
   | Variable | `KALLO_POSTHOG_KEY` | PostHog key (iOS TestFlight lane) |

   DSNs and PostHog keys can only *submit* data, which is why they are variables and are
   baked into client bundles. The auth token can read and write your Sentry org: it is a
   secret, passed to `docker build` as a BuildKit secret, so it is never in an image layer.
4. Merge → the next CI image build picks the web keys up; the next TestFlight build the
   mobile ones. Nothing else is needed: the prod deploy sets `SENTRY_ENVIRONMENT=production`.

Local: put the same names in `.env.local` (web), or export `POSTHOG_KEY` / `SENTRY_DSN`
before `bun dev:mobile` (Flutter).

## Where the code lives

**Web**
- `instrumentation.ts`: server + Edge Sentry init, `onRequestError` (uncaught route /
  Server Component / Server Action errors).
- `instrumentation-client.ts`: browser Sentry init. PostHog is not started here: it
  is imported and initialised on the first `track`/identify call (`loadPosthog`).
- `lib/infra/telemetry/telemetry-url.ts`: every outgoing URL → origin + route template
  (`/vi/invite/abc?ref=x` → `/vi/invite/:param`), built on `routeTemplate`
  (`lib/infra/route-template/`), the same position-based redaction CSP reports use.
- `lib/infra/telemetry/monitoring/`: `sentry-options.ts` (config shared by every runtime)
  and `scrub.ts`: `scrubEvent`, `scrubTransaction` (span attributes, span and transaction
  names) and `scrubBreadcrumb` (drops console breadcrumbs; allowlists data),
  `reportError(error, scope, { redactMessage })` for errors that are caught (error
  boundaries; the analyze-meal stream, which skips expected `NonFoodError`s and redacts
  messages, since they can quote meal text). `lib/core/errors/serialize.ts` reports unknown 500s directly.
  `lib/core/errors/safe-error.ts` strips Drizzle's bound parameters at reporting
  and stdout call sites, retaining query text, SQLSTATE/driver code and safe
  stack frames. `onRequestError` uses the same boundary. The final event scrubber
  also cuts every exception value at `\nparams:` and redacts linked database
  cause messages, which can quote values independently. Raw SDK database captures
  drop stack traces because multiline parameters can resemble frames; errors
  already sanitized by `safeError` retain their safe frames.
- `lib/infra/telemetry/analytics/`: PostHog init (`before_send` rewrites every property
  whose name ends in url / referrer / pathname; `/flags` requests off), `events.ts` (the
  event list), `track()`.
- `components/providers/telemetry-identity.tsx`: one Supabase auth listener → PostHog
  identify/reset + Sentry user (opaque account id only), and the `$pageview`s, sent only
  after that first identify/reset (PostHog's own init-time pageview is off).
- `app/global-error.tsx`: catches errors in the root layout itself.
- `lib/infra/security/csp.ts`: `connect-src` allows `*.ingest.us.sentry.io`,
  `eu.i.posthog.com`, `eu-assets.i.posthog.com`.

**Flutter** (`apps/mobile-flutter/lib/`)
- `main.dart`: boots inside `runWithMonitoring` (Sentry catches startup crashes), then
  `Analytics.setup(signedInUserId:)`, which reconciles PostHog's persisted identity with
  the restored Supabase session (identify or reset) before anything is captured.
  Lifecycle events, iOS rage-click capture, push capture (also opted out in
  `Info.plist` / `AndroidManifest.xml` for cold starts) and flag preloading are off.
- `services/monitoring/monitoring.dart`: Sentry init (no tracing; print, tap, HTTP and
  native auto-breadcrumbs all off), `scrubEvent`, `setMonitoringUser`.
- `services/analytics/`: the PostHog facade, `analytics_events.dart`, and
  `screen_tracking.dart` (one screen view per go_router route PATTERN).
- `app.dart` `_syncSession`: identity for PostHog + Sentry on sign-in / sign-out.
- PostHog's native auto-init is disabled in `AndroidManifest.xml` and `Info.plist`.

## Events

| Event | Properties | Web | Flutter |
|---|---|---|---|
| `voice_meal` | `stage` (including `used` and `edited`), optional `elapsed_ms` and `reason` (fixed codes) | Logging, Dashboard and Circle | composer and quick log |
| `meal_logged` | `method` (`ai` \| `manual`), `is_cheat` | confirm + manual save | confirm |
| `paywall_viewed` | none | the `/pricing` page is in view | paywall screen |
| `checkout_started` | `package_id` | package picked | package picked |
| `purchase_completed` | `package_id`, `status` (`paid` \| `payment_pending`) | ✓ | ✓ |
| `purchase_failed` | `package_id` | ✓ | ✓ |
| `$pageview` / `$screen` | route template (web) / go_router pattern (Flutter) | automatic | automatic |

**Adding one:** add it to `lib/infra/telemetry/analytics/events.ts` (web; the type makes `track()`
reject anything else) and `services/analytics/analytics_events.dart` (Flutter) with the
**same name**, then call `track(...)` / `analytics.capture(...)`. Properties must be
enums, counts or ids of *our* catalogue (package ids): never free text the user typed.

The [voice runbook](VOICE.md) separates submit-to-result latency from server
time in Cloud Run's `voice_transcription` event. Never attach an audio file, a
request or response body, transcribed text or draft edits to these events. A
successful transcript can still be wrong. Check how often people use and edit it.

## Alerts

- **AI spend brake tripped** (`docs/RATE_LIMITING.md` → "The AI spend brake"). The first
  refused AI call of a UTC day on each instance sends a Sentry exception named
  `AiSpendBrakeTripped` with the fingerprint `['ai-spend-brake', <day>]`, so every trip
  is a **new issue** in `kallo-web`. What reaches the owner is the project's issue
  alert rule: check **Alerts → kallo-web** has a rule that notifies on new issues (the
  rule Sentry creates by default notifies on new high-priority issues; an error-level
  exception like this one qualifies). The same text is logged as
  `[ai-spend-brake] AI spend brake tripped …` in Cloud Run, if a log-based alert is
  ever preferred.
- **AI spend at 50% and 80% of the day's limit.** An error-level Sentry exception named
  `AiSpendWarning`, one new issue per level and UTC day
  (`['ai-spend-warning', <day>, <percent>]`), so the same alert rule covers it. Act on
  it before the limit: raise it, or lower the single-call rollout in the admin console.

## Cost

Free tiers at the time of writing (check the pricing pages; they change): Sentry
Developer has 5k errors/month and one seat (Team, $26/mo, adds seats); PostHog has 1M
events/month. With $0 caps, going over the limit drops data rather than billing you.
`IGNORED_ERRORS` in `sentry-options.ts` keeps user-cancelled and flaky-network errors from
using up the error quota.

## Known gaps / follow-ups

- **Non-database exception messages are sent as written**, except where `reportError`
  uses `redactMessage` (the analyze-meal stream). Request payloads, identifying URL
  parts and console/click breadcrumbs are scrubbed. Drizzle errors retain SQL and
  driver codes only; bound values and quoted driver details must never appear in
  error reports or stdout. Never interpolate meal text, body metrics or email into
  other error messages: a scrubber cannot identify arbitrary user text.
- **Account deletion** does not yet delete the PostHog person or Sentry user data for the
  account. Events carry only the opaque id, but a full erasure should call PostHog's
  person-delete API from the deletion job (`lib/domain/account-deletion/`).
- **Ad blockers** block `*.posthog.com` / `*.sentry.io` for some visitors. A same-origin
  reverse proxy (Sentry `tunnelRoute`, a PostHog `/ingest` rewrite) would fix it, but
  needs its own route-inventory and middleware work.
- **App Store privacy label / Play data safety**: update both by hand ("Diagnostics:
  crash data" and "Usage data: product interaction", linked to the user, not used for
  tracking) before shipping a build with keys.
- **Android** release builds (`apps/mobile-flutter/tool/build_android_release.sh`) pass
  `POSTHOG_KEY` / `SENTRY_DSN` from `KALLO_POSTHOG_KEY` / `KALLO_SENTRY_DSN`, like
  `ios/fastlane/Fastfile` does.
