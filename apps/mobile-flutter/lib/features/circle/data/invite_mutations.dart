/// Responding to a meal-share offer: accept it, take it as a cheat re-dial, or
/// dismiss it.
///
/// Split out of `circle_providers.dart`, which owns the Circle's queries and
/// its other mutations and had reached the 400-line ceiling. These three belong
/// together anyway: they are the three ways one `meal_share_invites` row can be
/// resolved, and they share the invalidation set that resolution implies.
library;

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../services/health/health_writes.dart';
import '../../../services/http/api_client.dart';
import '../../dashboard/data/dashboard_cache.dart';
import '../../dashboard/data/dashboard_providers.dart'
    show
        dashboardBundleProvider,
        dashboardDayProvider,
        localTimezoneOffsetMinutes,
        olderDaysProvider;
import '../../logging/data/days/day_list_provider.dart';
import '../../logging/data/logging_keys.dart' show todayDateString;
import '../../logging/data/logging_providers.dart'
    show loggingDayProvider, mealDatesProvider;
import 'circle_providers.dart'
    show circleFeedProvider, mealShareInvitesProvider;

/// Accept an invite (`POST /api/v1/groups/invites/accept`) — the scaled meal
/// lands at the SOURCE meal's instant, the same eating event seen from my
/// diary, so it may sit on an earlier day than today. `loggedDate` is still
/// sent for wire compatibility and ignored by the server. Invalidating the
/// `loggingDayProvider` FAMILY (rather than one day's instance) is what makes
/// the meal appear wherever it actually landed.
/// Returns the instant the copy landed on, so the caller can show that day.
Future<String> acceptMealShareInvite(
  ProviderContainer container,
  String inviteId,
) async {
  final api = container.read(apiClientProvider);
  final json = await api
      .post<Map<String, dynamic>>('/api/v1/groups/invites/accept', {
        'inviteId': inviteId,
        'loggedDate': todayDateString(),
        'timezoneOffset': localTimezoneOffsetMinutes(),
      });
  container.invalidate(mealShareInvitesProvider);
  container.invalidate(loggingDayProvider);
  // The copy lands on the SOURCE meal's day, usually not today, so the
  // timeline needs a dot on a day it has already cached — without this the
  // caller navigates to a date the picker still shows as empty.
  container.invalidate(mealDatesProvider);
  // And the two-pane Log's month calendar, whose ring for that day grew.
  container.invalidate(loggingDayListProvider);
  // A newly-logged meal must also heal the dashboard's Today + week-strip ring,
  // which read off a separate bundle/day cache.
  DashboardCache.forgetAll();
  container.invalidate(dashboardBundleProvider);
  container.invalidate(olderDaysProvider);
  container.invalidate(dashboardDayProvider);
  container.invalidate(circleFeedProvider);
  final meal = json['meal'] as Map<String, dynamic>?;
  final loggedAt = meal?['loggedAt'] as String?;
  if (loggedAt != null) HealthWrites.mealAt(loggedAt);
  return loggedAt ?? '';
}

/// Take a CHEAT invite (`POST /api/v1/groups/invites/accept-cheat`).
///
/// Logs nothing. A cheat meal's numbers are slider positions, so copying them
/// would assert I ate exactly what my friend ate; instead this re-stages their
/// spec — seeded with their chosen amounts — as a pending analysis of mine,
/// and the caller routes to the logging feed where the slider card opens on
/// it. Returns the staged day (`loggedAt`) so the caller can land on it: the
/// card is stamped at the SOURCE meal's instant, which is usually not today.
///
/// Consumes the invite, hence the inbox invalidation.
Future<String> stageCheatMealShareInvite(
  ProviderContainer container,
  String inviteId,
) async {
  final api = container.read(apiClientProvider);
  final json = await api.post<Map<String, dynamic>>(
    '/api/v1/groups/invites/accept-cheat',
    {'inviteId': inviteId},
  );
  container.invalidate(mealShareInvitesProvider);
  // The staged card lives on the logging day, so that family must refetch. No
  // dashboard invalidation: nothing has been logged yet, and the ring must not
  // move until the recipient confirms their own amounts.
  container.invalidate(loggingDayProvider);
  // The timeline dot matters more here than on accept: taking a cheat offer
  // spends it, and the staged card on its own past day is the only way back.
  container.invalidate(mealDatesProvider);
  return json['loggedAt'] as String? ?? '';
}

/// Dismiss an invite (`POST /api/v1/groups/invites/dismiss`).
Future<void> dismissMealShareInvite(
  ProviderContainer container,
  String inviteId,
) async {
  final api = container.read(apiClientProvider);
  await api.post<dynamic>('/api/v1/groups/invites/dismiss', {
    'inviteId': inviteId,
  });
  container.invalidate(mealShareInvitesProvider);
}
