/// Riverpod port of the web nutrition-overview query.
///
/// Mirrors the web `NutritionShell`
/// (`components/nutrition/nutrition-shell.tsx`) exactly: 4-element key by
/// range + timezone bucket (`['nutrition','overview', range, tz ?? 'utc']`),
/// `retry:false`, 5-minute `staleTime`, and `placeholderData: keepPreviousData`
/// so the editorial layout stays in place while a new range refetches.
library;

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../models/http/api_error.dart';
import '../../../services/billing/entitlement_state.dart';
import '../../../services/billing/entitlements_provider.dart';
import '../../../services/http/api_client.dart';
import '../../../services/auth/session_provider.dart';
import '../../../models/nutrition/nutrition.dart';

/// Raw `getTimezoneOffset()` parity: JS returns minutes POSITIVE west of UTC.
/// Dart's `timeZoneOffset` is positive EAST of UTC, so we negate it.
int nutritionTimezoneOffset() => -DateTime.now().timeZoneOffset.inMinutes;

/// The family argument: the requested range plus the day scope (all vs complete
/// days) the averages/series are computed over.
typedef NutritionOverviewArg =
    ({
      String userId,
      NutritionRangeInput range,
      NutritionDayScope scope,
      int weekStart,
    });

/// `keepPreviousData` semantics: a provider instance seeds from its own last
/// overview when it has one, and otherwise from whatever the account last saw —
/// so switching range or day scope keeps the page standing while the new
/// numbers land, rather than blanking to a grey skeleton and back.
final nutritionOverviewProvider = AsyncNotifierProvider.family<
  NutritionOverviewNotifier,
  NutritionOverview,
  NutritionOverviewArg
>(NutritionOverviewNotifier.new);

/// The last successful overview for each selection, so a returning instance
/// renders instantly instead of collapsing to a skeleton.
final Map<String, NutritionOverview> _lastOverviewByArg = {};

/// The last successful overview for the ACCOUNT, whatever selection produced
/// it — the fallback seed when a selection has nothing of its own yet.
///
/// This is `keepPreviousData`: switching range or day scope keeps the page
/// standing and swaps the numbers when they land, rather than blanking to grey
/// and back. It is safe now that the range selector reads the REQUESTED range
/// rather than the seeded overview's `resolvedRange` — otherwise the stale
/// value drove the highlight and 30d → 90d flashed 7d on the way.
final Map<String, NutritionOverview> _lastOverviewByAccount = {};

/// The tier the cached overviews were fetched under. An overview is
/// entitlement-shaped — `micronutrientsLocked` and the emptied premium
/// sections depend on what the server saw — so a tier flip has to drop the
/// seeds rather than flash a stale locked (or stale unlocked) page.
EntitlementTier? _cachedTier;

String _accountKey(String userId) => '$userId:${nutritionTimezoneOffset()}';

String _overviewCacheKey(NutritionOverviewArg arg) =>
    '${_accountKey(arg.userId)}:${arg.range.value}:${arg.scope.value}:'
    '${arg.weekStart}';

NutritionOverview? usableOverview(
  NutritionOverviewArg arg,
  AsyncValue<NutritionOverview> async,
) {
  final value = async.valueOrNull;
  if (!async.hasError || value == null) return value;
  final error = async.error;
  if (error is ApiError && (error.status == 401 || error.status == 403)) {
    return null;
  }
  return isOverviewFor(arg, value) ? value : null;
}

final _scopeOf = Expando<NutritionDayScope>();

NutritionDayScope? overviewScope(NutritionOverview overview) =>
    _scopeOf[overview];

bool isOverviewFor(NutritionOverviewArg arg, NutritionOverview overview) =>
    identical(overview, _lastOverviewByArg[_overviewCacheKey(arg)]);

class NutritionOverviewNotifier
    extends FamilyAsyncNotifier<NutritionOverview, NutritionOverviewArg> {
  Object? _activeBuild;

  bool _isCurrent(Object? requestBuild) =>
      requestBuild != null &&
      requestBuild == _activeBuild &&
      ref.read(signedInUserIdProvider) == arg.userId;

  @override
  Future<NutritionOverview> build(NutritionOverviewArg arg) async {
    // Signed out it makes no request; a token refresh (same account) does not
    // refetch.
    final userId = arg.userId;
    requireSignedInAs(ref, userId);
    final requestBuild = Object();
    _activeBuild = requestBuild;
    ref.onDispose(() => _activeBuild = null);
    // Watched, not read: a purchase (or a lapse) rebuilds this provider, which
    // refetches the overview under the new tier. Null means "not resolved yet"
    // — never a reason to throw away good data.
    final tier = ref.watch(
      entitlementsProvider(userId).select((e) => e.valueOrNull?.tier),
    );
    if (tier != null && tier != _cachedTier) {
      _cachedTier = tier;
      _lastOverviewByArg.clear();
      _lastOverviewByAccount.clear();
    }
    final cacheKey = _overviewCacheKey(arg);
    // This selection's own data if we have it, otherwise whatever the account
    // last saw, so the layout never blanks mid-switch.
    final previous =
        _lastOverviewByArg[cacheKey] ??
        _lastOverviewByAccount[_accountKey(userId)];
    if (previous != null) {
      state = AsyncData(previous);
    }
    final overview = await _fetch(arg);
    if (_isCurrent(requestBuild)) _remember(overview);
    return overview;
  }

  Future<NutritionOverview> _fetch(NutritionOverviewArg arg) async {
    final api = ref.read(apiClientProvider);
    final tz = nutritionTimezoneOffset();
    // retry:false in RN — surface failures immediately (no runWithRetry).
    final json = await api.get<Map<String, dynamic>>(
      '/api/v1/nutrition/overview?range=${arg.range.value}&tz=$tz'
      '&days=${arg.scope.value}&weekStart=${arg.weekStart}',
    );
    return NutritionOverview.fromJson(json);
  }

  void _remember(NutritionOverview overview) {
    _scopeOf[overview] = arg.scope;
    _lastOverviewByArg[_overviewCacheKey(arg)] = overview;
    _lastOverviewByAccount[_accountKey(arg.userId)] = overview;
  }

  /// Refetch the current range — mirrors `query.refetch()`. Keeps the existing
  /// data visible while loading, and — critically — on FAILURE retains the
  /// previous overview underneath the error (`copyWithPrevious`) so a flaky
  /// refetch doesn't blank out the editorial stack the user is reading. The
  /// screen reads `hasValue` to keep rendering content and surfaces the failure
  /// as a toast instead.
  ///
  /// Returns true on success, false on failure (so the caller can toast).
  Future<bool> refetch() async {
    final requestBuild = _activeBuild;
    if (!_isCurrent(requestBuild)) return false;
    final previous = state;
    // Show the in-flight (isLoading) state over the current value.
    state = const AsyncValue<NutritionOverview>.loading().copyWithPrevious(
      previous,
    );
    try {
      final overview = await _fetch(arg);
      if (!_isCurrent(requestBuild)) return false;
      _remember(overview);
      state = AsyncData(overview);
      return true;
    } catch (error, stack) {
      if (!_isCurrent(requestBuild)) return false;
      // Retain the previous data under the error.
      state = AsyncError<NutritionOverview>(
        error,
        stack,
      ).copyWithPrevious(previous);
      return false;
    }
  }
}
