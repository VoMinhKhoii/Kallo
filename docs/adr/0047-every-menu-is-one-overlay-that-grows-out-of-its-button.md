# 0047. Every menu is one overlay that grows out of its button

Status: Accepted (2026-12-25), widened the same day from the composer's + to every menu
Code: `apps/mobile-flutter/lib/shared/widgets/menu/morph/kallo_morph_menu.dart` (`KalloMorphMenu`), `apps/mobile-flutter/lib/shared/widgets/menu/morph/morph_menu_placement.dart` (`MorphMenuPlacement`), `apps/mobile-flutter/lib/shared/widgets/surface/scroll_separator.dart` (`ScrollSeparator.hairlineMuted`)

## Context

The owner replaced the "How do you want to log?" bottom sheet with a menu that opens out of the composer's + (2026-12-25), then asked for every dropdown and press-and-hold menu to look and move the same way. The composer's menu has to leave the keyboard exactly as it was, follow a finger from row to row, and turn into the "How much did you eat?" step without closing.

The older `showKalloAnchoredMenu` opened a dialog route. Pushing a route moves focus to it, so the composer's field loses focus and the keyboard drops. `CupertinoContextMenu` pushes a route too, waits 800 ms for a long press and has no second page.

`OverlayPortal` keeps focus, but Flutter hangs the portal's screen reader nodes off the button that opened it. Hiding the page from VoiceOver then hides the menu as well, and leaving the page readable lets the reader wander behind an open menu.

The composer menu's top edge can land on the header's hairline. Where it lands depends on the phone's height and keyboard, so no fixed offset avoids it.

## Decision

- `KalloMorphMenu` is the only menu. It draws in an `OverlayEntry` on the root navigator, never a route, and takes no keyboard focus. The entry joins the current route's `overlayEntries`, so a page or sheet that a row opens covers the menu. Screen reader focus moves to the current row on open and back to the button on close. Android's back button closes the levels, then the menu, then the page (`PopScope`).
- `MorphMenuPlacement` decides where it goes as plain geometry: over the composer's card, or under or over a button from its nearer side, inside the pane (`menuPane`), the safe area and the keyboard. It scales from the middle of the button, or from the corner of a held item.
- `KalloHoldMenu` passes the held item to the same menu. Only then does the page blur and dim, and the item lifts in place, moving or shrinking only as far as it takes to show whole.
- The surface is `KalloMenuSurface`: `KalloColors.sheet`, `kSheetRadius`, `kCardShadows`, no border.
- While the composer's menu is open the header's hairline fades out through `ScrollSeparator.hairlineMuted`. The line keeps its 1px of layout, so nothing shifts.
- Everything that moves uses `KalloSpring.control`, the segmented control's spring, and restarts from its current value and speed. The old page is gone before the new one fades in.

## Consequences

Moving a menu to a route drops the keyboard each time it opens. Moving it to `OverlayPortal` breaks screen readers. Setting `ScrollSeparator.showHairline` to false instead of muting it moves the feed by 1px.

Retire `KalloMorphMenu` when Flutter ships an iOS pull-down menu that leaves the keyboard up and lets a finger slide between rows.
