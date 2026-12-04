# 0031. An action that leaves the page on success keeps its trigger disabled

Status: Accepted (2026-12-02)
Code: `hooks/ui/use-async-action.ts` (`useAsyncAction`, `keepPendingOnSuccess`), `hooks/auth/use-sign-out.ts` (`useSignOut`)

## Context

Some buttons navigate away when they succeed: sign out, account deletion. Between the action resolving and the page unloading there is a short window in which the old page is still interactive.

## Decision

- `useAsyncAction` takes `keepPendingOnSuccess`. With it set, a successful run leaves `pending` true, so the trigger stays disabled through the page unload instead of briefly re-enabling. A failure always clears `pending`, logs with `logLabel` and toasts `errorMessage`.
- `useSignOut`, used by the desktop user menu and the mobile account sheet, follows the same rule on its own: success never resets `signingOut`, because the page is leaving. A failure keeps the user where they are, shows `signOutError` and re-enables the control.

## Consequences

Resetting the pending flag in a `finally` re-enables the button for a moment before the navigation, and a second click in that moment starts the action again.
