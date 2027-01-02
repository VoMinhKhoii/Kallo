/// Chat-group list/detail providers and membership mutations.
library;

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../services/auth/session_provider.dart';
import '../../../services/http/api_client.dart';
import '../../../services/http/query.dart';
import '../../../services/http/query_cache.dart';
import '../../../models/http/api_error.dart';
import '../../../models/social/chat_group.dart';
import '../../dashboard/data/dashboard_providers.dart'
    show localTimezoneOffsetMinutes;
import 'feed_access/feed_access_loss.dart';
import 'local_blocks.dart';
import 'feed_providers.dart' show sharedMealFeedProvider;
import 'read_state/group_read_state.dart';
import 'share_entry_provider.dart';

const Duration _groupRequestTimeout = Duration(seconds: 15);

final chatGroupsProvider = FutureProvider.autoDispose<List<ChatGroupIdentity>>((
  ref,
) async {
  var disposed = false;
  ref.onDispose(() => disposed = true);
  final api = ref.watch(apiClientProvider);
  final timezoneOffset = localTimezoneOffsetMinutes();
  final since = ref.read(localBlocksProvider.notifier).generation;
  final groups = await runWithRetry(() async {
    final json = await api
        .get<Map<String, dynamic>>(
          '/api/v1/chat-groups?timezoneOffset=$timezoneOffset',
        )
        .timeout(_groupRequestTimeout);
    return ((json['groups'] as List<dynamic>?) ?? const [])
        .map(
          (group) => ChatGroupIdentity.fromJson(group as Map<String, dynamic>),
        )
        .toList(growable: false);
  });
  // Its unread flags cannot say whose message they count, so a list fetched
  // before a block is not trusted for them (`local_blocks.dart`).
  stampFetched(groups, since);
  if (!disposed) recordGroupListFetch(ref);
  return groups;
});

final groupAccessConfirmedProvider = StateProvider.autoDispose
    .family<bool, String>((ref, _) {
      ref.watch(signedInUserIdProvider);
      return false;
    });

final chatGroupDetailProvider = FutureProvider.autoDispose
    .family<ChatGroupDetail, String>((ref, groupId) async {
      requireSignedIn(ref);
      final access = ref.watch(groupAccessConfirmedProvider(groupId).notifier);
      var disposed = false;
      ref.onDispose(() => disposed = true);
      final api = ref.watch(apiClientProvider);
      final id = Uri.encodeComponent(groupId);
      final since = ref.read(localBlocksProvider.notifier).generation;
      final pending = ref.keepAlive();
      final group = await runWithRetry(() async {
        final json = await api
            .get<Map<String, dynamic>>('/api/v1/chat-groups/$id')
            .timeout(_groupRequestTimeout);
        return ChatGroupDetail.fromJson(json['group'] as Map<String, dynamic>);
      }).whenComplete(pending.close).onError((Object error, StackTrace stack) {
        if (!disposed && isFeedAccessLost(error)) access.state = false;
        Error.throwWithStackTrace(error, stack);
      });
      stampFetched(group.members, since);
      if (disposed) return group;
      access.state = true;
      retainQuery(ref, const Duration(minutes: 5));
      final loadedAt = ref.read(queryNowProvider)();
      ref.onResume(() {
        // Invalidation is deferred by Riverpod; the previous value remains
        // available while fresh member details are requested.
        if (ref.read(queryNowProvider)().difference(loadedAt) >=
            kQueryStaleTime) {
          ref.invalidateSelf();
        }
      });
      return group;
    });

void _rereadGroup(ProviderContainer container, String groupId) {
  container.invalidate(chatGroupsProvider);
  container.invalidate(chatGroupDetailProvider(groupId));
  container.invalidate(sharedMealFeedProvider(groupId));
  container.invalidate(sharedMealEntryProvider);
}

Future<void> _endMembership(
  ProviderContainer container,
  String groupId,
  Future<void> Function() write,
) async {
  try {
    await write();
  } on ApiError catch (error) {
    if (!error.writeOutcomeUnknown) _rereadGroup(container, groupId);
    rethrow;
  }
  _rereadGroup(container, groupId);
}

Future<void> disbandGroup(
  ProviderContainer container,
  String groupId, {
  Future<void> Function()? onDeleted,
}) async {
  final api = container.read(apiClientProvider);
  await _endMembership(container, groupId, () async {
    await api
        .delete<Map<String, dynamic>>(
          '/api/v1/chat-groups/${Uri.encodeComponent(groupId)}',
        )
        .timeout(_groupRequestTimeout);
    await onDeleted?.call();
  });
}

Future<String> createChatGroup(
  ProviderContainer container, {
  required String name,
  required List<String> memberUserIds,
}) async {
  final api = container.read(apiClientProvider);
  final json = await api
      .post<Map<String, dynamic>>('/api/v1/chat-groups', {
        'name': name,
        'memberUserIds': memberUserIds,
      })
      .timeout(_groupRequestTimeout);
  container.invalidate(chatGroupsProvider);
  final group = json['group'] as Map<String, dynamic>;
  return group['id'] as String;
}

Future<void> renameChatGroup(
  ProviderContainer container, {
  required String groupId,
  required String name,
}) async {
  final api = container.read(apiClientProvider);
  final id = Uri.encodeComponent(groupId);
  await api
      .patch<Map<String, dynamic>>('/api/v1/chat-groups/$id', {'name': name})
      .timeout(_groupRequestTimeout);
  container.invalidate(chatGroupDetailProvider(groupId));
  container.invalidate(chatGroupsProvider);
}

Future<void> addGroupMembers(
  ProviderContainer container, {
  required String groupId,
  required List<String> memberUserIds,
}) async {
  final api = container.read(apiClientProvider);
  final id = Uri.encodeComponent(groupId);
  await api
      .post<Map<String, dynamic>>('/api/v1/chat-groups/$id/members', {
        'memberUserIds': memberUserIds,
      })
      .timeout(_groupRequestTimeout);
  container.invalidate(chatGroupDetailProvider(groupId));
  container.invalidate(sharedMealFeedProvider(groupId));
  container.invalidate(chatGroupsProvider);
}

Future<void> removeGroupMember(
  ProviderContainer container, {
  required String groupId,
  required String userId,
}) async {
  final api = container.read(apiClientProvider);
  final id = Uri.encodeComponent(groupId);
  final memberId = Uri.encodeComponent(userId);
  await api
      .delete<Map<String, dynamic>>('/api/v1/chat-groups/$id/members/$memberId')
      .timeout(_groupRequestTimeout);
  container.invalidate(chatGroupDetailProvider(groupId));
  container.invalidate(sharedMealFeedProvider(groupId));
  container.invalidate(sharedMealEntryProvider);
  container.invalidate(chatGroupsProvider);
}

Future<void> leaveChatGroup(
  ProviderContainer container,
  String groupId, {
  String? newOwnerUserId,
  Future<void> Function()? onLeft,
}) async {
  final api = container.read(apiClientProvider);
  final path = '/api/v1/chat-groups/${Uri.encodeComponent(groupId)}/leave';
  await _endMembership(container, groupId, () async {
    if (newOwnerUserId == null) {
      await api
          .delete<Map<String, dynamic>>(path)
          .timeout(_groupRequestTimeout);
    } else {
      await api
          .post<Map<String, dynamic>>(path, {'newOwnerUserId': newOwnerUserId})
          .timeout(_groupRequestTimeout);
    }
    await onLeft?.call();
  });
}
