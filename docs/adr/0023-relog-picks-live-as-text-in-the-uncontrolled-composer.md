# 0023. Relog picks live as text in the uncontrolled composer, tracked by offset

Status: Accepted (2026-12-02)
Code: `hooks/meals/relog/use-staged-entries.ts` (`useStagedEntries`), `hooks/meals/relog/use-slash-picker.ts` (`useSlashPicker`), `hooks/meals/relog/use-relog-candidates.ts` (`useRelogCandidates`), `hooks/meals/relog/use-relog-composer.ts` (`useRelogComposer`)

## Context

The meal composer's textarea is uncontrolled on purpose. Its draft persistence, auto-resize and IME behaviour all depend on that, and its component exposes an imperative `setText`. A relog pick replaces the `/token` with the dish's name, so the pick becomes visible, tinted prose in the composer instead of disappearing into a list elsewhere.

## Decision

### Staged entries

The textarea's value is the single source of truth for what the user sees. `useStagedEntries` holds a parallel list of references, each with its offset into that value. `sync` re-derives the offsets on every keystroke and drops any mention whose text the user broke, so a half-deleted dish name no longer logs a dish. When nothing moved, `sync` keeps the list's identity so the overlay and the draft effect do not churn on every keystroke.

- Entries are keyed by a client-minted `stageId`, never by the reference, because picking the same coffee twice is a real meal.
- Everything stored except the reference is display-only. The server re-resolves nutrition from `(sourceMealId, mealItemOrder)`, so a stale draft can show a stale macro line but can never corrupt a save.
- The draft is written with a 500 ms debounce (`DRAFT_DEBOUNCE_MS`) and flushed on `beforeunload`, or the debounce would lose the last pick when the tab closes.
- `add`, `remove` and `consume` run from event handlers and compute the next text outside the state updaters. A side effect inside an updater fires twice under StrictMode and desyncs the text from the offsets.
- `add` re-derives every offset from the new text, because every mention after the insertion point shifted right. The new pick goes first in the list passed to `reconcileMentions`, which sorts by offset: the new pick ties with any mention that started exactly where it was spliced in, and the tie has to break for the newcomer because the splice pushed the other one right.
- `consume(value, stageIds)` clears exactly the picks that were submitted. The composer stays editable while a stage request is in flight, so clearing everything staged would also swallow a pick made after the POST, removed from the composer without ever being sent. Called without `stageIds` it clears everything, which suits the combined submit because it clears the field as the request goes out.

### The `/` picker

`useSlashPicker` only reads the textarea's `value` and `selectionStart` and writes back through `setText`. Nothing in it makes React the owner of the text.

The picker produces the query, the query produces the candidate options, and the options feed the picker's keyboard handling. `useRelogComposer` closes that cycle by publishing the options into the picker's ref during render (`setOptions`). That keeps one state machine with no effect and no second instance to drift out of sync. When the list shrinks under the highlight, `setOptions` re-anchors it during render too; an effect would paint a highlight on a row that no longer exists for one frame. A change of query moves the highlight to the top result.

`handleKeyDown` runs first from the textarea's keydown, after its IME guard, and returns true only when it consumed the key, so Enter-to-submit is untouched while the picker is closed.

- Escape remembers which slash it dismissed (`dismissedAt`). Typing into that token does not re-open the picker, and a new `/` does.
- Arrow keys clamp at both ends and do not wrap, matching the ingredient combobox.
- Enter and Tab are swallowed even with no results, because sending the literal "/pho" to the AI pipeline is never what the user meant.

`useRelogCandidates` searches on the server, deterministically: the query text goes straight to SQL, so nothing is filtered on the client. `options` lists both groups (dishes, then meals) in render order, so the keyboard machine never has to know groups exist and headers cannot be landed on. `keepPreviousData` keeps the last results while a new query resolves, which stops the popup collapsing to "no results" and losing its highlight between keystrokes; `isFetching` drives a subtle pending affordance instead.

## Consequences

Making the textarea controlled breaks draft persistence, auto-resize and IME input. Keying entries by reference merges two picks of the same dish into one. Trusting stored macros over the reference would let a stale draft change what is saved.

Clearing all staged picks after a pick-only submit silently drops a pick made while the request was in flight. Moving the option publishing or the highlight re-anchor into effects adds a frame where the highlight points at nothing. Letting Enter through with no results sends "/pho" to the AI as a meal. `hooks/meals/relog/__tests__/use-slash-picker.test.ts` covers the picker's keyboard rules.
