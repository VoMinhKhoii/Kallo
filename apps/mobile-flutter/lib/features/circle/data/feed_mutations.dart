/// Mutations that splice authoritative share state into every alive feed.
///
/// The feed caches are patched in place (optimistically, then with the
/// server's numbers). The thread page's SECOND source —
/// `sharedMealEntryProvider`, the post fetched by id when no loaded feed holds
/// it — is not patched but INVALIDATED on success: it is a plain read of one
/// endpoint, and refetching it is both simpler and honest about where its
/// numbers come from. Each invalidate is a no-op unless a thread page is
/// currently showing that post as a fetched entry.
library;

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uuid/uuid.dart';

import '../../../services/auth/session_provider.dart';
import '../../../services/http/api_client.dart';
import '../../../models/social/circle.dart';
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
import '../logic/find_share_entry.dart';
import 'chat_group_providers.dart';
import 'circle_providers.dart' show circleFeedProvider;
import 'feed_providers.dart';
import 'share_entry_provider.dart';

const Duration _mutationTimeout = Duration(seconds: 15);

class _ReactionSnapshot {
  const _ReactionSnapshot({required this.mine, required this.count});

  final bool mine;
  final int count;
}

/// Every feed that is currently mounted and therefore owes a splice.
///
/// [from] is the CALLER's own scope, required by the signature because the
/// candidate set is otherwise built from what the Circle tab has selected —
/// which says nothing about where the mutation was fired from. A reply or a
/// heart from the thread page of a group post, with the tab still on the
/// friends feed (a cold deep link, any entry point that is not the tab), would
/// splice into no feed at all and the reply the user just wrote would vanish.
List<String?> _aliveFeedScopes(ProviderContainer ref, {required String? from}) {
  final selected = ref.read(circleSelectedViewProvider);
  final groupIds =
      ref.read(chatGroupsProvider).valueOrNull?.map((group) => group.id) ??
      const <String>[];
  final candidates = <String?>{null, selected, from, ...groupIds};
  return candidates
      .where((scope) => ref.exists(sharedMealFeedProvider(scope)))
      .toList(growable: false);
}

Set<String?> _scopeUnion(
  ProviderContainer ref,
  Iterable<String?> originalScopes,
) => {...originalScopes, ..._aliveFeedScopes(ref, from: null)};

SharedMealFeedNotifier _notifier(ProviderContainer ref, String? scope) =>
    ref.read(sharedMealFeedProvider(scope).notifier);

_ReactionSnapshot? _reactionSnapshot(
  ProviderContainer ref,
  String? scope,
  String id,
) {
  final entries = ref.read(sharedMealFeedProvider(scope)).valueOrNull?.entries;
  final entry = findShareEntry(entries, id);
  if (entry == null) return null;
  return _ReactionSnapshot(
    mine: entry.reactions.mine,
    count: entry.reactions.count,
  );
}

Future<void> toggleShareReaction(
  ProviderContainer ref,
  String shareId, {
  String? scope,
}) async {
  final userId = ref.read(signedInUserIdProvider);
  final scopes = _aliveFeedScopes(ref, from: scope);
  final snapshots = <String?, _ReactionSnapshot?>{
    for (final scope in scopes) scope: _reactionSnapshot(ref, scope, shareId),
  };
  for (final scope in scopes) {
    _notifier(ref, scope).toggleReactionLocal(shareId);
  }

  try {
    final json = await ref
        .read(apiClientProvider)
        .post<Map<String, dynamic>>('/api/v1/groups/shares/reaction', {
          'shareId': shareId,
        })
        .timeout(_mutationTimeout);
    if (ref.read(signedInUserIdProvider) != userId) return;
    final mine = json['reacted'] as bool;
    final count = (json['count'] as num).toInt();
    for (final scope in _scopeUnion(ref, scopes)) {
      if (!ref.exists(sharedMealFeedProvider(scope))) continue;
      _notifier(ref, scope).applyReaction(shareId, mine: mine, count: count);
    }
    // Refetch, don't patch: a thread page reading this post out of the
    // single-share endpoint gets the new count the same way it got the old
    // one. ON SUCCESS ONLY — the rollback below has nothing to heal there,
    // because the optimistic toggle never touched that read in the first
    // place. Invalidating on failure would spend a request to re-fetch the
    // state the page is already showing.
    ref.invalidate(sharedMealEntryProvider(shareId));
  } catch (_) {
    if (ref.read(signedInUserIdProvider) != userId) return;
    for (final scope in _scopeUnion(ref, scopes)) {
      if (!ref.exists(sharedMealFeedProvider(scope))) continue;
      final snapshot = snapshots[scope];
      if (snapshot == null) continue;
      _notifier(
        ref,
        scope,
      ).applyReaction(shareId, mine: snapshot.mine, count: snapshot.count);
    }
    rethrow;
  }
}

