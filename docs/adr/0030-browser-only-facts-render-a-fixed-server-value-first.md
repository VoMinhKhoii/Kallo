# 0030. Browser-only facts render a fixed server value first and correct it after hydration

Status: Accepted (2026-12-02)
Code: `hooks/theme/use-theme-choice.ts` (`useThemeChoice`, `useResolvedTheme`), `hooks/ui/use-is-late-night.ts` (`useIsLateNight`), `hooks/ui/use-mobile.ts` (`useIsMobile`), `hooks/ui/use-in-app-browser.ts` (`useIsInAppBrowser`)

## Context

Some values exist only in the browser: the stored theme choice, the viewer's clock, the viewport width and the user agent. The server cannot know them and must not guess. If the server and the first client render disagree, React reports a hydration mismatch.

## Decision

Each hook gives the server render, and the hydration pass, one fixed value, and the browser value takes over right after.

- `useThemeChoice` returns `system` on the server, and `useResolvedTheme` returns `light`. The stored choice takes over after hydration, so the markup matches.
- `useIsLateNight` (the 22:00 to 05:00 stretch) returns `false` on the server. The daytime pose renders on the server and in the first client pass, and React swaps in the sleeping pose on the first commit after hydration. Reading `new Date()` during SSR would mismatch whenever the two clocks disagree. It subscribes to nothing: the hour matters at render time only, and a surface still on screen past 22:00 keeps its daytime pose until something else re-renders it. `components/logging/sidebar/use-mobile-header-slot.ts` follows the same pattern, and `hooks/ui/__tests__/use-is-late-night.test.tsx` pins the server value.
- `EmptyPrompt` (`components/logging/feed/composer/empty-prompt.tsx`) greets by the viewer's hour and a random draw, so the server sends a blank line of the same height. The line starts at zero opacity, so nobody sees it empty.
- `useIsMobile` (below the `md` breakpoint, 768px) answers `false` on the server and in the hydration pass, and otherwise reads `matchMedia` synchronously through `useSyncExternalStore`, not from an effect. A component that mounts after hydration, such as a modal rendered already open, gets the right answer on its first render, so a phone never paints the desktop form and then swaps it.
- `useIsInAppBrowser` starts `false` and resolves the user agent in an effect. The auth dialog can be server-rendered open through `?auth=` or `?next=` on an invite link, so reading the user agent during render would mismatch. A component that only ever renders after this resolves true, such as the webview notice, can read the user agent synchronously instead, with no hydration risk and no flash.

## Consequences

Reading any of these values during the server render produces hydration mismatches that depend on the viewer's clock, viewport or browser. Moving `useIsMobile` to an effect makes a modal opened after hydration paint the desktop layout for a frame on phones.
