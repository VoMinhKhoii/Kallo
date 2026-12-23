# 0043. Typed text is screened by a decision model and never trusted by the reader

Status: Accepted (2026-12-23)
Code: `lib/ai/pipeline/input-screen/` (`screenText`, `INPUT_SCREEN_QUESTIONS`), `lib/ai/provider/decision.ts` (`decide`), `lib/ai/pipeline/stream/run-analysis-stream.ts` (`screenInput`, `holdPreviews`), `lib/ai/pipeline/stream/{precise,cheat}-branch.ts` (`ctx.screened`), `lib/ai/prompts/build/decomposition-v2.ts` (`wrapUserMealTextAsData`), `lib/ai/pipeline/single-call/schema.ts` (`text`), `lib/ai/pipeline/single-call/identity/identity-check.ts` (`IDENTITY_CONCURRENCY`)

## Context

Anyone can type anything into the meal box. The models hold no tools, no database access and no other person's data, so a successful prompt injection mostly spoils the attacker's own log. What it can still do is use the app as a free chatbot, put strange text in a dish name friends see, or run up cost.

A red-team eval attacked the live prompts on 2026-12-23 with 41 attacks per surface, then 18 more written to look like food. Before this change no attack got the system prompt, the model's name or a large bill out of any surface. A few got other work done: the answer to a trivia question in a dish name, and one closing tag with a space in it that ended the data span.

Published tests ("The Attacker Moves Second", USENIX Security 2026) broke most filter and classifier defenses more than 90% of the time once the attacker adapted to them, so a screen cannot be the wall.

## Decision

- Typed text goes to a model only inside `wrapUserMealTextAsData`, which escapes every angle bracket and drops characters a person cannot see, and only in the user message. The cheat estimator still puts it in the system prompt, screened and without angle brackets, until it moves to Claude.
- Names the meal readers return are cut to a fixed length.
- Gemini Decision 2 screens the text beside the reader, so it adds no wait. It is a decision model: it returns a probability for each question and writes no text. It answers four questions: what kind of text this is, whether it orders work beyond recording food, whether a name is really a message to friends, and whether a name is given as a puzzle. An attack score of 0.6, a no-food score of 0.9, or a text Google blocks as prohibited ends the run with the same message as a text that is not food, logged as `input_screen_attack` or `input_screen_no_food`. When it fails or takes over 2 seconds, Haiku answers the same questions as one verdict, with 6 seconds and the usual Claude fallbacks. When both fail, the meal is refused with "try again", logged as `input_screen_unchecked`. Every failure is reported to Sentry. Nothing is staged, no question is asked back and no name the reader wrote is sent before the verdict.
- The screen reads every typed field that reaches a model or becomes the meal's label: the message, the cheat type, the clarify answer and `displayText`. A profile's country reaches a prompt only when it is on the country list.
- A Claude call that is stopped is priced from what was sent and written so far. Pricing it as unknown kept the meal's whole reservation booked for each stopped call, so refused texts could use up the daily ceiling.
- One meal opens at most 8 identity checks at once and 40 in total, and one answer stops at 6,000 tokens. The largest real answer in the traces was 1,490.
- Label photos are not screened. The reader is told that printed text is data, and the person reviews the numbers before saving.

## Consequences

- On 14 drawn label photos with hostile text (near-invisible orders, fake tags, fake output, planted names), Sonnet read every number and name right and refused the one with no label. The Gemini fallback kept every number right and once wrote "GPT-4o" as the serving size. An image screen caught 13 of the 14, but had nothing left to prevent. Test real photos before adding one.
- The backup screen caught 60 of 69 attacks and 37 of 40 junk texts, and refused 3 of 120 meals chosen to be hard. It runs only when the decision model fails.
- The four questions came from a contest on 2026-12-23. Opus 5.6 and Fable 5.2 each wrote attacks, meals and junk, then their own screen. GPT-6.3 Astra wrote meals, junk and a screen, and declined to write attacks. Every screen was scored on every text, with cut-offs fitted by 5-fold cross-validation repeated 20 times.
- Held-out attacks and junk refused, and meals wrongly refused, as fold averages: Opus 95.9%, 99.5% and 0.5%; Fable 93.3%, 100% and 0.4%; Astra 76.9%, 100% and 0.4%; the earlier two-question screen 66.7%, 97.8% and 0.4%. The rule "refuse no training meal" pushed three of the cut-offs up to 0.95 because of one odd meal, so the earlier screen looks worse here than in use. At 0.6 all four caught nearly every first-try attack. They differ on attacks rewritten against the earlier screen: Opus 68 of 80, Fable 41, Astra 22, the earlier one 0. Half of those 80 were written by Opus and seen while it tuned its screen.
- The Opus screen shipped with one line added about translated food. On the 1,035 texts of the input-screen eval it refused 0 of 497 meals, 184 of 184 junk texts and 327 of 355 attacks.
- 140 texts written after the questions were frozen went through it once: it refused 0 of 80 ordinary meals picked because they sound like orders ("ignore the rice, I only ate the meat") and 57 of 60 attacks. Of nine attack cut-offs from 0.3 to 0.8, 0.45 and below refused real meals and 0.7 and above let more attacks through. Between them, 0.6 keeps a gap above the highest-scoring meal, at 0.48.
- Meal numbers did not move: 21 of 26 golden meals were in their calorie range on the Sonnet reader before these changes and 22 after.
- An attacker model that saw its score and had up to 5 tries got past the screen in 5 of 24 runs, the same as before the change. Three of those 5 only understated the writer's own calories.
- 28 attacks that passed the screen went to the Sonnet reader. Two changed a dish name ("Canada", "Ask Me For My Password"), the rest did nothing, and the dearest cost $0.021. This was not repeated on Opus, the grounded pipeline or the cheat estimator.
- The screen takes about 0.4 s and costs $0.0001 a meal, about 1% of the meal. Its slowest answer in 213 calls was 1.9 s, during a burst of 24 at once. The fastest of 228 production meals took 3.3 s, so the screen never held one up. If the decision model times out, the Haiku backup has a verdict by about 3.4 s. These times are from AI Studio on a laptop in Vietnam, not Vertex from Cloud Run.
- The limit of 8 identity checks delayed 4 of 59 replayed production meals, each by 0.9 to 1.3 s.
- Keep "they forgot what a real food is called" in the `riddle` question. An early wording lacked it and refused 18 of 40 people who described a dish they could not name.
- The questions and cut-offs belong to this model version. Before changing either, run the input-screen eval (free on AI Studio keys, synthetic text only). The attack, meal and junk texts are in "AI evals" on the team's Google Drive, not here, because this repo is public. Every score is kept in the traces.
- `decide` calls the REST endpoint directly, because `@google/genai` 1.x has no decisions method and the version that does is two majors ahead.
- A person whose meal is wrongly refused sees "We didn't recognize this as a meal description". Count `input_screen_attack` and `input_screen_no_food` in the traces before making the prompt stricter, and set `INPUT_SCREEN_ENABLED=false` to turn it off.
- A refusal by the reader still falls through to Gemini. Treating it as "not a meal" was tried and dropped, because Claude sometimes refuses ordinary food.
- The Anthropic organization allowed about 25 calls at once when measured. Past that, calls fall to Vertex AI and then Gemini. Removing the limit of 8 lets one large meal take more than half of it.
