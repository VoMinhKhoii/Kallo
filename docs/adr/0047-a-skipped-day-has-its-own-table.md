# 0047. A skipped day has its own table and stays partial on the heatmap

Status: Accepted (2026-12-26)
Code: `lib/infra/db/schema.ts` (`daySkips`), `lib/domain/meals/day-completion.ts` (`skipDay`), `lib/domain/dashboard/adherence.ts` (`buildCalorieAdherenceHeatmapData`), `components/shared/confirm-dialog/confirm-dialog.tsx` (`onDecline`)

## Context

Kallo asks about past days that look under-logged. "That's everything I ate" writes a row to `day_completion_marks`, and the day counts at its logged calories. Skip is the other answer: the person doesn't want to finish the day and doesn't want to be asked again. The day stays out of the averages, as it was before the question.

Every reader of `day_completion_marks` takes a row to mean "count this day in full". A `skipped` column there would make any reader that missed it count the skipped days. The server that is still running while a deploy rolls out is such a reader, and it can't know about the column.

Installed apps read a heatmap cell's `status` against a fixed list. A new value would reach apps that have never heard of it.

## Decision

- Skips live in `day_skips`, one row per person and local date. Only the server reads or writes it: RLS is on, there are no policies, and client roles have no grants.
- `skipDay` takes past days only, unlike `closeDay`, which also accepts today.
- A skipped day keeps `status: 'partial'` in the heatmap response, and its cell gains `skipped: true`. The flag is added only while the day itself is under 85% of the target and not confirmed. The heatmap grades every day when none in its range is complete, and a skipped day is the exception: it stays `partial` whatever the other days hold.
- Neither answer deletes the other's row. Confirming a skipped day, or logging enough for it to count, takes the day out of `partial`, and the skip stops showing.
- A skip only takes the day out of "days to confirm". The day is drawn by its calories like any other low day, and opening it still offers "That's everything I ate" and "Add a missed meal". Skip stays in its place too, and on a day already skipped it only closes the day and sends nothing. The owner decided this on 2026-12-26: "they should still appear as under, clicking on it still allows add more meals", and of a sheet that hid the button, "can we still keep that button".
- Morning reminders read both tables, so a skipped yesterday is settled like a confirmed one.
- The logging page still shows its under-logged notice on a skipped day, so it can be confirmed there too.
- In the day dialog's ask, Skip takes Cancel's place, so a press outside the card goes back to the day. `ConfirmDialog` allows that only when its second button is an answer of its own (`onDecline`).

## Consequences

Averages and days on target can't move because of a skip, since no code that computes them reads `day_skips`. A skip added to `day_completion_marks` later would undo that.

An app or web page from before this change ignores `skipped` and keeps asking about the day. Nothing else in it changes.

A row takes about 100 bytes with its index, and there is at most one per person and day.
