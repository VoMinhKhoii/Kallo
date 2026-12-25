# 0006. Landing scroll effects write CSS variables and never hide the server's HTML

Status: Accepted (2026-12-02)
Code: `hooks/landing/use-scroll-frame.ts` (`useScrollFrame`), `hooks/landing/use-scroll-reveal.ts` (`useScrollReveal`), `hooks/landing/use-scroll-settle.ts` (`useScrollSettle`), `hooks/landing/use-fade-under-pinned.ts` (`useFadeUnderPinned`), `hooks/landing/use-close-pile-gap.ts` (`useClosePileGap`), `hooks/landing/use-header-over-footer.ts` (`useHeaderOverFooter`)

## Context

The landing page has scroll-linked motion: blocks fade up as they enter, a hero element eases down to its settled size, content fades out under a pinned heading, and a pile of sticky cards releases on time. All of it runs on pages that are prerendered, and with Cache Components a hidden route's DOM stays mounted under `<Activity>`. Its effects are cleaned up while it is hidden and run again on return.

## Decision

- `useScrollFrame` runs its callback at most once per painted frame on scroll and resize, and once on mount. Callers write CSS variables straight to the DOM from it, so scroll-linked motion never re-renders React.
- `useScrollReveal` replaces motion's `whileInView={{ once: true, margin: '-80px' }}` with the `data-reveal` fade-up in `globals.css`. The server's HTML never hides anything, so every block plays the fade on first paint. After hydration the hook hides only blocks still entirely below the viewport, where nobody sees them go, and plays the fade again as each one scrolls 80px in. A block already on screen, or scrolled past before the scripts arrived, is left alone. When the effect runs again after an `<Activity>` return, a block an earlier run left `pending` that is now on screen is marked `shown`, because nothing is observing it any more. `hooks/landing/__tests__/use-scroll-reveal.test.ts` covers that return.
- `useScrollSettle` eases `--settle` from `from` down to 1 as the element moves up to `SETTLED_AT` (0.2) of the viewport. The element's real size is its settled size and it is scaled up from there, so nothing below it moves. It needs a top transform origin, or the measured top would shift with the scale. An element already on screen at the top of the page starts from where it first sits, so it stays at full size until the reader scrolls.
- `useFadeUnderPinned` publishes `--under-heading`, how far an element has slid beneath a pinned heading, and the element's CSS mask reads it. The pinned heading has no fill of its own, so content would otherwise run through it. The fade line sits 10px past the pinned box so it clears the title's underline.
- `useClosePileGap` pulls the section after a sticky card pile up by the last sticky box's spare height plus the box's margin and the section's padding, from `48rem` up. Each sticky box has a fixed height so the pile releases on time, and the last card's visible panel is shorter. The negative margin goes on the section so no sticky measurement sees it.
- `useHeaderOverFooter` reports when the `<footer>` is under the fixed header, and the header fills itself only then. The landing header has no fill, and in Light the footer is the same ink as the header's type, so the nav would vanish over it. A page without a footer (/pricing) never turns it on.

## Consequences

Driving these effects through React state re-renders the landing tree on every scroll frame. Hiding `data-reveal` blocks in the server HTML leaves content invisible until scripts load, and dropping the `pending` check leaves blocks hidden after an `<Activity>` return. Scaling the settle element down from a larger real size, or moving the pile margin onto the sticky box, shifts the layout under the reader.
