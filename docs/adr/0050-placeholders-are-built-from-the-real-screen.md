# 0050. A loading placeholder is built from the real screen's own measurements

Status: Accepted (2026-12-30)
Code: `apps/mobile-flutter/lib/shared/widgets/feedback/bones/` (`TextBone`, `MealBone`, `CalorieDialBone`, `MacroDialBones`), `components/shared/placeholder/` (`Bone`, `LegendBones`, `GaugeStripBones`)

## Context

Each screen's placeholder was drawn by hand with its own numbers. The screens were redesigned and the placeholders were not. Home still waited as a white card with three bars after the dials had replaced it, Log as a left-aligned card after the chat layout, and Nutrition as rows after the nutrient grid came back. When the data landed, the page changed shape and everything under it moved.

## Decision

- Text placeholders take the real text style and occupy its line height. Dials use the real dial geometry. Meal rows share one placeholder with the same options as the real meal block.
- Text that does not depend on the data is drawn for real: day titles, section titles, macro names, the week strip, the range switch.
- Only the grey marks pulse. Cards and real text hold still.
- `apps/mobile-flutter/test/shared/placeholders/placeholder_layout_test.dart` opens Home, Log, Nutrition and Circle, records where the marks sit while waiting, and fails when the loaded page puts them more than 1 point away.

## Consequences

Redesigning one of these four screens in the app without its placeholder fails a test. The web has no such test beyond the Log header's height, so a web redesign still needs a look at its placeholder.

A placeholder cannot know how long a meal's name is, so a two-line name still makes its row one line taller when it arrives.
