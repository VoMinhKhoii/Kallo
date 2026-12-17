# 0034. The sidebar persists only its resting state, in cookies, and rejected events touch nothing

Status: Accepted (2026-12-02)
Code: `hooks/ui/use-sidebar-state.ts` (`useSidebarState`), `lib/sidebar/state-machine.ts` (`sidebarTransition`, `acceptsSidebarEvent`), `lib/sidebar/cookies.ts`, `components/app/navigation/desktop-sidebar.tsx` (`handleAsideClick`)

## Context

The desktop rail has three states: `open`, `closed` and `peeked`, a temporary expand from hover or keyboard focus. The transition table (states, gestures, delays) is the pure state machine in `lib/sidebar/state-machine.ts`. `useSidebarState` binds it to React: it supplies the environment the machine consults (expand mode, a fine pointer, reduced motion), commits the state the machine returns, and carries out the two effects a transition can ask for, a cookie write and a delayed peek.

The rail must paint in the right state on the first frame. A state read after mount would flash.

## Decision

- Only the resting state (`closed` or `open`) and the expand mode (`click` or `hover`) are persisted. `peeked` is never stored.
- Both live in cookies (`SIDEBAR_STATE_COOKIE`, `SIDEBAR_EXPAND_MODE_COOKIE`) rather than localStorage, so the server can read them and the app layout passes `initialState` and `initialExpandMode` down. The `useState` initializers also read the client cookie synchronously and prefer it over the prop. A live write from an earlier interaction therefore wins over a default the server happened to ship, and a remount shows the latest state with no flash. `hydrated` is still exposed for consumers that want to skip motion on the first paint.
- `dispatch` checks `acceptsSidebarEvent` before anything else. A rejected event must not even cancel a pending peek. In click mode, pointer events are rejected outright, so a mouse drifting over a rail that keyboard focus peeked open does not close it, and hover-out never collapses an open rail.
- `setExpandMode` commits the new mode and writes its cookie before it dispatches, because the mode is not machine state. The event carries the new mode so the machine can resolve the sidebar state it implies, and switching from hover to click cancels a pending peek-in.
- `pinnedCollapsed` describes the resting state, so `peeked` counts as collapsed (`state !== 'open'`). `effectiveCollapsed` is the separate "draw the narrow rail" flag.
- In hover mode a click on the rail's empty space does nothing (`handleAsideClick` in `desktop-sidebar.tsx`). Before that, a click during a hover peek pinned the rail open, and the following hover-out did not collapse it. The hook's side of the invariant is that from `peeked`, a hover-out alone returns to `closed`.
- Hover and focus start a peek in the navigation and account area. The collapsed header stays put so the K can reveal the expand icon without moving the button out from under the pointer. Leaving the body for the header cancels a pending peek. Once expanded, the whole sidebar including the header keeps the peek open so the user can pin it. Tooltip triggers stay mounted through these transitions to preserve keyboard focus.
- The header button reports the visible state with `aria-expanded`. Its name describes the next action. During a preview, “Keep sidebar open” pins the visible rail. Only a pinned rail offers “Collapse sidebar”.

`hooks/ui/__tests__/use-sidebar-state.test.ts` covers the transitions. `components/app/navigation/__tests__/main-sidebar.test.tsx` covers focus and the button's accessible name and state.

## Consequences

Persisting `peeked`, or moving the state to localStorage, brings back a wrong first paint or a flash. Letting a rejected event clear the peek timer, or accepting pointer events in click mode, collapses a rail the user opened by keyboard. Treating `peeked` as not collapsed in `pinnedCollapsed` makes the pin button in `sidebar-brand-header.tsx` offer "collapse" during a peek, when the rail is not pinned open.
