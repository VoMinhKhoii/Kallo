# Email

Every email the app sends is composed by code in this repo and goes out
through **Amazon SES**, or through Cloudflare Email Sending (beta, Workers Paid
plan) or Resend when SES is over quota, down or refuses our account
("Providers and fallback"). The admin console can replace the text of any
automatic email ("Editable templates"); no provider dashboard templates
anything.

## Layout

```text
lib/infra/email/config.ts          — sender identity, send timeout
lib/infra/email/providers.ts       — the provider registry and order, "is it configured?"
lib/infra/email/client.ts          — Cloudflare Email Sending REST call (importable with no token)
lib/infra/email/resend-client.ts   — Resend REST call
lib/infra/email/ses-client.ts      — Amazon SES v2 call, SigV4-signed
lib/infra/email/send.ts            — the only send seam: sendEmail({ to, message })
lib/infra/email/template-overrides.ts — swaps in an admin-edited template
lib/infra/email/template-defaults.ts  — writes the built-in templates to email_templates
lib/infra/email/auth-email.ts      — Supabase hook payload → the emails to send
lib/infra/email/templates/   — plain HTML builders returning { subject, html, text, template }
app/api/auth/send-email/     — the Supabase "Send Email" auth hook endpoint
```

Templates are plain functions, not React Email: they render outside the React
tree and outside next-intl's request scope, so copy lives inline in the
template file as a `Record<'en' | 'vi', …>` and colours are literal hex (email
clients have no CSS variables — the same constraint the Satori OG route has).

All built-in templates share a single adaptive card. The transparent wordmarks
in `public/email/` sit inside the card with empty alt text to keep the inbox
snippet clean. The support address and website sit below the card. Codes and
draw numbers use lining figures with system fallbacks. The button is black
with white text and a 12px radius, and cream in dark mode. Launch emails
(`templates/letter.ts`) end with “Warmly, The Kallo team” or “Thân mến, Đội
ngũ Kallo”, then the button's fallback link.

Launch, prize and mission mail read `user_profiles.preferred_locale` and
`public_profiles.display_name` when the scheduler claims the email. English is
the default. The optional `{{greeting}}` variable includes punctuation. Blank
names and email addresses produce “Hi,” or “Chào bạn,”. Waitlist emails use
the signup language and a generic greeting. Admin alerts stay in English.

## Cloudflare

`client.ts` POSTs to
`https://api.cloudflare.com/client/v4/accounts/<CLOUDFLARE_ACCOUNT_ID>/email/sending/send`
with `CLOUDFLARE_EMAIL_API_TOKEN` (an API token with **Account · Email Sending ·
Edit** and nothing else). There is no SDK; it is one `fetch`.

What it does differently from a queue-first provider, and what `sendEmail`
does about it:

- **It answers only after trying the recipient's mail server.** Measured from
  a dev machine to Gmail on 2026-10-25: 1.0–2.5 s for `mail.kallo.fit`, 3.3 s
  on a cold connection, 6.9 s at worst. The answer says per recipient whether the email
  was `delivered`, `queued` (Cloudflare keeps trying), a `permanent_bounce`,
  or suppressed (on the account's suppression list after an earlier bounce or
  complaint). The last two are still HTTP 200, so `sendEmail` checks for them
  and throws. Lift a suppression in the dashboard (Email Sending →
  Suppressions).
- **Dropping the request cancels the send.** So the send deadline
  (`EMAIL_SEND_TIMEOUT_MS`, 4 s) stops *waiting* and never aborts: past it,
  `sendEmail` counts the email as sent (`id: null`), the request keeps running,
  and a failure that lands later is logged as `failed after the deadline`.
- **No idempotency key and no tags.** A caller that sends twice gets two
  emails.

Limits (account-wide, shared with SMTP): 3,000 emails a month are included in
Workers Paid, then $0.35 per 1,000; a daily quota that starts low and grows
with reputation (raise it in the dashboard → Manage account → Limits →
Daily sending quota → Request); 50 recipients and 5 MiB per message. Quota is
not reported in the API response, so watch the dashboard. Read it with
`GET /accounts/<id>/email/sending/limits`; it was 200 a day on 2026-12-24, and
a raise to 10,000 a day was requested that day.

## Providers and fallback

`providers.ts` is the registry: each provider is one client file
(`client.ts` for Cloudflare, `resend-client.ts`, `ses-client.ts`) plus one
entry with an id, a label, a `configured()` check and a `post()` that returns
the shared `ProviderSendResponse`. `sendEmail` tries the configured providers
in `EMAIL_PROVIDER_ORDER` (comma-separated ids, default
`ses,cloudflare,resend`) and moves to the next one when a provider answers
401, 403, 408, 429 or 5xx or cannot be reached, with whatever is left of the
4 s deadline. So a closed account or a revoked key falls back too. A request rejected as invalid and an address that bounced are not
resent. To add a provider: write its client returning `ProviderSendResponse`
(map its quota and throttling errors to status 429), add it to
`EMAIL_PROVIDERS`, and add its id to the order.

