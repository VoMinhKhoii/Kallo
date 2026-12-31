# 0049. The app's Log page opens on what Home already holds, and only its dials move

Status: Accepted (2026-12-29)
Code: `apps/mobile-flutter/lib/features/logging/data/days/held_by_home.dart` (`dayHeldByHome`, `feedProfileProvider`), `apps/mobile-flutter/lib/features/logging/data/logging_providers.dart` (`LoggingDayNotifier`), `apps/mobile-flutter/lib/shared/widgets/feedback/loading/load_swap.dart` (`LoadSwap`), `apps/mobile-flutter/lib/features/logging/logic/feed/view_state.dart` (`FeedArrivals`), `apps/mobile-flutter/lib/shared/widgets/motion/once_landed.dart` (`OnceLanded`)

## Context

Log is pushed over the tabs and thrown away when it closes, so it is built again on every visit. The tabs stay mounted.

Each visit fetched the profile again and covered the whole page with a placeholder until it came back. The first visit then fetched the day, which put a second, different placeholder on screen. When the data landed, the header slid down, the cards faded in and the arcs swept for a second, all while the page was still sliding in. The header also grew by 18 points and pushed the feed down.

`GET /api/v1/dashboard` returns the same day payload as `GET /api/v1/logging/day`, so Home had already loaded all of it.

## Decision

- The first read of a day takes it from Home's bundle when that bundle is settled: not loading, not failed, not the copy saved on disk, and in the same time zone. The day is fetched again 600 ms later, after the 500 ms page slide.
- The targets come from the profile the app already holds while Log's own fetch runs.
- When there is nothing to show yet, one placeholder stands in at the live layout's own size, so the header keeps its height. When it appears is [ADR 0051](0051-a-placeholder-shows-only-when-a-load-is-slow.md).
- A meal card fades in only when it is added to the day on screen. The dials, and the macro bars that replace them in a short window, run from zero, and on a page that is sliding in they wait until it has landed. An earlier version started them at their value, and the owner found that jankier (2026-12-31).

## Consequences

Reading Home's bundle while it reloads would show the day from before a meal was saved. Fetching during the slide rebuilds the feed while it moves.

Giving a part of this page its own entrance brings back the jitter, because it plays on every visit and on top of the slide. `test/features/logging/opening/log_opening_test.dart` records every frame of an opening. It fails when a card or the header moves or fades, or when a dial starts before the page lands.
