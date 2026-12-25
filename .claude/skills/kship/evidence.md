# Evidence

Pick the row that matches what changed. One row is enough for most PRs, and a docs-only
change needs none. Each item names the
commit it ran on; if a later commit touches the same files, run it again.

| Changed | Show |
|---|---|
| A bug | The same test or repro failing on the base commit and passing on `HEAD` |
| A screen | Before and after screenshots at phone and desktop width, of each state the change reaches (empty, loading, error, long text). A flow of several steps gets a short recording |
| A script, CLI or API | The real command or request, and what it printed |
| A parser, migration or stored data | A saved input replayed, or the rows read back from a scratch database |
| Speed | Before and after in alternating runs on release builds, median and range. "No measurable difference" is a result |
| Math or parsing over many inputs | A property test with generated inputs on the real function |
| The order things happen in | A state check (below) |

"It compiles", a green build and a reviewer's approval are not evidence of behavior. Look at
every screenshot before attaching it. If something could not run, write `Not run: <reason>`.

## State check

Use it when a bad order of events could lose data, money or a session: retries, offline sync,
sign-in and token refresh, subscriptions, locks, queues, webhooks. Skip it otherwise.

1. Write the rules first, in words a user would use: "you never see Synced while offline".
2. **Walk the real code.** If one function or reducer decides the next state, write a test that
   starts at the initial state, applies every event to every state it reaches until no new
   state appears, and checks the rules on each. Have it print the states and events as a
   Mermaid `stateDiagram-v2`. The chart then comes from the code that ships.
3. **Model it** only when the order spans processes (two devices, a worker and a webhook) and
   no single function can be walked. Write a small TLA+ model in which each action names the
   `path:line` it stands for, and check it with TLC. The pstack `/statechart` skill runs TLC and
   draws the chart; it needs `mise`. Without it, write `Not model-checked`.
4. **Show it can fail.** Take out the guard that protects the rule and run again. The check must
   report the broken rule. A rule whose event can never fire passes without testing anything.
5. A bad path found in a model is a bug only after a test replays it in the real code.

The PR gets the chart, the rules, the number of states checked, the failing run from step 4,
and what the check leaves out. A diagram drawn by hand helps the reader, so it goes under "How
to review". It is not evidence.
