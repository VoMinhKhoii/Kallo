# 0011. Meal text from a URL only fills the composer and never starts an analysis

Status: Accepted (2026-12-02)
Code: `hooks/meals/entry/use-meal-prefill.ts` (`useMealPrefill`)

## Context

The logging page can be opened with meal text in its URL (`initialMeal`). Anyone can build such a link and send it to a signed-in user. Starting an analysis sends the text to the AI provider and stages a meal.

## Decision

`useMealPrefill` only sets the composer's text and focuses it. Sending the meal still takes the user's own submit gesture. Text that arrives in a URL is never authority to start an analysis.

## Consequences

If the hook submitted the text itself, a crafted link could run analyses and stage meals in the user's name without them pressing anything. The cost is one extra tap for links the user made themselves.