Future<void> createShareReply(
  ProviderContainer ref, {
  required String shareId,
  required String body,
  String? replyId,
  String? scope,
}) async {
  final scopes = _aliveFeedScopes(ref, from: scope);
  final userId = ref.read(signedInUserIdProvider);
  final json = await ref
      .read(apiClientProvider)
      .post<Map<String, dynamic>>('/api/v1/groups/shares/reply', {
        'shareId': shareId,
        'replyId': replyId ?? const Uuid().v4(),
        'body': body,
      })
      .timeout(_mutationTimeout);
  if (ref.read(signedInUserIdProvider) != userId) return;
  final reply = ShareReply.fromJson(json);
  for (final scope in scopes) {
    if (!ref.exists(sharedMealFeedProvider(scope))) continue;
    _notifier(ref, scope).appendReply(shareId, reply);
  }
  // A post opened from a notification is in no feed to append to — without
  // this the reply posts and the thread the author is looking at never shows
  // it. The refetch also brings the server's own `repliesTotal`.
  ref.invalidate(sharedMealEntryProvider(shareId));
}

Future<void> stopSharingMeal(
  ProviderContainer ref,
  CircleFeedMeal meal, {
  required String? scope,
}) async {
  final userId = ref.read(signedInUserIdProvider);
  final scopes = _aliveFeedScopes(ref, from: scope);
  await ref
      .read(apiClientProvider)
      .post<Map<String, dynamic>>('/api/v1/groups/shares', {
        'mealId': meal.mealId,
        'visibility': 'private',
      })
      .timeout(_mutationTimeout);
  if (ref.read(signedInUserIdProvider) != userId) return;
  for (final current in _scopeUnion(ref, scopes)) {
    if (ref.exists(sharedMealFeedProvider(current))) {
      _notifier(ref, current).removeShare(meal.shareId);
    }
  }
  ref.invalidate(shareStoppedProvider(meal.shareId));
  ref.invalidate(sharedMealFeedProvider);
  ref.invalidate(sharedMealEntryProvider(meal.shareId));
  ref.invalidate(circleFeedProvider);
  ref.invalidate(loggingDayProvider);
  ref.invalidate(loggingDayListProvider);
}

Future<String?> logSharedMeal(ProviderContainer ref, String shareId) async {
  final json = await ref
      .read(apiClientProvider)
      .post<Map<String, dynamic>>('/api/v1/groups/shares/log', {
        'shareId': shareId,
        'factor': 1,
        'loggedDate': todayDateString(),
        'timezoneOffset': localTimezoneOffsetMinutes(),
      })
      .timeout(_mutationTimeout);
  // The whole FAMILY, because the copy carries the source meal's instant and
  // so may land on an earlier day than today (`loggedDate` is sent for wire
  // compatibility and ignored by the server).
  ref.invalidate(loggingDayProvider);
  // Same reason the day family goes wholesale: if that earlier day had no
  // entries before, the timeline has no dot for it and the date picker still
  // reads empty, so the toast says "logged" and the meal is nowhere the user
  // thinks to look.
  ref.invalidate(mealDatesProvider);
  // And the two-pane Log's month calendar, whose ring for that day grew.
  ref.invalidate(loggingDayListProvider);
  // The dashboard reads its ring off a separate bundle/day cache, so heal it
  // too or the Today + week-strip ring keep the pre-log total.
  DashboardCache.forgetAll();
  ref.invalidate(dashboardBundleProvider);
  ref.invalidate(olderDaysProvider);
  ref.invalidate(dashboardDayProvider);
  final meal = json['meal'];
  return meal is Map ? meal['loggedAt'] as String? : null;
}
