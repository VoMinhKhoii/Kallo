# Mobile — Architecture (Flutter)

A map of the **Flutter** app (`apps/mobile-flutter`, package `kallo_mobile`). It's a 1:1 port of
the web app's mobile-responsive view, sharing the same backend and Supabase project.

## Stack

| Concern | Choice |
|---|---|
| UI | Flutter 3.47 (Material), `google_fonts`, `flutter_svg`, `fl_chart` |
| Icons | `lucide_icons_flutter` for outlines and [`kallo_icons`](../../../packages/kallo-icons/README.md) for filled glyphs, from the same artwork as `@kallo/icons` on web |
| State | `flutter_riverpod` ^2.6 |
| Navigation | `go_router` ^15 |
| Auth + data | `supabase_flutter` ^2.10, `http` ^1.3 |
| Storage | `flutter_secure_storage` ^9.2 |
| i18n | `easy_localization` ^3, `flutter_localizations`, `intl` |
| Google sign-in | Native `google_sign_in` ^7.2 → Supabase `signInWithIdToken` — same shape as Apple, no Safari/`nham://auth-callback` round-trip. A returning user's existing grant is reused via `attemptLightweightAuthentication()` first; the in-app account picker only opens when there is none, so signing in stops re-triggering Google's "you granted access" mail |

## Layout

```
lib/
  main.dart            app entry: env assert, Supabase init, runApp
  app.dart             root widget (theme, localization, router wiring)
  router.dart          go_router routes + redirect/auth seam
  router_redirect.dart the redirect rule, as a pure function
  router_refresh.dart  what re-runs the redirect: auth events, the profile, the draft
  services/            infrastructure edges, one folder per concern:
    http/                api_client.dart, api_client_uploads.dart, api_auth.dart, query.dart
    auth/                supabase_service.dart, session_provider.dart
    billing/             RevenueCat purchases + entitlement state
    analytics/           PostHog wrapper (no-op until keys set)
    monitoring/          Sentry
    push/                push notifications: one method channel to native code, which
                         registers and draws them (APNs on iOS, FCM on Android)
    env/                 compile-time config (String.fromEnvironment / --dart-define)
  models/              DTOs grouped by domain: http/ nutrition/ logging/ social/ profile/
  features/            one folder per surface (see below)
  shared/widgets/      cross-cutting primitives, one folder each: avatar/ badges/
                       brand/ chrome/ dialog/ feedback/ form/ gauge/ icons/ list/
                       mascot/ menu/ motion/ nutrition/ panes/ sheet/ surface/
                       toast/ typography/ (the folder map in `docs/ARCHITECTURE.md`,
                       "`apps/mobile-flutter/lib/` — Flutter", is the one to keep
                       current; keep this tree in step with it)
  shared/logic/        pure functions >1 feature reads: tdee.dart, display_format.dart,
                       time_of_day.dart (the day buckets the composer prompt and
                       the surface-state night pose share)
  shared/data/         static tables >1 feature reads: countries.dart,
                       surface_cast.dart (area × state → assets/illustrations/)
  shell/               app shell: header/, nav/ (pill tab bar), launch/ (the
                       launch intro: a curtain over the whole app that redraws
                       the native launch K, clacks "allo" into it and lifts
                       off onto the app once the router has left `/`),
                       window/ (what the window's size and insets ask of
                       the layout), tab_scaffold.dart, splash_screen.dart,
                       route_error_screen.dart (go_router errorBuilder: unknown
                       deep link / route failure)
  theme/               kallo_colors, kallo_palette (light / Dark / Aurora values),
                       theme_controller (follows the phone), kallo_typography,
                       kallo_theme, calm_tokens
```

There is no `lib/data/`: everything it held was infrastructure and merged into `services/`.

There is no offline detection (no connectivity package, no banner): a lost connection surfaces as the ordinary retryable error state. The surface-state cast carries an `offline` pose for parity with the web offline page, unused on mobile until detection exists.
The tree has no barrels: `bun check:structure` fails a file made only of exports, and
`bun check:conventions` fails a re-export of another folder's file. A module may re-export a
file in its own folder.

### Features (one module per surface)

