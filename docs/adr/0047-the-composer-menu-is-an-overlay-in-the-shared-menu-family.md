# 0047. The composer's + menu is an overlay in the shared menu family

Status: Accepted (2026-12-25)
Code: `apps/mobile-flutter/lib/shared/widgets/menu/morph/kallo_morph_menu.dart` (`KalloMorphMenu`), `apps/mobile-flutter/lib/features/logging/widgets/composer/composer_menu.dart` (`ComposerMenu`), `apps/mobile-flutter/lib/shared/widgets/surface/scroll_separator.dart` (`ScrollSeparator.hairlineMuted`)

## Context

The owner replaced the "How do you want to log?" bottom sheet with a menu that opens out of the composer's + (2026-12-25). It has to leave the keyboard exactly as it was, follow a finger from row to row, and turn into the "How much did you eat?" step without closing.

`showKalloAnchoredMenu` opens a dialog route. Pushing a route moves focus to it, so the composer's field loses focus and the keyboard drops. `CupertinoContextMenu` pushes a route too, waits 800 ms for a long press and has no second page.

The menu's top edge can land on the header's hairline. Where it lands depends on the phone's height and keyboard, so no fixed offset avoids it.

## Decision

- `KalloMorphMenu` draws through an `OverlayPortal`, never a route. It takes no keyboard focus. Screen reader focus moves to the current row on open and back to the + on close, and Android's back button closes the levels, then the menu, then the page (`PopScope`).
- It shares `KalloMenuSurface`, the close label and the pane bounds (`menuPane`) with the anchored menu. Its shadow is `kCardShadows` with no border: this menu has no scrim, and `KalloShadows.md` alone lost a white menu on a white meal card.
- While the menu is open the header's hairline fades out through `ScrollSeparator.hairlineMuted`. The line keeps its 1px of layout, so nothing shifts.
- Everything that moves uses `KalloSpring.control`, the segmented control's spring, and restarts from its current value and speed. The old page is gone before the new one fades in.

## Consequences

Moving this menu to `showKalloAnchoredMenu` drops the keyboard each time it opens. Setting `ScrollSeparator.showHairline` to false instead of muting it moves the feed by 1px.

Retire `KalloMorphMenu` when Flutter ships an iOS pull-down menu that leaves the keyboard up and lets a finger slide between rows.
