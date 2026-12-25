/// Riverpod port of the logging surface's react-query hooks
/// (`use-logging-day`, `use-meal-dates`, `use-meal-mutations`) and the profile
/// fetch from `logging.tsx`.
///
/// Query keys / staleness / optimistic-update semantics mirror the RN hooks:
///   - the day query keys on (userId, date, tz) — `LoggingDayKeys.byUserDateOffset`,
///   - meal-dates keys on (userId, tz) — `mealDatesKey`,
///   - confirm/delete optimistically mutate the day cache then refetch
///     (the day) + the meal-dates list on settle.
library;

import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../models/http/api_error.dart';
import '../../../services/auth/session_provider.dart';
import '../../../services/http/api_client.dart';
import '../../../models/logging/cheat.dart';
import '../../circle/data/circle_providers.dart'
    show refreshInvitesAfterRelease;
// Prefixed: dashboard_providers also exports a `loggingDayProvider`.
import '../../dashboard/data/dashboard_cache.dart';
import '../../dashboard/data/dashboard_providers.dart' as dash;
import '../../dashboard/data/progress_archive_provider.dart';
import '../../dashboard/logic/progress/day_span.dart' show kProgressDays;
import '../../nutrition/providers/nutrition_overview_provider.dart';
import '../logic/meal_log_mode.dart';
import 'days/day_list_provider.dart';
import 'logging_keys.dart';
import 'logging_models.dart';
import 'handoff_slots.dart';
import 'stream_analysis_controller.dart';
import '../../../services/push/ask_after_save.dart';

/// Identity for the day query family: (userId, date). The timezone offset is
/// derived at fetch time (it's constant within a session), matching the RN hook
/// which reads `new Date().getTimezoneOffset()` inline.
class LoggingDayArgs {
  const LoggingDayArgs(this.userId, this.date);
  final String userId;
  final String date;

  @override
  bool operator ==(Object other) =>
      other is LoggingDayArgs && other.userId == userId && other.date == date;

  @override
  int get hashCode => Object.hash(userId, date);
}

/// Loads a day's persisted meals + pending confirmations.
///
/// AsyncNotifier (not a bare FutureProvider) so the mutations can mutate the
/// cache optimistically — the RN `queryClient.setQueriesData` analogue — and
/// roll back on error, all keyed on the same (userId, date) family entry as the
/// 3-element invalidation prefix `LoggingDayKeys.byUserDate`.
class LoggingDayNotifier
    extends FamilyAsyncNotifier<LoggingDayData, LoggingDayArgs> {
  @override
  Future<LoggingDayData> build(LoggingDayArgs arg) async {
    // Not autoDispose, so an error outlives the session that caused it —
    // see [signedInUserIdProvider].
    requireSignedInAs(ref, arg.userId);
    final api = ref.watch(apiClientProvider);
    final tz = timezoneOffsetMinutes();
    final path =
        '/api/v1/logging/day?date=${Uri.encodeComponent(arg.date)}&tz=$tz';
    final json = await api.get<Map<String, dynamic>>(path);
    final day = LoggingDayData.fromJson(json);
    refreshInvitesAfterRelease(ref, released: day.releasedInvites);
    return day;
  }

  /// Replace a persisted meal in place by id from an authoritative server
  /// response (the amount-edit reconcile). Same id, so the card updates without
  /// a remount — mirrors the web `upsertById` in `use-meal-mutations`. A no-op
  /// if the meal isn't in the current cache.
  void reconcileMeal(PersistedMeal meal) {
    final current = state.valueOrNull;
    if (current == null) return;
    if (!current.persistedMeals.any((m) => m.id == meal.id)) return;
    state = AsyncData(
      current.copyWith(
        persistedMeals: [
          for (final m in current.persistedMeals)
            if (m.id == meal.id) meal else m,
        ],
      ),
    );
  }

  /// Refetch from the server (the `onSettled` invalidation analogue).
  Future<void> refresh() => ref.refresh(
    loggingDayProvider(LoggingDayArgs(arg.userId, arg.date)).future,
  );
}

final loggingDayProvider = AsyncNotifierProvider.family<
  LoggingDayNotifier,
  LoggingDayData,
  LoggingDayArgs
>(LoggingDayNotifier.new);