`lib/features/{auth, circle, dashboard, feedback, logging, nutrition, onboarding, paywall,
privacy, settings}/` — each typically splits into `screens/`, `widgets/`, `data/` or `providers/`, and
`logic/`:

- **auth** — email sign-in by code (`EmailAuthForm` → `EmailCodeView`; one form signs in and
  signs up, no passwords), Apple + Google buttons, Supabase auth. The code request carries a
  Cloudflare Turnstile token from `TurnstileView`, a web view on `<API_BASE_URL>/auth/turnstile`
  (Turnstile does not run natively); our auth proxy checks it (`docs/AUTH_SECURITY.md`).
  Verification and resend run one at a time. A complete code pasted during a
  resend waits for that request to finish. A failed resend leaves the digits
  in place. Only an invalid or expired code marks the field as invalid.
- **onboarding** — 3-step profile (origin, body metrics, cooking) + TDEE calc.
  If loading the saved profile fails, the retry stays on screen. The resume
  dialog can also close. Required setup keeps the retry available in place.
  If saving local answers fails on `/welcome`, the setup animation gives way
  to a single retry. The answers stay on the device until all steps save.
- **dashboard** — calorie-remaining ring, macro bars, recent meals, and Progress
  (weight and days on target, by month or 90 days).
  The bundle carries 30 days of weigh-ins and 90 days of calories. The older
  weigh-ins come from `/api/v1/weight/summary?range=90d`, saved on the device
  beside the bundle. Going back past 90 days reads
  `/api/v1/dashboard/heatmap?range=371d` and `/api/v1/weight/summary?range=371d`,
  once per session and never as part of opening Home. Only the pages that need
  an answer wait for it.
  Skip on a day waiting to be confirmed shows at once, unlike confirming, which
  waits for the server. `skippedDaysProvider`
  (`apps/mobile-flutter/lib/features/dashboard/data/skipped_days.dart`) holds
  the days skipped this session and `ProgressHistory` lays them over every
  answer, so the 90 days, the older months and a refetch already under way all
  agree. A refused skip takes the day back out and says so with a toast on Home,
  because the sheet has usually closed by then. For 300 ms after a skip a second
  tap does nothing, so a double tap never skips the next day too.
  The sheet never gets shorter between days, so Skip stays under the finger
  while the next day loads.
  The initial Dashboard read has a 15-second deadline. With no usable data
  the page keeps its header and navigation and offers one retry. On launch,
  a saved Dashboard can supply all sections for the same account, local date
  and time zone offset. If the refresh fails temporarily, a retry under the
  header reloads the whole Dashboard. A 401 or 403 discards the saved data.
  A late response from a superseded load cannot replace a newer result.
