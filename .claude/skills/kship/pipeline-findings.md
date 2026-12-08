# Findings on the AI pipeline

For PRs that touch `lib/ai/prompts/`, `lib/ai/pipeline/` or `lib/ai/matching/`. Sort each
finding before touching code (`docs/REVIEW_RULES.md`).

**Code bug**: a term matched without a word boundary (the #247 `miến`/`miếng` class), NFC/NFD,
two prompt rules that contradict, wrong arithmetic or units in a rule, a deadline, cancellation,
dropped-field, mass-conversion or provider-routing path. Fix it in this PR with a unit test or a
frozen-capture replay.

**Food judgment**: the claim is "input X should yield Y" and only the model's output on a meal can
confirm it (a keyword-list entry such as "súp", sugar implied in iced tea, how a dish count splits,
which row state to pick). Do not patch it on the reviewer's word.

1. Write the meal as an arena case in the train format of
   `~/Developer/kallo-meal-arena/climb/arena-train/meals.json`
   (`{lang, text, components: [{name, role, grams, required}]}`) under
   `arena-train/review-cases/pr<n>.json` with the comment id, never into test30. Reply `Eval case:
   pr<n>/<id>, judged on the arena before any change.`
2. Run it the way `arena-train/CLIMB.md` records. A server-side change uses the frozen-capture
   replay (no DB, no LLM). A prompt change needs a Call 1/2 run, and any paid run needs the owner's
   go-ahead first.
3. Judge it on the measure the finding is about (the case's components, grams or kcal), case by
   case, plus the aggregate to catch a regression elsewhere. The ±1.5 first-pick noise rule applies
   to retrieval comparisons only.
4. State the outcome in the PR's Evidence before un-drafting:
   - the case fails today and a change fixes it without an aggregate regression: make the change,
     with the numbers;
   - the case already passes, or the change does not help: resolve the thread with the result;
   - the eval cannot run or is inconclusive: leave the case filed and ask the owner whether to
     merge without it.

Review cases join `meals.json` only after a gold-curation batch. A reviewer who raises an
eval-routed finding again gets the case id again, not a patch.