/// Loads the set of dates that have logged meals (timeline "has meals" dots).
/// Keyed per-user; the timezone offset is folded in at fetch time.
final mealDatesProvider = FutureProvider.autoDispose.family<
  List<String>,
  String?
>((ref, userId) async {
  if (userId == null) return const [];
  // Keep this alive briefly so tab switches don't refetch (mirrors staleTime).
  final link = ref.keepAlive();
  Timer? timer;
  ref.onDispose(() => timer?.cancel());
  ref.onCancel(() {
    timer = Timer(const Duration(seconds: 60), link.close);
  });
  ref.onResume(() => timer?.cancel());

  final api = ref.watch(apiClientProvider);
  final tz = timezoneOffsetMinutes();
  return api
      .get<List<dynamic>>('/api/v1/meals/dates?tz=$tz')
      .then((list) => list.cast<String>());
});

/// Recent, de-duplicated cheat occasions — the "log it again" picker shown
/// above the composer while in cheat mode (`GET /api/v1/meals/cheat-occasions`).
/// Keyed per-user; invalidated by [invalidateMealSurfaces] so a fresh cheat
/// save refreshes the list.
///
/// Fetches the server's ceiling (12), not the handful on screen: the picker
/// filters THIS list as you type (`filterCheatOccasions`), on the device and
/// without a request per keystroke, so the list is the whole search space.
final recentCheatOccasionsProvider = FutureProvider.autoDispose
    .family<List<RecentCheatOccasion>, String?>((ref, userId) async {
      if (userId == null) return const [];
      final api = ref.watch(apiClientProvider);
      final list = await api.get<List<dynamic>>(
        '/api/v1/meals/cheat-occasions?limit=12',
      );
      return list
          .map((e) => RecentCheatOccasion.fromJson(e as Map<String, dynamic>))
          .toList();
    });

/// Stage a past cheat occasion for re-logging without re-running the estimator
/// (`POST /api/v1/meals/cheat-repeat`), then refresh the day so the staged
/// pending surfaces as a seeded slider card. Same server path as the web's
/// "log it again"; delivery is via the day refetch instead of local chat state.
Future<void> stageCheatRepeat(
  WidgetRef ref, {
  required String userId,
  required String sourceMealId,
  required String date,
}) async {
  final api = ref.read(apiClientProvider);
  await api.post<Map<String, dynamic>>('/api/v1/meals/cheat-repeat', {
    'sourceMealId': sourceMealId,
    'loggedDate': date,
    'timezoneOffset': timezoneOffsetMinutes(),
  });
  await ref
      .read(loggingDayProvider(LoggingDayArgs(userId, date)).notifier)
      .refresh();
}

/// The persistent composer mode — the pill on the input bar.
///
/// Session state rather than a field on [FeedArea] because a meal can now be
/// composed from TWO places (the feed composer and the dashboard's quick-log
/// sheet) and both must mean the same thing by "cheat". Holding it here is what
/// lets the quick-log sheet offer the real mode selector: the mode the user
/// picks in the sheet IS the mode `startMealAnalysis` runs in when the feed
/// claims the parked text — no second value to smuggle across the hand-off, and
/// no way for the two surfaces to disagree.
///
/// Only `normal` and `cheat` are ever stored: `manual` and `barcode` are
/// one-shot sheets that deliberately leave the persistent mode untouched.
final mealLogModeProvider = StateProvider<MealLogMode>(
  (ref) => MealLogMode.normal,
);

/// Indulgence magnitude for cheat mode — scales the slider anchor grams
/// server-side. Defaults to medium, like the web picker. Lifted alongside
/// [mealLogModeProvider] for the same reason: it is read at analyze time,
/// whichever surface composed the meal.
final cheatIntensityProvider = StateProvider<CheatIntensity>(
  (ref) => CheatIntensity.medium,
);

