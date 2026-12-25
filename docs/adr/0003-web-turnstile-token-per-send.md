# 0003. Each auth email send on the web spends its own Turnstile token

Status: Accepted (2026-12-02)
Code: `hooks/auth/use-turnstile.ts` (`useTurnstile`), `hooks/auth/use-resend-code.ts` (`useResendCode`), `components/auth/email-code/email-step.tsx`, `components/auth/email-code/code-step.tsx`

## Context

Requests that send an auth email carry a Cloudflare Turnstile token, which the auth proxy checks before forwarding (`docs/AUTH_SECURITY.md`, the Turnstile row). A Turnstile token is single-use and lives 300 s. The widget refreshes an expired token by itself, but a spent one stays spent.

## Decision

- `useTurnstile` mounts one widget per form, and the form calls `reset` after every send, so the next send has a token of its own. `reset` clears `token` at once, so the form cannot send the spent token again while the widget fetches a new one.
- `useResendCode` allows one send at a time: `ready` is false while `resending`. A second click while the first send is in flight would spend the same token twice.
- `ready` also waits out Supabase's per-address cooldown (`RESEND_COOLDOWN_SECONDS`), and restarts it only when the send succeeds.
- When the check could not run (`failed`, for example a blocked script), the form sends without a token and leaves the decision to the server, as `docs/AUTH_SECURITY.md` describes.

## Consequences

Removing the `reset` call after a send, or the `!resending` guard, makes the second request carry a spent token, which the proxy refuses once `TURNSTILE_MODE` is past `monitor`. Making `ready` wait for a token even when `failed` is true locks users with blocked scripts out of email sign-in.
