# 0049. The floating bar keeps Add out of tab selection

Status: Accepted (2026-12-30)

Code: `apps/mobile-flutter/lib/shell/nav/pill_nav_capsule.dart` (`PillNavCapsule`), `bottom/bottom_rail.dart` (`BottomRail`), `pill_nav_add_button.dart` (`PillNavAddButton`)

## Context

Today, Nutrition and Circle change branches. The pencil pushes a full-screen log.
Add opens a menu without changing the current branch. On windows with a side
control column, the same targets occupy a vertical strip 56pt wide.

Flutter 3.47.9 builds `CupertinoTabBar` as a horizontal `Row`. Its
`_buildTabItems` in `cupertino/bottom_tab_bar.dart` gives every item a tab
number and a share of the row. At 374pt, five equal cells are 74.8pt wide.
A 75.19pt end highlight centred on the first cell would extend past the
bar. The design needs 4pt of clearance inside it.

## Decision

Keep the actions in `PillNavCapsule` and let `BottomRail` position the five
glyphs independently of selection. At 374pt, a 72.70pt step puts the first
centre 41.59pt from the end. The 56pt Add button sits 10.38pt above the
other centres. Give the highlight and rail concentric arcs of radius 25pt
and 29pt so the gap stays 4pt up to the point where the rail meets the
cutout. Derive the step from that contact point.
Use the painted outline for hit testing so the page can scroll beside the
raised Add button. The side column keeps its own layout and Add sheet.

## Consequences

Kallo owns the touch targets, accessible names and selected state. The tests
under `test/shell/nav/` measure the visible geometry, and
`test/shell/nav_hide_on_scroll_test.dart` checks the clear area beside Add.
Retire the custom layout when Cupertino can host an independent action with
this clearance and support the side column while preserving branch state.
