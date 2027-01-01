# Meal dictation

The microphone adds editable text to the existing meal composer on web, iOS and
Android. It starts no analysis, saves no meal and runs no commands. The user
taps the mic to start and the checkmark (**Transcribe**) to turn speech into
text. Append to the current draft. The user can correct a quantity or a negation
before sending it for the usual analysis. If the combined text exceeds the meal
limit, preserve the original draft and offer an inline editor for the new words.

On the web, Logging, Dashboard and Circle share the same microphone, consent
step, waveform and transcript editor. Flutter uses its meal composer in both
the feed and quick log. The microphone has a 44px target on web and a 44pt
target in Flutter. Its background appears on press, and on the web also on
hover or keyboard focus. Send stays filled when enabled. The camera appears
only beside **Scan product** in the mode picker.

Only Send starts meal analysis. The submitted words
follow the same [input screening](adr/0043-typed-text-is-screened-and-never-trusted.md)
as a typed meal. Screening checks whether the text belongs in a meal request.
It cannot tell how much someone ate from a description like “buffet.”

Dashboard and Circle keep separate drafts in memory. Sending in Instant mode
there saves the result with Undo. A cheat meal waits for the user's slider
choices. Logging keeps its normal review step before saving.

## Access and data flow

1. `GET /api/v1/logging/voice` checks paid Premium on the server, including when
   standard enforcement is disabled. A complimentary grant is insufficient. The
   client checks account identity before showing the shared AI consent dialog
   if needed. Only then request microphone permission. There is no voice sheet.
   When the client already knows the account has no paid plan, the tap opens
   the paywall and skips this request. See [Billing](BILLING.md).
   The iOS prompt explains in English and Vietnamese that recording starts
   when the user grants access and the checkmark sends audio to Gemini.
   Returning users with both permissions go straight to the waveform.
   The apps ask again for AI permission given before the updated disclosure
   on December 29, 2026, following [ADR 0038](adr/0038-ask-again-when-the-consent-is-older-than-its-text.md).
   Opening the privacy policy keeps the consent step open. Only request the
   microphone if consent finishes in the foreground. Leaving during microphone
   startup cancels the attempt.
2. Record in memory in the foreground. The composer shows live microphone
   levels, elapsed time, cancel, info and the checkmark. The info button
   expands the Google disclosure and optional review choice in place. Tapping
   the checkmark stops recording and submits once. Reaching 20 seconds stops
   locally and waits for a tap. Cancel before submitting to discard the clip.
   Send mono 16 kHz little-endian signed 16-bit PCM, Base64 encoded.
   Switching apps during capture releases the mic. Once recording stops,
   keep preparation, transcription and editing across ordinary tab or app
   switches and temporary meal sheets. Returning never resends a clip. An
   unsent clip stays in memory only for the current session. If the logging
   day or draft changes or a different analysis starts, stop the session,
   explain the interruption and keep overflow edits available to copy.
   On web, Escape closes recording details first, then cancels voice input.
   It stays with the input method during text composition. The voice bar
   keeps keyboard focus when the checkmark or a focused checkbox disappears.
   Closing during transcription aborts the request where possible. It
   cannot recall data already sent to Google or guarantee
   that the server has not saved an opted-in sample. Use the delete action in
   Settings to remove it and invalidate pending writes.
3. `POST` rechecks the subscription and AI consent before reading the bounded
   body. It checks the session against the submitted user ID, requires the
   disclosure version and an explicit boolean, checks length and rejects near
   silence. It rechecks AI consent after upload. A review copy requires the
   original `reviewEpoch` from the access check so a delayed upload cannot undo
   deletion. The server adds a WAV header. See [limits](RATE_LIMITING.md).
