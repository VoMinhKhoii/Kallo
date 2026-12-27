# 0048. An email account starts when its code is entered

Status: Accepted (2026-12-26)
Code: `lib/infra/supabase/account-start.ts` (`accountStartedAt`), `lib/infra/auth/verified-user.ts` (`verifyUser`), `app/api/supabase-proxy/_lib/session-reply.ts` (`withAccountStart`), `app/[locale]/(app)/layout.tsx` (`SessionAppShell`), `apps/mobile-flutter/lib/services/auth/first_session.dart` (`isFirstSession`)

## Context

A new account gets onboarding opened for it during its first session. Web and the app both recognise that session by a sign-in within 60 seconds of `created_at`.

Supabase Auth creates an email account when it sends the code, and the code works for 10 minutes. Someone who took more than a minute to enter it counted as a returning user and never saw onboarding.

`email_confirmed_at` is set once, when the first code is entered, about 20 ms before `last_sign_in_at`. Apple and Google accounts are confirmed as they are created. The launch engine already counts an account from this time.

The saved onboarding step cannot answer the question. Closing the wizard saves nothing, so an account at step 0 may have dismissed it or may never have seen it.

## Decision

- An account starts at `email_confirmed_at`, or at `created_at` when there is none.
- The auth proxy puts that time in `user.created_at` of every successful `/token` and `/verify` reply. App builds already installed compare `created_at` on the phone, and every release build signs in through the proxy, so they get the fix without an update.
- Accounts confirmed before 2026-12-26 (Vietnam time) keep `created_at`. Without that line, older accounts still in their first session with onboarding unfinished would have it opened for them.

## Consequences

- Passing `created_at` through the proxy unchanged brings the bug back in the app, for old and new builds.
- Changing only the `/verify` reply is not enough. The app takes the user from each token refresh, so an hour into a session it would stop counting as the first one and the router would close the wizard.
- A build that talks to Supabase directly, as `tool/run_dev.sh` does, still has the old behaviour.
