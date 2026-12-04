# 0027. The settings dialog keeps its state in the URL and its form in the app shell

Status: Accepted (2026-12-02)
Code: `hooks/settings/use-settings-dialog.ts` (`useSettingsDialog`, `useSettingsLink`, `PUSHED_MARK`), `hooks/settings/use-return-focus.ts` (`useReturnFocus`, `rememberSettingsOpener`), `hooks/settings/use-optimistic-preference.ts` (`useOptimisticPreference`), `hooks/profile/use-profile-form.ts` (`useProfileForm`)

## Context

Settings on the web is a dialog over whatever page the user is on, not a page of its own. Back has to close it, a reload has to keep it open, and old `/settings` links have to land in it. The profile form inside it is mounted in the app shell for the whole session, so closing the dialog keeps unsaved edits.

## Decision

- The open state and page live in the URL as `?settings=<page>` (`SETTINGS_PARAM`). `page` is null when the dialog shows no particular page: the default page on desktop, the page list on phones.
- `writeParam` uses native `history.pushState` and `replaceState`. Next syncs `useSearchParams` to those without a server round trip, so switching pages never re-renders the page behind the dialog. Each call passes a fresh state object, because Next copies its own keys into a new one but passes a state that already has them straight through without syncing the URL.
- `open` pushes an entry marked with `PUSHED_MARK` (`kalloSettingsPushed`), and `show` switches page with a replace, so page switches do not stack history. `close` steps back when the current entry carries the mark, so Back after a close never reopens the dialog. The mark is kept on the history entry, not in memory: an entry replaced since then (a language switch inside the dialog) loses it, and `close` then drops the param instead of stepping back to the old URL. `hooks/settings/__tests__/use-settings-dialog.test.ts` covers that language-switch case.
- `useSearchParams()` returns null outside an App Router tree, which is how component tests render the nav, so the hook reads it with `?.`.
- `useSettingsLink` opens the dialog in place on a plain click. A cmd, ctrl or middle click still follows `/settings`, which redirects into the dialog in the new tab.
- The dialog has no Radix Trigger, because it opens from the URL, so `useReturnFocus` does the focus work. On open it focuses the dialog itself rather than its first control, since a deep link's first rail item would show a focus ring it has no claim to. On close it hands focus back to the opener if that is still on the page. Settings usually opens from an item in a menu or sheet that closes as the dialog opens, so `openerOf` prefers the control whose `aria-controls` names that popup, and `rememberSettingsOpener` records it at click time, while the menu is still mounted.
- `useProfileForm` adopts a profile that changed elsewhere with `form.reset(defaultValues, { keepDirtyValues: true })`, because the long-lived form gets new props instead of a fresh mount. After a save it calls `router.refresh()`, since the shell holds the profile the dialog opened with and the page behind the dialog may show the old target. Its `saving` ref is set synchronously, so a second submit (Enter while Save is pending) cannot start a save that races the first and lands older values last.
- `useOptimisticPreference` backs the switches that save on change (Circle auto-share, meal reminders), outside React Hook Form, like the language row. It flips at once and rolls back with a toast if `save` fails. A value changed on another device arrives as a new prop while the row stays mounted, so the hook adopts it unless a toggle of its own is in flight. After a save it calls `router.refresh()`, because the row remounts from the shell's profile each time its page opens.

## Consequences

Holding the open state in React state loses Back-to-close and reload. Tracking the pushed entry in memory makes `close` step back to a URL in the old language. Dropping `keepDirtyValues` or the refreshes shows stale values or wipes unsaved edits. Using `isPending` as the double-submit guard leaves a window where two saves race.