- **logging** — date timeline, calorie ring, streaming meal analysis (SSE), meal input/cards.
  Composer modes: normal (AI), cheat meal (AI slider estimate — a "How much did you eat?" step, clarify
  fallback, and a "log it again" list via `/api/v1/meals/cheat-*` on the `/` picker's
  grey band (`widgets/picker/`), filtered on the device by what you type), manual, barcode.
  Instant mode also carries **picks**: typing `/` opens a picker of dishes and meals you
  have logged before (`/api/v1/meals/relog/candidates`). Choosing **Scan product** in
  the mode menu with a nonempty Instant draft in the feed adds a scanned barcode
  to that draft. Either pick becomes tinted text with a staged reference. Picks alone
  stage a deterministic review card (`/api/v1/meals/relog/stage`, no AI); picks alongside
  free text ride the analyze stream as `refs` and are merged server-side. Either way the
  server re-resolves them itself — past meals hold goal-adjusted macros that cannot be
  re-derived, and a scanned label is read out of the barcode cache. The composer sends
  its own sentence as `displayText`, so the saved meal is labelled in the order it was
  typed rather than with the resolved names appended. Tinting comes from
  `MentionTextEditingController.buildTextSpan`, not the web's mirror-element overlay.
  The modes live in one menu (`ComposerMenu`, on the shared `KalloMorphMenu`), in the feed and
  in Home's quick-log sheet. It opens out of the composer's round button or, while the field is
  grown, out of the mode's name beside it (`ComposerModeLabel`). At rest the round button shows
  the mode's icon. Growing the field splits it in two: the icon slides out to the name and a +
  takes its place (`bar/mode_split.dart`). Opening the menu leaves the keyboard as it was.
  The camera appears only in this menu. Scanning with an empty draft, in cheat
  mode or in quick log saves a separate meal. Nutrition label photos always
  save a separate meal.
  The analysis stream owns one `AnalysisAttempt` with the request and the editable
  draft, including its picks. Retry and consent replay the original request on its
  original day. Cancel stops the stream immediately and returns the draft to an
  empty composer. If another day is open, `FeedAnalysisRun` waits for the original
  day during that Log visit. A submit only replaces a draft for its own day.
  A clarification keeps the original meal. A newer edit takes precedence. Changing accounts
  drops the stream and any deferred draft without restoring either.

  Meal analysis, nutrition label scanning and Settings use the same AI consent notice.
  A send or scan can ask once. If the service still requires consent, keep the note
  or photo and wait for the user. Review AI consent changes permission only.
  In Settings, Continue turns analysis on. Turning it off pauses AI requests while
  the app saves the choice and verifies any uncertain result.

  Dashboard and Logging keep the last successful gauges and meals for the
  same account and day when a refresh fails. Pull down to try again. Data
  fetched in this session stays visible without a warning or toast. If Home
  opened a saved copy and has yet to fetch today, a failed refresh adds one
  inline retry above that copy. Without a saved day, preserve
  local cards and live work without inventing totals. With nothing to show,
  the illustrated retry scrolls clear of the keyboard and composer. The
  manual food picker retries recents or the current search without rebuilding
  the plate.

  A retryable failure keeps the note on its card and leaves the composer
  free. Retry uses the original date, mode and picks. If a submission on
  another day replaces the card, returning to the original day during the
  same visit restores the note only if the composer is empty. Discard and
  an account change clear the corresponding recovery state.

  Only a personal daily meal limit opens the dialog offering
  manual entry or Keep note. An empty composer gets the submitted note
  back. If the user has already started another note, the original stays
  on its card. Neither choice sends another request to analyze the meal.

  Each submitted manual plate keeps its meal ID while the same draft, account,
  date and amounts are retried. If the save response is lost, the client checks
  the submitted day's saved meals for that ID. A match completes the save.
  Otherwise the sheet keeps the draft and lets the user retry. Closing the
  sheet ends that draft's lifetime.

  Any sent message can be **held for Copy / Edit** (`widgets/turn/user_message_bubble.dart`,
  on the shared `KalloHoldMenu`). Edit is the path back to your own words: it parks the
  message in `composerRefillProvider` and the dock refills the field from there
  (`logic/composer/composer_refill.dart`) — deliberately NOT a re-run, so the sentence can
  be fixed first. A draft it displaces comes back from the toast's Undo.
  Manual logging (`widgets/sheets/manual/` + `logic/manual/`), plate first: the meal
  sheet (optional name — blank saves as the ingredient names joined with " + " —, a
  `MacroRing` from `shared/widgets/gauge/`, the plate's rows, Save) stacks an add sheet
  over itself, drawing a strip of the meal above it with the running total. The add sheet
  pages between search (`add/`: recents, then flat rows — Vietnamese name, then "Raw ·
  English name" with the state only where the food's card names one) and a food's page
  (`food/`: the scan result's header, an amount card, and the vessel tape for foods with
  a vessel hint), so each food is weighed as it goes in. Mirrored on web phones by
  `components/logging/input/manual/sheet/`.
  Meal editing (`logic/meal_edit/` + `widgets/meal_edit/` + `widgets/actions/
  meal_hold_menu.dart`): press and hold any meal card — saved or staged — for the
  same menu. Tap anywhere on a saved meal card with details to show or hide
  the breakdown below the title divider. Saved meals keep macros and calories on one line when possible,
  hiding all three icons before wrapping the values. Regular meal cards have a
  thin neutral outline in review and after saving. Saved cheat meals keep their
  single tan outline and approximate calorie total. The time stands alone.
  Expanding a cheat meal shows the saved slider descriptions and any alcohol
  grams above the macro bar.
  Saved cheat meals offer only Remove, with the same confirmation,
  swipe and undo as other saved meals. With a keyboard, Delete requests removal
  and Enter or Space toggles saved portions. Tapping a staged dish opens Edit
  directly. Edit is one sheet: the whole meal (kcal, bar, legend, a Whole meal
  stepper), then each dish with Servings (half steps), Amount (±10) and, for a dish with
  a vessel, Size, which drops the portion ruler open under its row. A dish scales as
  one thing; there is no ingredient level. A saved meal saves per-row gram overrides
  and removals through the existing update endpoint; a staged one hands its dishes back
  to the card for Save meal. Saved meals store no vessel, so Size is pre-save only.
  Portion clarity (`logic/portion/` + `widgets/portion/`): every staged dish the pipeline
  resolved a vessel for carries a `≈ tô vừa` assumption line under it, opening the edit
  sheet on that dish's Size — true-to-scale silhouettes from `assets/portions/` riding a
  **tape measure**:
  the scale scrolls under a fixed accent needle, tall graduations mark each vessel tier,
  and every graduation gives one haptic detent plus a click. The bowl / plate / cup branch
  and the fish / meat / poultry branch share one control (`widgets/portion/ruler/`); only
  the art and the tier labels differ. Web draws the same tape on its manual food page and
  in the meal edit dialog (`components/logging/feed/meal-entry/portion/tape/`). Otherwise a
  port of `components/logging/feed/meal-entry/portion/`; the vessel rides in on the SSE
  `result` frame and on restored `/api/v1/meals/pending` rows.
  **Shared with web — keep them in lockstep.** The tier tables, envelope factors and
  claim band are vendored copies of `lib/ai/portion/data/vessel-tables.ts` and
  `components/logging/feed/meal-entry/portion/portion-anchors.ts`. Drift means the two
  clients commit *different tiers for the same meal* while each stays internally
  consistent, so `test/portion_vessel_assets_test.dart` reads the TypeScript and pins
  every shared number (asset filenames + aspects, `MAX_PIECE_COUNT`, envelope factors,
  `CLAIM_BAND`, `POSITION_MAX`, tier grams/ml). Change a number on one side and that test
  fails. Validation is NOT vendored: `toParsedMeal` (`lib/ai/adapters/parsed-meal.ts`) drops any vessel
  a picker can't safely render, so both clients inherit one guarantee — the Dart parser's
  own checks are defense in depth for rows written before that guard existed.
  For plain rice, every container anchor scales `smallBowlG` by 1 / 1.5 / 2.5 / 3.5,
  then by the vessel count, matching the web `containerAnchorG` helper. The server
  chooses the country bowl band's low or high endpoint when a small or large size
  was typed; the client uses that supplied base unchanged.
- **nutrition** — the title stays pinned; under it, in the page, the chart's name and the
  7/30/90 day menu (`NutritionRangeMenu`), which stay when a range fails to load. The card
  shows the average, its change against the period before (`CalorieChange`: green when it
  moved toward the calorie target, red when it moved away, grey under 50 kcal or with no
  target), the macro chart and the days it counts (`CountedDaysRow`). `daysInRange` stops at
  today and starts when the account did, because the 7-day range is a calendar week that can
  run past today. Web keeps its switch and its "All" link. Both clients send `range: 'auto'` and the SERVER picks the opening window (`lib/domain/nutrition/pattern/summary.ts`) — it is `7d` for everyone since 2026-09-10, where it used to promote heavy loggers to `30d`.
  A failed refresh keeps the matching overview and shows one short toast.
  With no usable overview, the illustrated retry sits directly on the page.
- **privacy** — the two first-meal dialogs, both on the alert card in
  `privacy/widgets/choice_dialog.dart`. AI consent (`logic/ai_consent_gate.dart`) asks
  before the first AI request and records only Allow. Review AI consent reopens
  the dialog without submitting a draft. Auto-sharing
  (`logic/auto_share_gate.dart`) asks before the first meal is saved, when the profile
  has `shouldAskAutoShare: true`. A profile without the field skips the dialog. Either
  answer goes through `PUT /api/v1/profile/sharing` before that save continues. A tap
  outside means private. If the write fails, the dialog stays open, and leaving it
  then cancels the save. Every save path calls the gate: AI, cheat and relog
  confirms, manual, barcode and label logs, and accepting a friend's meal.
  Settings reads the same value (`autoShareToCircleProvider`).
- **settings** — two-level nav. The root's "Hồ sơ dinh dưỡng" rows ARE the onboarding steps
  (body metrics, goal & pace, cooking, region & language), each with a summary subline
  (`settings/logic/profile_summaries.dart`); a row opens that step's own body, prefilled, in
  `SettingsStepPage` and saves through the per-step `POST /api/v1/onboarding/screen`
  (`settings/data/step_save.dart`), which accepts a partial profile. Profile, delete account and
  feedback are the other sub-pages; every one wears `InlineNavBar`.
  The Premium row keeps its crown when the plan lookup fails. Tapping the
  row retries the lookup. Restore purchases remains a separate action.
- **feedback** — The full-width Send button names the option to send without
  a screenshot when the selected file is too large. During a send, the form
  locks the topic, message and attachment. If delivery is uncertain, the draft
  stays open. A manual retry of the same report reuses its ID and uploaded
  screenshot so the server can acknowledge a report it already received.

## Cross-cutting design

- **Inline retries** use `AdjacentRetry` in compact rows. The underlined action
  follows the message and wraps as a unit. The whole message is one accessible
  button. A settings row can place it under the title using `ListRow.status`.
  `InlineRetry` keeps the stacked treatment in larger spaces.
- **Toasts** appear at the top inside the safe area on phones and tablets.
  Identical passive notifications share the same visible pill. Action toasts
  keep independent callbacks so each Undo applies to the correct operation.
  Every Undo uses the five-second `KalloMotion.undoWindow`. Sharing, removing a
  meal and discarding an analysis wait for dismissal before committing.

- **Pending actions** use `KeyedActionLock` for related buttons in onboarding,
  meal invites and profile editing. Each group owns its lock. Disable the
  group while locked and show progress only for the pending key. The paywall
  tracks its action alongside its existing purchase and verification phases.

- **State:** Riverpod providers per feature (`*_providers.dart`); the Supabase session drives
  auth-gated routing. Riverpod controllers wrap streaming (`stream_analysis_controller.dart`).
  Circle feeds and group details retain successful results in memory for five minutes
  after loading. In-flight requests also survive a quick switch away/back, so returning
  reuses the pending request instead of starting a duplicate. Returning after a minute
  starts a background refresh while cached
  posts/faces remain available. Successful refreshes replace the loaded range with
  the fresh head/cursor so older pages can reconcile backdated additions, deleted
  posts and privacy changes (`features/circle/data/feed_refresh/`). Pull-to-refresh
  refreshes posts in place while the request is pending.
  Temporary feed-refresh failures keep posts. If loading an older page fails,
  scrolling stops requesting pages until the viewer retries at the bottom of
  the list or refreshes the feed successfully. Access errors clear the posts.
  Membership/moderation invalidation and account changes still rebuild the affected
  providers, and signed-out cached providers make no request. Failed initial loads
  are not retained. Server `readThroughAt` receipts clear only an older group-list
  snapshot's covered unread state (`lib/features/circle/data/read_state/`); newer messages/list snapshots
  stay unread. Remote group-list changes reconcile at most once per minute of feed
  loads. Older servers without receipts keep the original list-refetch behavior.
- **Navigation:** `go_router` with a `StatefulShellRoute` behind a **floating pill
  tab bar** (`shell/nav/pill_nav_bottom.dart`, or `pill_nav_column.dart` where the
  window has a control column, both around `pill_nav_capsule.dart`). Dashboard,
  nutrition and circle are visible branches. Admin stays off the bar. The
  centre `+` opens a meal and weight menu above the button. The side column
  retains the Add sheet. Both use the Log tab's outline pencil for Log a meal
  and an outline gauge for Log weight. `shell/nav/bottom/bottom_rail.dart`
  places all five glyphs at fixed intervals and derives the highlight and
  curved cutout from the same 4pt inset. Add sits 10.38pt above the other
  glyph centres. The selected destination switches to a filled Lucide glyph
  without moving.
  The bottom bar marks the pencil while Log covers it and restores the
  previous selection on Back. The `test/shell/nav/bottom_bar_test.dart`
  widget test checks the centres and the full curve on both sides. **Log pushes
  full-screen** over the shell as a root page (`LogPage`, a Material route; the
  composer owns its bottom edge; swipe-back returns to the previous tab), like
  `/settings`, which now pushes from the dashboard avatar. Beside a control column
  the shell's capsule stays visible on Log (see "Window layout").
  Circle pushes `/circle/manage` above the shell. A second tap on All opens
  Friends. The group count opens Groups with `?tab=groups`. Selecting a group
  returns to its Circle feed, including when a thread was open in another pane.
  Opening Today from the home screen dismisses the manager.
- **First sign-in.** Saved setup answers still take priority and open `/welcome`.
  Otherwise a new account can use Dashboard navigation while the profile loads.
  The first-session rule compares sign-in and creation times, so it can still
  apply on later launches of the same session. Dismissing setup applies only
  to that account and resets on sign-out.
  While the profile loads or fails, Home shows today's Dashboard if the fetched
  or saved day carries a finished setup and all four goals. A failed refresh of a
  saved day keeps its own Try again, the only one on screen. Without such a day,
  `ProfilePendingHome` shows dashes for unknown readings and goals. A failed read
  or a 15-second wait adds an inline Try again below the header. It reloads only
  the profile. A 401 or 403 from either read hides the day, and so does a profile
  that confirms setup is incomplete. A day that arrived without goals is read again
  once the profile is complete or setup is dismissed. While the app is visible,
  `ProfileRecovery` retries slow or temporarily failed reads. The delay starts at
  15 seconds and doubles up to two minutes. A 401 or 403 stops the retry timer.
  Returning to the app also gives a stalled read another chance. A completed
  profile fills in the Dashboard. If the profile confirms setup is incomplete,
  the router opens onboarding on Home and leaves an active task in another
  screen alone until the user comes back.
- **The back gesture:** every pushed route can be dragged back from ANYWHERE on the
  page, not from iOS's 20pt edge strip (`shell/nav/swipe_back/`, 2026-09-10). It is
  a vendored Cupertino gesture installed once as `KalloTheme.build`'s
  `pageTransitionsTheme`, so routes inherit it by being ordinary `MaterialPage`s —
  which is why there are no `CupertinoPage`s left: one would build its own
  transition and opt that route out. The detector WRAPS each page rather than
  sitting above it, so a horizontal scrollable under the finger (the timeline's
  week pager, the portion and pace rulers, a swipe-to-remove row) wins the gesture
  arena by construction. `SettingsNavigator`'s nested stack still arbitrates
  through `popGestureEnabled`, and the onboarding wizard catches its own
  right-swipe one level further in (`OnboardingStepSwipe`).
- **The pre-auth stack:** `/start → /onboarding → /save-plan` and
  `/start → /sign-in` are **pushes**, so back works by gesture and by chevron; the
  exits that enter the app (`/welcome`, `/dashboard`) stay `go`.
- **Notification destinations.** `routePushTap` opens a post over Circle and
  a meal reminder over the current tab (Dashboard on a cold tap). Group taps
  recheck membership and the feed. A confirmed 403 or 404 offers Back to Circle.
  An invite tap requests that invite by ID and refreshes the inbox even when
  Circle is already open. The requested meal comes first. Only a successful
  read can establish that the offer is gone. Changing accounts or leaving
  Circle clears the request.
- **Window layout (iPhone Duo):** every layout decision reads the window, through
  `WindowLayout` (`shell/window/window_layout.dart`): its size and its safe-area insets.
  Nothing reads the device, its idiom or its orientation, because on iPhone Duo the same
  app moves between the outer display, the inner display, half of a Split View and a strip
  under a pinned video, sometimes mid-session. Three cases follow from it.
  - *A control column.* Duo's outer display, and its inner display in landscape, keep the
    status bar and the system's bars in an 84pt column down one side (the left side for the
    left app of a Split View, or when the closed phone is turned the other way). The side
    insets are lopsided there, which is how the app tells: a classic phone on its side
    reports the same inset on both sides. The tab pill turns into a vertical capsule and
    sits in that column (`shell/tab_scaffold.dart`, `shell/nav/`); content keeps the phone
    layout in what remains. The system's items and our capsule start 8pt inside the
    column, so the app takes those 8pt back (`ColumnSlack`,
    `shell/window/column_slack.dart`, mounted in `app.dart`): everything below it sees a
    76pt column, the capsule's inner edge stands on the column's, and a page's own margin
    is the gap between its content and the capsule, the same as at the window's other
    edge. That leaves 390pt on the outer display. Every page stays out of
    the column, the signed-out flow, onboarding, the paywall and an invite included:
    they put none of our controls in it, and it stays empty below the system's own items
    (owner's ruling, 2026-11-30, after a build that centred those pages on the display).
    Log is a page pushed over the shell on the
    root navigator, and beside a control column it leaves that column to the shell
    (`LogPage`, `shell/nav/over_shell/log_page.dart`): the route stops being opaque, its
    barrier lets taps through, and its transition is clipped short of the column, so the
    shell's own capsule stays where it stands on the tabs and marks Log as current. Today,
    Nutrition and Circle on it leave Log for that tab. The page redraws the part of the
    capsule's shadow it covers (`NavColumnShadow`, beside it), and the branch under the
    page leaves the semantics tree while Log is up. Without a column Log is the plain
    opaque page it was.
  - *Two panes.* A window at least 840pt wide with a control column splits at the fold,
    which runs down the centre of the display (`shared/widgets/panes/two_pane_scaffold.dart`).
    The 40pt strip over the fold stays empty, so the panes are unequal: 0 to 455.5 and
    495.5 to 875 on a 951pt window. Today and Nutrition put the day on the far side
    and the task beside the column. Log puts its days on the far side: the back
    chevron, one week of calorie rings, starting on the person's week start (`Regional.weekStart`), drawn as the web calendar draws them
    (ink while short, green from 85% of the target, bare for the future) and paged a week
    at a time over the 90-day heatmap, then that week's seven days as rows, each with its
    macros and calories on one line. The rows share the height left under the rings, so
    the week ends level with the composer (`features/logging/widgets/days/`). Beside the column is the day
    as one column shows it, less the week strip: the four gauges in one row, the feed
    and the composer; the days beside it say which day it is. The rows read each day through the feed's own provider,
    two at a time after the first frame, so a tapped day is already loaded; no other
    window asks for them. Circle and Settings show list and detail
    (`detail_pane_route.dart`): the route is the same in every window, so a thread that
    sits beside the feed when open is pushed over it once the phone is closed. The signed-out
    flow (`/start`, sign-in, email sign-in, every onboarding step, `/save-plan`) and the
    paywall at its end keep one thing on the far side from the first screen to the last:
    the start preview, the device and its dishes with no wordmark
    (`features/onboarding/widgets/start/start_hero.dart`). The near pane is the screen's
    own column, as on a phone, and wears the wordmark: the bar at the top of the email,
    onboarding and `/save-plan` columns and the paywall, the brand block over the options
    on sign-in, the mark over the title on `/start`. The preview is a `Hero`, so it
    stands still while a route is pushed beside it.
  - *Wide and short.* A window under 500pt tall with at least 560pt of safe width (the
    closed display or a phone on its side, the inner display under a pinned video) puts
    the paywall's table on one side and the header, the title, the plan toggle and the
    buttons on the other, because stacked the pinned buttons covered the whole table
    (`features/paywall/widgets/paywall_split.dart`). Each paywall column shares one
    gutter, close glyph and buttons included (`paywall_gutter.dart`). In the same kind of
    window, with room for all four at full size, Today draws the calorie dial and the
    three macro dials in one row (`features/dashboard/widgets/today/today_dials.dart`).
    The Log header uses the same row (`MacroDialRow` with `leading`), where every dial
    gets the same inset so the gaps between the four arcs are equal.
  - *One bounded column.* A wide window with no control column (the inner display held
    tall, or any phone on its side) keeps each page in a centred 560pt column
    (`page_column.dart`). Held tall, the fold crosses the middle of the window
    (`WindowLayout.foldAcross`): sheets and dialogs stay on one side of it, scrolling
    content crosses it freely.
  Sheets, dialogs, toasts and anchored menus take their frame from `WindowRegions`
  (`shell/window/window_regions.dart`): inside the horizontal safe area, in the pane beside
  the control column when there are two, never on the fold. A fold or a rotation must not
  lose state, so each pane's scroll view sits under a `GlobalKey` and moves between
  arrangements instead of being rebuilt; the selected day, a draft in the composer, an
  analysis in flight and an open thread all survive. The window sizes and insets are
  written down in `test/shell/poses/harness/poses.dart`, measured on the Duo simulator. Flutter
  does not report the fold on iOS (`MediaQuery.displayFeatures` is empty), so the app
  cannot tell flat from half-folded and always keeps the fold strip clear.
- **Motion:** durations and curves are tokens (`theme/kallo_motion.dart`: `KalloMotion`,
  `KalloEase`), named by role. Full rules, and the traps behind them, in `kallo-design/mobile.md`.
- **Dialogs:** one confirmation surface, `shared/widgets/dialog/kallo_confirm.dart`
  (`showKalloConfirm`) — a centred title, a centred muted line, and the two buttons
  **stacked**, affirmative above cancel. It replaced three separate chromes (bare Material
  `AlertDialog`, `CupertinoActionSheet`, and a hand-rolled one). It renders through
  `showCupertinoDialog` on a 270pt `CupertinoPopupSurface`, both buttons full-width pills with
  the destructive one filled `KalloColors.danger`. There is no default affirmative: every call
  passes explicit `confirmLabel`/`cancelLabel` verbs — Remove/Keep, Discard/Keep, Sign out/Stay
  signed in, Leave group/Stay — so both options name what they do (user decision 2026-09-03).
  When the second button is an answer of its own (Skip on a day to confirm), use
  `showKalloChoice`: it returns null for a tap outside or Back, and false for that button.
- **Sheets:** `showNhamSheet` (`shared/widgets/sheet/kallo_sheet.dart`) + `KalloSheetSurface` +
  `KalloSheetHeader` (`kallo_sheet_header.dart`). `isScrollControlled` defaults to **true** —
  Material's default caps a sheet at 9/16 of the screen and clips the rest, which pushed
  action rows off-screen on short phones and in landscape. A sheet whose body is a plain
  `Column` also passes `scrollable: true` so it caps at 90% height and scrolls past it;
  sheets that own a `ListView`/`SingleChildScrollView` must not. `test/sheet_overflow_test.dart`
  pumps every content-hugging sheet at 320×568, 360×640 and landscape, at 1.0x and the
  1.3x Dynamic Type ceiling, and fails if the primary action can't be reached.
- **Data:** `api_client.dart` hits `/api/v1`. A 401 from it gets one Supabase refresh, shared by
  every request that 401'd on the same token, and one resend (`api_auth.dart`); a refresh the
  auth server turns down (a session revoked by a password change or a global sign-out) signs
  the device out, and the redirect sends an in-app route to `/sign-in`. A network failure on
  that refresh keeps the session. Note Drizzle decimals serialize as **strings**, and
  targets are **null** for not-fully-onboarded profiles — models tolerate nulls and fall back to
  the same defaults as the web app.
- **Theming:** warm earthy palette on a cream surface (`theme/kallo_colors.dart`), Lora serif +
  DM Sans (`theme/kallo_typography.dart`) — see the `kallo-design` skill for the brand source.
  Every colour token is a getter onto `KalloPalette.current` (light, Dark or Aurora —
  `theme/kallo_palette.dart`). There is no theme setting: the app is light on a light phone and
  Aurora on a dark one, so it always matches the iOS launch screen. `main()` applies the
  palette before the first frame; `theme/theme_controller.dart` follows the phone's brightness
  at runtime by rebuilding every element in place (state and navigation survive).

## Web parity

Parity work matches the web source 1:1 (`apps/mobile-flutter/AGENTS.md` §3); hand-built widgets
that should be native Cupertino ones are covered in `.agents/skills/kallo-design/mobile.md`.
`flutter analyze` is kept clean (0 errors).

## History: the RN app

An earlier React Native / Expo port (`apps/mobile`) was removed once the Flutter app reached
parity. The Flutter app kept that port's bundle id (`com.khoivo.nham`), so it inherits the same
TestFlight record — see [releasing.md](./releasing.md).