Amazon SES (`ses-client.ts`) signs one POST to the SES v2 API with AWS
Signature Version 4, so there is no SDK. It reads `SES_ACCESS_KEY_ID`,
`SES_SECRET_ACCESS_KEY` and `SES_REGION` (default `ap-southeast-1`) and maps
SES's throttling, quota and paused-sending errors to 429. It does the same for
"Email address is not verified", which SES answers for ordinary recipients if
the account ever drops back to the sandbox: the next provider is tried, and a
launch email stays queued if no provider takes it. The keys belong to
the IAM user `kallo-ses-sender` (AWS account 678117253939), which may only send
from `@mail.kallo.fit`. `mail.kallo.fit` is verified in SES with Easy DKIM
(three `*._domainkey.mail` CNAMEs). Production access was approved on
2026-12-07, and the limit was 50,000 emails a day at 14 a second on
2026-12-24. SES costs $0.10 per 1,000 emails. The AWS account has been on the
paid plan since 2026-12-24. A $5 monthly AWS budget alerts founder@kallo.fit.

Resend sends from the same `mail.kallo.fit` address: its DKIM
(`resend._domainkey.mail`) and return-path (`send.mail`) records are still in
DNS from before the move to Cloudflare. The free plan allows 100 emails a day
and 3,000 a month; past that it also answers 429 and queues nothing. Resend
Pro ($20 a month) has no daily cap.

Cloudflare Email Sending is for transactional email only. Marketing sends,
such as a launch announcement to the waitlist, are campaigns in the admin
console's Email tab (admin.kallo.fit), which sends them through Resend.

## Editable templates

Every automatic email carries a template key (`templates/ref.ts`, catalog in
`templates/catalog.ts`). On each 15-minute tick the app writes its built-in
version of each template, in both languages and with `{{placeholders}}` for
the per-send values, to `public.email_templates` (`template-defaults.ts`). The
admin console's Email tab edits the `override_*` columns. When an override is
enabled, `sendEmail` sends it with the placeholders filled in (HTML-escaped in
the HTML) instead of the built-in version (`template-overrides.ts`). An
override missing a required placeholder, such as `{{code}}` in the sign-in
email, is ignored and the built-in version goes out. Overrides are cached for
a minute; if they cannot be read within 250 ms, the built-in version goes
out.

## Auth email

Supabase Auth used to compose and send these itself. It no longer does. With
`[auth.hook.send_email]` enabled (`supabase/config.toml`, and Authentication →
Hooks in the dashboard), GoTrue POSTs a signed payload to
`/api/auth/send-email`, and we render and send it.

Three constraints the handler exists to satisfy:

1. **Link shape.** Emails must point at `https://kallo.fit/auth/verify?…`, never
   at `…supabase.co/auth/v1/verify`, which is blackholed on many Vietnamese
   networks (see the header comment in `app/auth/verify/route.ts`). That route
   accepts only `type ∈ {email, recovery, email_change}`, so
   `lib/infra/email/auth-email.ts` maps GoTrue's wider `email_action_type` vocabulary
   onto those three. `app/api/auth/send-email/__tests__/route.test.ts` locks the mapping.
2. **Status codes are an API.** Supabase retries a hook that answers 429 or 503
   and converts 400/403 into a non-retried 500. A transient provider failure must
   therefore surface as 503 — never as a 4xx.
3. **It runs inside the auth transaction**, and Supabase gives the whole hook
   invocation 5 s. `sendEmail` stops waiting at `EMAIL_SEND_TIMEOUT_MS` (see
   above), and the email-change flow sends its two emails in parallel so both
   fit.

### Codes, not links

Email sign-in is code-only (`docs/AUTH_SECURITY.md`), so the emails that sign
someone in carry the 6-digit code and no link (`templates/auth-otp.ts`, kind
`signin`, the code also in the subject): GoTrue's `magiclink`/`email` actions,
and `signup` from a code-capable client. A link tapped on a phone would sign
the reader in to Safari, not to the app.

A `signup` confirmation is still a **link** when it comes from an iOS build
released before code sign-in: those sign up with a password, pass no
`emailRedirectTo`, and have nowhere to type a code. Every code-capable client
(web, current iOS) sends `emailRedirectTo` with a locale-prefixed `next`, so its
absence is the marker (`wantsLink` in `auth-email.ts`). That only works while
GoTrue keeps the redirect, i.e. while it is on the Redirect URLs allow-list
(`https://kallo.fit/**`, `https://www.kallo.fit/**`; `localhost` in
`supabase/config.toml`) — a refused redirect becomes `site_url` and loses the
`next`. Old builds' password resets still get the reset link to
`/reset-password`, and invites and email changes stay links.

Every note says the code or link expires in **10 minutes**: Supabase's
`otp_expiry` must be 600 s (dashboard → Authentication → Providers → Email).

For existing accounts the signed user ID selects the saved EN or VI profile
language. A missing preference, failed lookup or timeout after 150 ms falls
back to the locale in the redirect’s `next` parameter and then English. Signup
and invite skip the lookup. Auth messages never include the display name.