/// Drops the composer state belonging to an account that is leaving.
///
/// The providers below are the only user-content-bearing state in the app that
/// is NOT `autoDispose` — they have to survive a navigation, because one
/// surface writes them and another reads them. That also means they survive a
/// sign-out unless something clears them, which would hand user A's parked
/// meal to whoever signs in next.
///
/// Every handoff slot in `handoff_slots.dart` belongs in this list. They are
/// session-scoped by construction, so one left out is not a smaller version of
/// this bug — it is the whole bug, for that slot.
///
/// Lives here rather than inline in the session listener so the identity rule
/// — the part that actually decides whether to clear — is testable without
/// standing up the whole app.
///
/// Returns true when it cleared, so callers (and tests) can assert on it.
bool resetComposerStateForAccountChange(
  WidgetRef ref, {
  required String? previousUserId,
  required String? nextUserId,
}) {
  // Same account (including a token refresh, which re-emits the same id):
  // leave a half-typed meal exactly where the user left it.
  if (previousUserId == nextUserId) return false;
  ref.invalidate(pendingMealProvider);
  ref.invalidate(composerRefillProvider);
  // The third handoff slot. Without it, A taking a cheat share and signing out
  // before the feed claims the parked date sends B's first logging build to a
  // day A picked — B's own feed, on a date that means nothing to them.
  ref.invalidate(pendingLoggingDayProvider);
  ref.invalidate(mealLogModeProvider);
  ref.invalidate(cheatIntensityProvider);
  ref.invalidate(streamAnalysisProvider);
  return true;
}

/// Session-scoped dismiss state for the once-daily "yesterday looks
/// under-logged" nudge, keyed by the yesterday date so a fresh day re-prompts.
/// Mirrors the web's in-memory `yesterdayPromptDismissed` useState — it resets
/// on app relaunch (not persisted), so the prompt is at most once per session.
final yesterdayPromptDismissedProvider = StateProvider.family<bool, String>(
  (ref, date) => false,
);

/// The onboarding profile row the logging screen needs (calorie + macro
/// targets). Mirrors RN `useQuery({ queryKey: onboardingKeys.profile, ... })`.
final loggingProfileProvider =
    FutureProvider.autoDispose<Map<String, dynamic>?>((ref) async {
      final api = ref.watch(apiClientProvider);
      return api.get<Map<String, dynamic>?>('/api/v1/onboarding/profile');
    });

/// Mark every meal-keyed surface stale after a meal mutation: the day feed
/// (optional — confirm awaits an explicit refresh instead), the timeline dots,
/// the recent-cheat chips, and the dashboard bundle/day. The dashboard reads the
/// day/macros/heatmap off its own bundle, keyed by (userId, date) — it must be
/// invalidated too or the Today card + week-strip ring keep showing the pre-log
/// cache.
///
/// Takes the `invalidate` method rather than a `ref` so a single canonical set
/// serves both provider callers (`ref.invalidate`, a [Ref]) and widget callers
/// (`ref.invalidate`, a `WidgetRef`) — the two ref types share the method but no
/// common supertype, so the tear-off is what unifies them.
void invalidateMealSurfaces(
  void Function(ProviderOrFamily) invalidate,
  String userId,
  String date, {
  bool includeDay = true,
}) {
  if (includeDay) {
    invalidate(loggingDayProvider(LoggingDayArgs(userId, date)));
  }
  invalidate(mealDatesProvider(userId));
  invalidate(loggingDayListProvider(userId));
  invalidate(recentCheatOccasionsProvider(userId));
  for (final day in {date, todayDateString()}) {
    invalidate(dash.dashboardBundleProvider((userId: userId, date: day)));
  }
  final firstOnHome = addDays(todayDateString(), 1 - kProgressDays);
  if (date.compareTo(firstOnHome) < 0) invalidate(progressArchiveProvider);
  // A meal written before the dashboard first opened this session must not be
  // hidden behind the copy saved for a fast launch.
  DashboardCache.forget(userId);
  invalidate(dash.dashboardDayProvider((userId: userId, date: date)));
  // The whole family — every cached (range, day scope) overview is now stale.
  // Without this the nutrition page keeps serving pre-log numbers, and each
  // cached selection holds a different vintage, which reads as the day-scope
  // toggle changing numbers on its own.
  invalidate(nutritionOverviewProvider);
}

