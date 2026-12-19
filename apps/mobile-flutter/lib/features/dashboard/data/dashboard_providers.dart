/// Riverpod providers for the dashboard surface.
///
/// These replace the RN react-query hooks (`use-dashboard`, `use-heatmap`,
/// `use-weight`) while preserving the SAME query-key tuples, staleness, retry
/// policy, and the one-request "bundle seeds the section caches" semantics.
///
/// Mapping:
///   - `useDashboard(userId, date)`  → [dashboardBundleProvider] (family).
///     Fetches `GET /api/v1/dashboard` once; the section providers below read
///     their slice off this result instead of firing their own request — the
///     Riverpod equivalent of the web's `queryClient.setQueryData` seeding.
///   - `useLoggingDay`              → [loggingDayProvider].
///   - `useWeightSummary('30d')`    → [weightSummaryProvider].
///   - `useHeatmap('90d')`          → [heatmapProvider].
///   - `useLogWeight()`             → [logWeight] (invalidates the bundle).
///
/// The screen gates all sections behind [dashboardBundleProvider], so by the
/// time the section providers are watched the bundle is already resolved — they
/// resolve synchronously from cache with no second round-trip.
library;

import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../services/auth/session_provider.dart';
import '../../../services/http/api_client.dart';
import '../../circle/data/circle_providers.dart'
    show refreshInvitesAfterRelease;
import '../../nutrition/providers/nutrition_overview_provider.dart';
import '../../onboarding/data/profile_row.dart';
import '../../onboarding/logic/progress.dart';
import '../../onboarding/providers/first_session_profile.dart';
import '../../onboarding/providers/onboarding_providers.dart';
import '../../../services/http/query.dart';
import '../../../models/http/access_loss.dart';
import '../../../models/profile/dashboard.dart';
import '../../../models/profile/weight.dart';
import 'dashboard_cache.dart';
import 'dashboard_load.dart';
import 'logging_day.dart';
import '../../../models/http/api_error.dart';

/// The aggregate dashboard payload — `GET /api/v1/dashboard` decoded into its
/// four slices. Keyed by `(userId, date)`, like the RN
/// `['dashboard-bundle', userId, date, timezoneOffset]` query key.
class DashboardBundle {
  const DashboardBundle({
    required this.profile,
    required this.day,
    required this.weightSummary,
    required this.heatmap,
    this.saved = false,
    this.hasOwnGoals = false,
    this.timezoneOffset,
  });

  /// Nullable: a user who never finished onboarding has no profile row.
  final DashboardProfile? profile;
  final LoggingDayData day;
  final WeightSummaryData weightSummary;
  final HeatmapData heatmap;
  final bool saved;
  final bool hasOwnGoals;
  final int? timezoneOffset;

  factory DashboardBundle.fromJson(
    Map<String, dynamic> json, {
    bool saved = false,
    int? timezoneOffset,
  }) => DashboardBundle(
    saved: saved,
    hasOwnGoals: _hasOwnGoals(json['profile'] as Map<String, dynamic>?),
    timezoneOffset: timezoneOffset,
    profile:
        json['profile'] == null
            ? null
            : DashboardProfile.fromJson(
              json['profile'] as Map<String, dynamic>,
            ),
    day: LoggingDayData.fromJson(json['day'] as Map<String, dynamic>),
    weightSummary: WeightSummaryData.fromJson(
      json['weightSummary'] as Map<String, dynamic>,
    ),
    heatmap: HeatmapData.fromJson(json['heatmap'] as Map<String, dynamic>),
  );
}

bool _hasOwnGoals(Map<String, dynamic>? profile) {
  if (profile == null) return false;
  final row = ProfileRow.fromJson(profile);
  return !shouldShowOnboardingResume(row, row.onboardingStep) &&
      const [
        'calorieTarget',
        'proteinTargetG',
        'carbsTargetG',
        'fatTargetG',
      ].every((target) => row.field(target) is num);
}

/// Arguments for the bundle family — `(userId, date)`. The timezone offset is
/// derived inside the provider (same as the RN hook), so it is not part of the
/// family key but IS part of the request, matching the RN query key.
typedef DashboardArgs = ({String userId, String date});

/// Local timezone offset in MINUTES, matching JS `Date.getTimezoneOffset()`
/// (positive WEST of UTC). Dart's `timeZoneOffset` is positive EAST, so negate.
int localTimezoneOffsetMinutes() => -DateTime.now().timeZoneOffset.inMinutes;

final timezoneOffsetReaderProvider = Provider<int Function()>(
  (ref) => localTimezoneOffsetMinutes,
);

Future<DashboardBundle?> _savedBundle(
  DashboardCache cache,
  DashboardArgs args,
  int tz,
) async {
  final json = await cache.takeOnce(args.userId, args.date, tz);
  if (json == null) return null;
  try {
    return DashboardBundle.fromJson(json, saved: true, timezoneOffset: tz);
  } catch (_) {
    return null;
  }
}

