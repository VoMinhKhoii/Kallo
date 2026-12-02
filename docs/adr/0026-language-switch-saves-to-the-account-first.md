# 0026. A language pick on the web is saved to the account before the page switches

Status: Accepted (2026-12-02)
Code: `hooks/profile/use-account-locale-switch.ts` (`useAccountLocaleSwitch`), `hooks/profile/use-locale-switch.ts` (`useLocaleSwitch`), `lib/seo/locale-switch.ts` (`localeSwitchPath`)

## Context

An account holds one language. Push text is written in it and the phone app follows it. If the web switched first and saved second, a failed save would leave the web showing a language the account does not hold.

## Decision

- `useAccountLocaleSwitch` saves `preferredLocale` with `saveOnboardingScreen(1, …, { advance: false })` and switches the page only after the save succeeds. A failed save leaves everything as it was and shows `profilePanel.saveError`.
- The optional `show` callback runs after the save and just before the switch. It is the place for anything that reflects the pick on screen.
- A pick made while another save is running is ignored (`saving` ref), so two saves never race.
- `useLocaleSwitch` keeps the query string (`window.location.search`). The settings dialog lives in it (`?settings=`, see [ADR 0027](0027-settings-dialog-state-lives-in-the-url-and-the-shell.md)), and switching language from inside the dialog should leave it open.
- It switches through `localeSwitchPath`, so a page with no twin in the other language (a dish, an English-only page) goes to the nearest page that exists instead of a 404.

## Consequences

Switching before the save can show a language the account does not hold, and push text then arrives in another one. Dropping the query string closes the settings dialog on every language change. Building the target path by swapping the locale prefix sends some pages to a 404.
