# 0002. Web Google sign-in clicks a hidden GIS button and falls back to the redirect

Status: Accepted (2026-12-02)
Code: `hooks/auth/use-google-identity.ts` (`useGoogleIdentity`, `POPUP_SETTLE_MS`), `components/auth/google-sign-in-button.tsx`

## Context

Google sign-in on the web asks Google Identity Services (GIS) for an ID token and passes it to `signInWithIdToken`, the same call the Flutter flow in `auth_form_controller.dart` makes. Bouncing the browser through GoTrue's `/authorize` would label Google's picker with the Supabase project domain; the ID token flow keeps it on kallo.fit. `docs/PROD_DOMAIN_SETUP.md` covers the Google Cloud side: the Authorized JavaScript origins and `GOOGLE_WEB_CLIENT_ID`.

GIS has no API to open the account picker from code. Its documented pattern for custom-branded buttons is to render GIS's own button and forward a click to it. A lot can go wrong with that: the script is blocked, the client ID is unset, the origin is not allowed, or Google changes the button markup.

## Decision

- `useGoogleIdentity` renders the GIS button into a container that the caller clips and hides by opacity. GIS refuses to render into a detached or `display:none` node, and its button is the only way to open the picker.
- Every node in that container with `[tabindex]` or `[role="button"]` gets `tabIndex = -1`. The auth dialog traps focus, and an invisible tab stop would strand keyboard users on a control they cannot see. The styled button is the real control.
- `openPicker` and `signIn` return `false` when there is no clickable GIS button, and the caller then takes the redirect flow, which still signs the user in. Each fallback logs why: an unset `GOOGLE_WEB_CLIENT_ID` warns at mount, and a missing button warns with the origin, because the usual cause is GIS logging `[GSI_LOGGER]: The given origin is not allowed for the given client ID` and rendering nothing. Without those warnings the only symptom is a Supabase-branded consent screen, which looks the same as the code never having been deployed.
- GIS gets the hashed nonce from `createNoncePair`, and `signInWithIdToken` gets the raw one. Supabase re-hashes the raw nonce and compares it with the token's claim.
- The GIS callback is registered once, at mount. It calls `exchangeRef.current`, which an effect points at the latest `exchange`, so the callback never closes over stale state. The ref is assigned in an effect and never during render; the callback only fires after a click, so it always reads a committed `exchange`.
- `exchange` catches thrown errors as well as the returned `error`. `createClient()` throws outright on a missing Supabase URL, and supabase-js rethrows anything that is not an `AuthError`. GIS calls `exchange` as `void exchange(...)`, so an unhandled rejection would leave the button spinner running with no message.
- On success with a safe `next`, the hook does a hard navigation (`window.location.assign`) as the password flow does, so the server re-reads the fresh session cookie on an invite page. Otherwise it pushes `/logging`.
- The picker is a separate window. Closing it without choosing an account returns focus to the page and fires no callback. `signIn` adds a one-time `focus` listener that clears the spinner after `POPUP_SETTLE_MS` (250 ms), so a credential callback racing the focus event lands first. `exchangingRef` is true from credential-received until navigation, so the focus watcher never clears a spinner that a live token exchange owns. `error_callback` also clears it when Google blocks or closes its popup, but only on a best-effort basis; the focus watcher is the path that always runs.
- The effect cleanup calls `container.replaceChildren()`. React re-runs effects on remount, and without it the second run appends a second GIS button to the same container.

## Consequences

Removing the opacity trick, the `tabIndex` loop or the fallback breaks sign-in or keyboard access in ways that only show up on a real origin. Dropping `exchangingRef` or `POPUP_SETTLE_MS` lets the spinner clear in the middle of a token exchange. Sending the hashed nonce to Supabase fails every sign-in. If GIS changes its markup, users still sign in through the redirect, with `…supabase.co` on the consent screen.
