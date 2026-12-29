# 0047. Every menu is one overlay that grows out of its button

Status: Accepted (2026-12-25), widened the same day from the composer's + to every menu
Code: `apps/mobile-flutter/lib/shared/widgets/menu/morph/kallo_morph_menu.dart` (`KalloMorphMenu`), `apps/mobile-flutter/lib/shared/widgets/menu/morph/morph_menu_placement.dart` (`MorphMenuPlacement`), `apps/mobile-flutter/lib/shared/widgets/menu/morph/morph_menu_route.dart` (`MorphMenuRoute`), `apps/mobile-flutter/lib/shared/widgets/surface/scroll_separator.dart` (`ScrollSeparator.hairlineMuted`)

## Context

The owner replaced the "How do you want to log?" bottom sheet with a menu that opens out of the composer's + (2026-12-25), then asked for every dropdown and press-and-hold menu to look and move the same way. The composer's menu has to leave the keyboard exactly as it was, follow a finger from row to row, and turn into the "How much did you eat?" step without closing.

The older `showKalloAnchoredMenu` opened a dialog route. Every `ModalRoute` takes focus when it is pushed, so the composer's field loses focus and the keyboard drops. `CupertinoContextMenu` pushes one too, waits 800 ms for a long press and has no second page.

Two ways without a route were tried and dropped. `OverlayPortal` keeps focus, but Flutter hangs the portal's screen reader nodes off the button that opened it, so hiding the page from VoiceOver hides the menu as well. A bare `OverlayEntry` fixes that, but the rest of the app cannot tell a menu is open: Android's Back reached the scanner behind it, Circle opened a thread on top of it, and switching tabs left it on screen.

The composer menu's top edge can land on the header's hairline. Where it lands depends on the phone's height and keyboard, so no fixed offset avoids it.

## Decision

- `KalloMorphMenu` is the only menu. It pushes `MorphMenuRoute` on the root navigator: an `OverlayRoute`, which unlike a `ModalRoute` has no focus scope of its own. Back, `isCurrent`, stacking under a page that a row opens, and disposal all work as for any route. Back closes the levels first (`popDisposition`).
- The composer's menu never takes focus. Other menus take it unless the keyboard is up, so a hardware key cannot act on the page behind. Screen reader focus moves to the current row on open and back to the button on close.
- The menu's animations run on the navigator's ticker, not the button's, so it can close after its tab is hidden.
- `MorphMenuPlacement` decides where it goes as plain geometry: over the composer's card, or under or over a button from its nearer side, inside the pane (`menuPane`), the safe area and the keyboard. It scales from the middle of the button that was tapped, or from the corner of a held item.
- A menu can have more than one button. The composer's opens from its round button and, while the field is grown, from the name of the mode beside it, in the same place both times. A second button passes its own key to `KalloMorphMenuHandle.toggle(from:)`, and the menu grows out of that button, closes into it and gives it the screen reader's focus back.
- `KalloHoldMenu` passes the held item to the same menu. Only then does the page blur and dim, and the item lifts in place, moving or shrinking only as far as it takes to show whole.
- The surface is `KalloMenuSurface`: `KalloColors.sheet`, `kSheetRadius`, `kCardShadows`, no border.
- While the composer's menu is open the header's hairline fades out through `ScrollSeparator.hairlineMuted`. The line keeps its 1px of layout, so nothing shifts.
- Everything that moves uses `KalloSpring.control`, the segmented control's spring, and restarts from its current value and speed. The old page is gone before the new one fades in.

## Consequences

Making `MorphMenuRoute` a `ModalRoute` or a `PopupRoute` drops the keyboard each time the composer's menu opens. Moving it to `OverlayPortal` breaks screen readers. Setting `ScrollSeparator.showHairline` to false instead of muting it moves the feed by 1px.

Retire `KalloMorphMenu` when Flutter ships an iOS pull-down menu that leaves the keyboard up and lets a finger slide between rows.