/// `useDashboard` → one aggregate fetch for the whole screen.
///
/// A WRITE that invalidates this provider must also call
/// [DashboardCache.forget] (or [DashboardCache.forgetAll]): invalidating a
/// family entry nobody has read yet does nothing, so the first read after the
/// write would otherwise get the copy saved for a fast launch.
final dashboardBundleProvider =
    FutureProvider.family<DashboardBundle, DashboardArgs>((ref, args) async {
      final refused = ref.watch(_refusedDashboardsProvider);
      if (ref.watch(signedInUserIdProvider) != args.userId) refused.add(args);
      // Not autoDispose, so an error outlives the session that caused it —
      // see [signedInUserIdProvider].
      requireSignedInAs(ref, args.userId);
      final api = ref.watch(apiClientProvider);
      final cache = ref.watch(dashboardCacheProvider);
      final tz = ref.watch(timezoneOffsetReaderProvider)();
      final load = DashboardLoad(ref);

      Future<DashboardBundle> fetch() async {
        load.requireCurrent();
        final date = Uri.encodeComponent(args.date);
        final json = await api.get<Map<String, dynamic>>(
          '/api/v1/dashboard?date=$date&tz=$tz',
        );
        final bundle = DashboardBundle.fromJson(json, timezoneOffset: tz);
        if (load.isCurrent) {
          refreshInvitesAfterRelease(ref, released: bundle.day.releasedInvites);
          unawaited(cache.save(args.userId, args.date, tz, json));
        }
        return bundle;
      }

      try {
        final bundle = await load.run(
          () async =>
              await _savedBundle(cache, args, tz) ?? await runWithRetry(fetch),
        );
        if (load.isCurrent) refused.remove(args);
        // First build this session: show the last saved answer for today at
        // once, and rebuild straight away to fetch the real one. The screen
        // keeps the saved data on screen during that refresh.
        if (bundle.saved) {
          Future.microtask(() {
            if (load.isCurrent) ref.invalidateSelf();
          });
        }
        return bundle;
      } catch (error) {
        if (load.isCurrent && isAccessLoss(error)) {
          refused.add(args);
          unawaited(cache.clear(args.userId));
        }
        rethrow;
      }
    });

final _refusedDashboardsProvider = Provider<Set<DashboardArgs>>((ref) => {});

typedef DashboardView = ({DashboardBundle? bundle, Object? error, bool busy});

final dashboardViewProvider = Provider.family<DashboardView, DashboardArgs>((
  ref,
  args,
) {
  final load = ref.watch(dashboardBundleProvider(args));
  final bundle = load.valueOrNull;
  final tz = bundle?.timezoneOffset;
  final hidden =
      isAccessLoss(load.error) ||
      ref.watch(_refusedDashboardsProvider).contains(args) ||
      (tz != null && tz != ref.watch(timezoneOffsetReaderProvider)());
  return (
    bundle: hidden ? null : bundle,
    error: load.error,
    busy: load.isLoading,
  );
});

final _firstSessionDropsProvider = Provider.family<void, DashboardArgs>((
  ref,
  args,
) {
  final lifetime = DashboardLoad(ref);
  bool active() =>
      lifetime.isCurrent && ref.read(signedInUserIdProvider) == args.userId;

  void drop() {
    ref.read(_refusedDashboardsProvider).add(args);
    ref.invalidate(dashboardBundleProvider(args));
    ref.invalidate(dashboardViewProvider(args));
  }

  ref.listen(profileProvider, (_, profile) {
    if (profile.isLoading || !isAccessLoss(profile.error)) return;
    Future.microtask(() async {
      if (!active() || !ref.read(firstSessionProfilePendingProvider)) return;
      final cache = ref.read(dashboardCacheProvider);
      drop();
      await cache.clear(args.userId);
    });
  });
  ref.listen(firstSessionProfilePendingProvider, (_, pending) {
    if (pending) return;
    scheduleMicrotask(() {
      if (!active() || ref.read(firstSessionProfilePendingProvider)) return;
      final view = ref.read(dashboardViewProvider(args));
      if (view.bundle?.hasOwnGoals ?? view.busy) return;
      drop();
    });
  });
});

final firstSessionHomeBlankProvider = Provider.family<bool, DashboardArgs>((
  ref,
  args,
) {
  if (!ref.watch(firstSessionProfilePendingProvider)) return false;
  ref.watch(_firstSessionDropsProvider(args));
  final profile = ref.watch(profileProvider);
  final confirmedIncomplete =
      profile.valueOrNull != null || (profile.hasValue && !profile.hasError);
  if (!profile.isReloading &&
      (confirmedIncomplete || isAccessLoss(profile.error))) {
    return true;
  }
  final bundle = ref.watch(dashboardViewProvider(args)).bundle;
  return bundle == null || !bundle.hasOwnGoals;
});

