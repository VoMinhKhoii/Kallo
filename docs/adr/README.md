# Architecture decision records

Code comments are banned in this repo ([ADR 0001](0001-no-code-comments.md)). When a piece of code does something a careful editor would otherwise undo, the reason lives here instead.

Each record is one decision, or a tight set of decisions one module makes for the same reason. Files are numbered in the order they were written: `NNNN-the-decision-in-kebab-case.md`. Take the next free number (`ls docs/adr`). Never renumber or delete a record; when a decision is reversed, write a new one and set the old one's status to `Superseded by NNNN`.

Point at code by path and symbol (`hooks/meals/feed/use-feed-controller.ts`, `useFeedController`), never by line number. Line numbers go stale with the next edit.

## Template

```markdown
# NNNN. The decision, stated as a sentence

Status: Accepted (YYYY-MM-DD)
Code: `path/to/file.ts` (`symbol`), `path/to/other.dart` (`Widget`)

## Context

What forces the decision: the constraint, bug, measurement or product ruling.
Someone who has never seen the code should follow it.

## Decision

What the code does because of it.

## Consequences

What breaks, or what the user sees, if someone undoes it. What it costs.
```