4. The Singapore backend uses application default credentials and
   `GOOGLE_CLOUD_PROJECT` with [Gemini Transcribe 1](https://docs.cloud.google.com/gemini/platform/models/gemini/transcribe-1)
   on the Vertex AI US multi-region, using `vi-VN`, `en-US` and `VERBATIM`. One
   request, 15 s deadline, no provider fallback, no second model. No client API
   keys, uploaded files, profile fields, meal history or prompt with instructions.
   Corrections, negations, number words, brand names and accents stay intact.
   Normalize Unicode and whitespace and only explicit unit spellings adjacent
   to digits. An empty or incomplete response cannot enter the draft.
5. The account owner can use `DELETE` without paid access or AI consent. Both
   clients send the `userId` from the confirmation in the JSON body. The server
   rejects an empty body or an account mismatch so a stale tab cannot delete
   another account's recording after a sign-in change.

The web client uses an abort controller and a timer for each operation so
recording works in browsers without `AbortSignal.any` or `AbortSignal.timeout`.
It allows 10 seconds to check access, 8 seconds to finish decoding a stopped
recording, 30 seconds for transcription and 15 seconds to delete a sample.

A submitted meal follows ordinary meal logging and diagnostic retention. Do
not send the original audio or the unedited transcript to meal diagnostics.

## Privacy and operations

Kallo does not persist a recording by default. Google has its own
[retention terms](https://docs.cloud.google.com/gemini/platform/resources/zero-data-retention)
including possible abuse monitoring. Do not promise zero provider retention.

Adults can opt in per clip to let the team check transcription accuracy. Never
preselect or carry the checkbox over. Only the latest opted-in sample is retained
with its initial text, expiry, consent version and timestamp. Starting a new
shared transcription replaces the old sample even if the new call fails. A
reservation holds no audio while Google transcribes. The pool has 40 places
including reservations. After an opt-in, a brief notice confirms whether Kallo
saved the voice sample. If the pool is full or storage fails, the transcript
still goes to the editable draft. The opt-in and upload notices explain where
to delete a sample. The [database lifecycle](DATABASE.md)
covers revocation, expiry and deletion. Review only current, completed samples
in the protected environment. Do not download them into development, use them
for training, or put them into fixtures, logs, support tickets or PRs.

Before release, check the hourly reaper in `cron.job_run_details`, the service
identity's Vertex access, US processing disclosures and the store declarations
for [iOS](../apps/docs/mobile/releasing.md) and
[Android](../apps/docs/mobile/releasing-android.md). Make a synthetic paid smoke
request with sharing off, then with adult opt-in. Verify the export contains just
the latter and that removing it returns an empty `voiceSamples` array. Exercise a
free account, permission denial, consent withdrawal and account change.

## Measuring performance

Use the `voice_meal` events in [monitoring](MONITORING.md). Break down by
platform and app version. Count `opened → recording → captured → submitted →
received → used` and inspect `failed` reasons and `cancelled`. Compare p50 and p95
of `elapsed_ms` on `received` (upload through response) with `providerMs` on
successful Cloud Run `voice_transcription` events (Vertex call including auth).
Keep failure and cancellation rates alongside percentiles. Group server results
by clip duration to check whether long clips drive the tail. Do not collect
dictation content to calculate these metrics.

For an aggregate view in Logs Explorer, filter on
`resource.type="cloud_run_revision" AND jsonPayload.event="voice_transcription"`.
For a local summary of recent samples with no content or identifiers:

```sh
gcloud logging read 'resource.type="cloud_run_revision" AND jsonPayload.event="voice_transcription"' \
  --freshness=24h --limit=10000 --format='json(jsonPayload.outcome,jsonPayload.providerMs)' |
jq 'group_by(.jsonPayload.outcome) | map({
  outcome: .[0].jsonPayload.outcome,
  count: length,
  latency: (map(.jsonPayload.providerMs) | sort |
    {p50: .[(length * 0.50 | ceil) - 1], p95: .[(length * 0.95 | ceil) - 1]})
})'
```

Count `used` when text enters the draft. Count `edited` once on the first
manual change to a dictated draft, including corrections in the overflow
editor. The ratio of edits to insertions is a rough proxy. People can add a
food or edit a different part of the draft. Multiple takes before one change
can produce several insertions and one edit. Device locale does not identify
the spoken language. Inspect only separately consented clips to assess dropped
ingredients, quantities and negations.

## Testing the formatter

`bun run test lib/ai/transcription` checks the formatter and the transcription
request without a network call.

## Replaying the selection test

The prompts, recorded transcripts and scoring test stay out of this public repo.
They are in the restricted "AI evals" folder on the team's Google Drive, under
scripts/eval/voice. Copy that folder to the same path in the repo root, which Git
ignores. Then replay the saved transcripts offline:

```bash
bun run test ./scripts/eval/voice/kfold.test.ts
```

Codex, Opus and Fable each contributed 18 distinct meal challenges, six per
language group. Each fold selects the lower word edit count on the other two
authors' 36 prompts and tests it on the unseen 18. Variants of a prompt never
cross folds. Transcription used 144 paid Vertex requests on 2026-12-29, two
modes over 54 synthetic utterances plus alternate renderings of the 18 mixed
prompts. No customer audio was used.

The primary set uses Linh for Vietnamese and Samantha for English, switching
synthetic voices at language boundaries for mixed speech. The stress set reads
mixed speech entirely with Linh. Both use the same monolingual clips. Score
lowercase NFC words, ignoring punctuation and retaining accents. Do not map
digits to spoken words. Each evaluation contains 820 reference words.

| Word error rate | Verbatim | Smart |
| --- | ---: | ---: |
| English | 10.0% | 21.5% |
| Vietnamese | 11.7% | 32.6% |
| Mixed, switched voices | 21.7% | 34.3% |
| Mixed, one voice | 39.4% | 50.2% |
| All, switched voices | 14.5% | 29.4% |
| All, one voice | 20.5% | 34.8% |

All three folds selected Verbatim in both evaluations. Formatting preserved all
72 selected strings. These tests compare transcription settings on synthetic
speech. They cannot establish accuracy for real accents, background noise or
nutrient estimates. Re-evaluate mode changes on new held-out examples.