/// Settle the surfaces a committed meal write touched, and NEVER throw.
///
/// The write COMMITTED the moment its POST returned, so nothing here may turn a
/// saved meal into a failed save. A refetch that fails (flaky network) falls
/// back to invalidation; an invalidate that throws in turn (the sheet's own
/// scope gone while the POST was in flight) is swallowed with it. Report
/// failure from here and the user logs the same thing a SECOND time.
///
/// AWAITED by every caller, and before the sheet pops: popping fires the
/// feed's pin to the tail. A bare invalidate lands the refetch after the pin
/// has released, so the feed rides to the PREVIOUS last card and opens a
/// screen of empty room under it.
///
/// [read] and [invalidate] are taken as functions rather than a `Ref`: the
/// three callers hold a Notifier `Ref` (barcode, label scan) or a `WidgetRef`
/// (relog staging), and Riverpod 2 gives those two no common supertype. Tear
/// off `ref.read` / `ref.invalidate` at the call site — the shape
/// [invalidateMealSurfaces] already uses.
///
/// [also] runs INSIDE the same swallow, for the surfaces only one caller has to
/// drop.
Future<void> settleAfterMealWrite(
  T Function<T>(ProviderListenable<T> provider) read,
  void Function(ProviderOrFamily provider) invalidate, {
  required String userId,
  required String date,
  void Function()? also,
}) async {
  final day = loggingDayProvider(LoggingDayArgs(userId, date));
  try {
    try {
      await read(day.notifier).refresh();
    } catch (_) {
      invalidate(day);
    }
    also?.call();
  } catch (_) {
    // The write stands. Nothing left to refresh means nothing left to do.
  }
}

/// A one-shot log retried with the id of a meal THIS account already saved
/// (`MEAL_ALREADY_SAVED`, from `confirmStagedMeal`): the first try landed and
/// its answer was lost. The meal exists, so the retry succeeded — never a
/// second meal, never an error for a saved one. A plain `CONFLICT` (an id this
/// account does not own) stays an error.
bool isMealAlreadySaved(Object error) =>
    error is ApiError && error.code == 'MEAL_ALREADY_SAVED';

/// Confirm a pending analysis into a saved meal, then refetch the day.
///
/// Deliberately NOT optimistic. Dropping the staged row the instant confirm was
/// tapped collapsed the feed around it and re-expanded it a round-trip later
/// when the saved meal arrived — most visible when the confirmed meal had
/// unconfirmed neighbours, which all slid up and back down. The card now holds
/// its slot, inert, until the refetch swaps it for the saved one in place.
/// There is no rollback for the same reason: nothing was removed to restore.
///
/// State `== true` while the confirm and its refetch are in flight (the RN
/// `confirmMeal.isPending` the feed disables steppers on). Exposed as a
/// per-user [Notifier] so the UI rebuilds when it flips.
class ConfirmMealNotifier extends FamilyNotifier<bool, String> {
  @override
  bool build(String userId) => false;

  Future<void> confirm({
    required String analysisId,
    required String mealId,
    required String originDate,
    List<Map<String, dynamic>>? edits,
    // Cheat-meal: the user's chosen slider positions (wire-keyed, 0–10). The
    // server recomputes nutrition from the staged spec + these levels.
    Map<String, double>? levels,
  }) async {
    final api = ref.read(apiClientProvider);
    final dayArgs = LoggingDayArgs(arg, originDate);
    final notifier = ref.read(loggingDayProvider(dayArgs).notifier);

    state = true;
    try {
      await api.post<void>('/api/v1/meals/confirm', {
        'analysisId': analysisId,
        'mealId': mealId,
        if (edits != null && edits.isNotEmpty) 'edits': edits,
        if (levels != null) 'levels': levels,
      });
      askForNotificationsAfterSave(ref.read);
    } finally {
      // onSettled: refetch the day (awaited — the feed swaps the pending card
      // for the saved one) + invalidate the other meal-keyed surfaces. The busy
      // flag is only released afterwards: it is what keeps the still-showing
      // staged card from being confirmed a second time in the gap.
      try {
        await notifier.refresh();
      } catch (_) {
        ref.invalidate(loggingDayProvider(dayArgs));
      }
      state = false;
      invalidateMealSurfaces(
        ref.invalidate,
        arg,
        originDate,
        includeDay: false,
      );
    }
  }
}

/// Per-user confirm notifier. `isPending` == the bool state.
final confirmMealProvider =
    NotifierProvider.family<ConfirmMealNotifier, bool, String>(
      ConfirmMealNotifier.new,
    );
