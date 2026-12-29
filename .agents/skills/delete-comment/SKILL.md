---
name: delete-comment
description: |
  Clear the code-comment backlog one slice at a time: classify each comment as
  tautology, stale, excuse or decision record; delete tautologies and stale comments,
  file a GitHub issue for each excuse, move decision records into docs/adr/, and
  tighten comment-baseline.json. Use when the user types /delete-comment <path> or asks
  to delete or audit the comments in a folder.
---

# Delete comments

The one maintained version of this workflow is `.claude/skills/delete-comment/SKILL.md`.
Read it and follow it exactly; this copy exists so agents that load skills from
`.agents/skills/` find it.