FutureOr<T> _shown<T>(
  Ref<Object?> ref,
  DashboardArgs args,
  T Function(DashboardBundle bundle) slice,
) {
  final bundle = ref.watch(
    dashboardViewProvider(args).select((view) => view.bundle),
  );
  if (bundle != null) return slice(bundle);
  return ref.watch(dashboardBundleProvider(args).future).then(slice);
}

final shownDayProvider = FutureProvider.family<LoggingDayData, DashboardArgs>(
  (ref, args) => _shown(ref, args, (bundle) => bundle.day),
);

/// `useLoggingDay` → today's persisted meals. Reads the slice the bundle
/// already fetched (cache-seed parity). Keyed by `(userId, date)`.
final loggingDayProvider = FutureProvider.family<LoggingDayData, DashboardArgs>(
  (ref, args) async {
    final bundle = await ref.watch(dashboardBundleProvider(args).future);
    return bundle.day;
  },
);

/// Per-day meal slice for the dashboard's paged day-viewer.
///
/// Browsing a past day must NOT refetch the whole 90d heatmap + profile + weight
/// bundle just to swap the meal list. This hits the same lightweight
/// `GET /api/v1/logging/day` endpoint the logging surface uses and decodes only
/// the [LoggingDayData] (persistedMeals) slice the Today card renders. The
/// *anchor* day (today) still reads off the already-warm bundle so the first
/// page costs no extra round-trip; only swiping to another day fetches.
///
/// Deliberately NOT autoDispose: the pager keeps day slices cached while the
/// user swipes back and forth (autoDispose would refetch on every page turn).
/// The trade-off is that mutations must invalidate the affected date
/// explicitly — meal confirm ([ConfirmMealNotifier]) and meal delete
/// (the feed's swipe-remove) both do.
final dashboardDayProvider =
    FutureProvider.family<LoggingDayData, DashboardArgs>((ref, args) async {
      requireSignedInAs(ref, args.userId);
      final api = ref.watch(apiClientProvider);
      final tz = localTimezoneOffsetMinutes();
      final date = Uri.encodeComponent(args.date);
      return runWithRetry(() async {
        final json = await api.get<Map<String, dynamic>>(
          '/api/v1/logging/day?date=$date&tz=$tz',
        );
        final day = LoggingDayData.fromJson(json);
        refreshInvitesAfterRelease(ref, released: day.releasedInvites);
        return day;
      });
    });

/// `useWeightSummary('30d')` → the 30-day weight summary slice. The mobile
/// chart is fixed at 30d (the section header shows the passive "30 days"
/// label), so this reads `bundle.weightSummary` directly.
final weightSummaryProvider =
    FutureProvider.family<WeightSummaryData, DashboardArgs>(
      (ref, args) => _shown(ref, args, (bundle) => bundle.weightSummary),
    );

/// The range the heatmap card resolved to for the width it was given.
///
/// Set by the card after layout, because only the card knows how wide it is.
/// Defaults to the 90-day window — what every phone width resolves to — so the
/// first paint uses the range already in the bundle and no second request is
/// made on the device most users are holding.
final heatmapRangeProvider = StateProvider<HeatmapRange>(
  (ref) => HeatmapRange.d90,
);

/// `useHeatmap(range)` → the adherence heatmap slice.
///
/// The bundle always carries the 90-day window, so that case costs nothing. A
/// wider layout (a tablet) resolves to the year and pays one extra request for
/// it — keyed on the RESOLVED RANGE, not on the raw width, so rotating or
/// resizing within a range cannot thrash the cache.
final heatmapProvider = FutureProvider.family<HeatmapData, DashboardArgs>((
  ref,
  args,
) {
  requireSignedInAs(ref, args.userId);
  final range = ref.watch(heatmapRangeProvider);
  if (range == HeatmapRange.d90) {
    return _shown(ref, args, (bundle) => bundle.heatmap);
  }
  final tz = localTimezoneOffsetMinutes();
  return ref
      .watch(apiClientProvider)
      .get<Map<String, dynamic>>(
        '/api/v1/dashboard/heatmap?range=${range.value}&tz=$tz',
      )
      .then(HeatmapData.fromJson);
});

/// `useLogWeight()` → logs (upserts) a day's weight via `POST /api/v1/weight`,
/// then invalidates the bundle (and thus every section that reads off it) so
/// the chart + weight card refetch — mirroring the RN broad
/// `weightSummaryKeys.all` invalidation. Throws [ApiError] on failure; the
/// caller surfaces `error.message`.
Future<void> logWeight(
  WidgetRef ref, {
  required DashboardArgs args,
  required String loggedDate,
  required double weightKg,
}) async {
  final api = ref.read(apiClientProvider);
  await api.post<dynamic>('/api/v1/weight', {
    'loggedDate': loggedDate,
    'weightKg': weightKg,
  });
  DashboardCache.forget(args.userId);
  ref.invalidate(dashboardBundleProvider(args));
  // The iron target follows the latest weigh-in, so every cached nutrition
  // overview is stale too.
  ref.invalidate(nutritionOverviewProvider);
}
