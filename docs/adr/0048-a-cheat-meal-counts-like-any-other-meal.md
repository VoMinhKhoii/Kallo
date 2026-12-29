# 0048. A cheat meal counts like any other meal

Status: Accepted (2026-12-26)
Code: `lib/domain/nutrition/actions/overview/query.ts` (`itemOrMeal`)

## Context

A cheat meal is saved with its calories and macros on the `meals` row and no `meal_items`. The Nutrition overview read only `meal_items`, through an inner join, so cheat meals were missing from its averages, its chart and the number of days it counted. Home adds up `meals`, so the two pages disagreed: in one test month Home had 10 full days and Nutrition had 3.

## Decision

- A cheat meal counts in every average and every day total at its own calories. Nothing sets a day aside because it holds one.
- The dashboard draws a day by its calories alone, on the phone and on the web. A cheat meal gives it no colour or label of its own.
- The heatmap response still carries `hasCheatMeal`, because installed apps read it.
- The overview's reads left join `meal_items`. A meal without items contributes one row with the calories, protein, carbs, fat and fiber of the meal itself. A meal with items is still read from its items.
- The test for "has no items" is the item's id, not a missing value. An item with no protein figure must not take the whole meal's protein.

## Consequences

Past averages change for people who log cheat meals.

A cheat meal has no vitamin or mineral figures. Its calories lower a nutrient's confidence, as an ingredient without that figure does, and its day counts in the divisor, so a nutrient's daily average can come out lower than what the person ate.