### Rollback

Disable the Send Email hook in the Supabase dashboard. Auth email immediately
falls back to Supabase's own sender; no deploy is involved. The commented-out
`[auth.email.smtp]` block in `supabase/config.toml` is the second-line fallback
(Cloudflare's SMTP relay) if the built-in sender's rate limit is too tight.

## Waitlist email

The landing-page waitlist is for Android, which is not on Google Play yet;
iPhone visitors get the App Store button (`lib/app-links/app-store.ts`).
It is double opt-in: the signup POST stores an
unconfirmed row and sends a confirm link; following that link is what sets
`confirmed_at` and triggers the welcome email. See `lib/domain/waitlist/`.
Signup waits to a fixed 4.5-second minimum whether it sends or skips a
confirmation. Sends stay inside the request; failures clear the sent marker
where possible and are logged and reported without changing `{ok:true}`.
The canonical mailbox shares a recipient budget and rolling five-minute
cooldown across Gmail aliases, while delivery keeps the submitted address
(normalised for storage). See `docs/RATE_LIMITING.md`.

## Launch emails

Each launch email's button opens one localized app page: the welcome and the meal reminder `/logging`, the Circle reminder and both mission completions `/circle`, the prize `/dashboard` (`lib/infra/email/templates/launch.ts`). The same HTTPS link opens the matching screen through iOS Universal Links or Android App Links on supported installs (`lib/app-links/associations.ts`). On desktop or without a registered handler, the web app returns the reader to the destination after sign-in.

The launch engine sends the welcome + lucky number email, the prize email and the mission emails from the 15-minute scheduler, at most 60 per run, and stops for the run when every provider is over quota so sign-in codes keep what is left. The waitlist launch announcement is an admin campaign, not one of these. See `docs/LAUNCH.md`.

## Content-report alerts

`POST /api/v1/reports` stores the report, then — after the response, via
`after()` — emails every `ADMIN_EMAILS` address with
`lib/infra/email/templates/content-report.ts` (English only; it goes to the
team). `lib/actions/moderation/report-alert.ts` never throws: a send failure
or an empty `ADMIN_EMAILS` is logged, and the report stays in
`content_reports` with status `open` for triage. A repeat report of the same
target by the same person does not alert again.

## Local development

`CLOUDFLARE_EMAIL_API_TOKEN`, `RESEND_API_KEY` and the SES keys are
intentionally **unset** locally. With no provider configured, `sendEmail`
logs and returns `{ id: null, skipped: true }` instead of throwing, so
sign-up and the waitlist work end-to-end offline — you just don't get mail.

To exercise real delivery:

1. Put `CLOUDFLARE_EMAIL_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` and
   `SEND_EMAIL_HOOK_SECRET` in `.env.local`.
2. Set the same secret where `supabase start` can see it, since
   `supabase/config.toml` reads `secrets = "env(SEND_EMAIL_HOOK_SECRET)"`.
3. `bun dev` — the hook URI points at `host.docker.internal:3000` so the Auth
   container can reach it.
4. To make signup actually require a confirmation email, flip
   `enable_confirmations = true` under `[auth.email]`. It is `false` by default
   so local sign-up doesn't dead-end when no key is configured.

Note that Inbucket (`http://localhost:54324`) stays **empty** once the hook is
on — that is the proof GoTrue stopped sending and the hook took over.

Sends to a **verified destination address** in the Cloudflare account are free
and skip the quota, so use one for testing.

## Deployment

`CLOUDFLARE_EMAIL_API_TOKEN`, `RESEND_API_KEY`, `SES_ACCESS_KEY_ID`,
`SES_SECRET_ACCESS_KEY` and `SEND_EMAIL_HOOK_SECRET` come from Secret Manager
(`kallo-prod-cloudflare-email-api-token`, `kallo-prod-resend-api-key`,
`kallo-prod-ses-access-key-id`, `kallo-prod-ses-secret-access-key`,
`kallo-prod-send-email-hook-secret`) — see `docs/GOOGLE_CLOUD_RUN.md`. The
Resend key and the SES user are send-only.
`CLOUDFLARE_ACCOUNT_ID` is the `R2_ACCOUNT_ID` repo variable (same account).
Domain onboarding, the hook URI, and the required Cloudflare WAF skip rule are
in `docs/PROD_DOMAIN_SETUP.md` §7b.

## Sender domain and anti-spoofing

Every sender must stay on `mail.kallo.fit`: Cloudflare's DKIM signature for
that domain (`cf-bounce._domainkey.mail.kallo.fit`) is what makes our mail pass
DMARC. Nothing sends as the apex `@kallo.fit`, and the DMARC policy is being
staged to `p=reject` on that assumption. Before adding a new sender or
pointing `EMAIL_FROM` at another domain, read `docs/EMAIL_AUTHENTICATION.md`
(sender inventory, SPF/DKIM/DMARC records, rollback).
