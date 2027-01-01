import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../models/social/circle.dart';

import '../../../../services/http/api_client.dart';
import '../chat_group_providers.dart' show chatGroupsProvider;
import '../circle_providers.dart'
    show circleFeedProvider, circleFriendsProvider;
import '../feed_providers.dart'
    show friendsReadMarkerProvider, sharedMealFeedProvider;
import '../local_blocks.dart';

final _refreshRequests = Provider.autoDispose<void>((ref) {
  var active = true;
  void refresh() {
    if (active && !ref.read(circleFriendsProvider).isLoading) {
      ref.invalidate(circleFriendsProvider);
    }
  }

  final listener = AppLifecycleListener(onResume: refresh);
  ref.onDispose(() {
    active = false;
    listener.dispose();
  });
  if (ref.exists(circleFriendsProvider) &&
      !ref.read(circleFriendsProvider).isLoading) {
    scheduleMicrotask(refresh);
  }
});

final friendRequestRosterProvider =
    Provider.autoDispose<AsyncValue<List<CircleMember>>>((ref) {
      ref.watch(_refreshRequests);
      return ref.watch(readableCircleFriendsProvider);
    });

enum FriendRequestChange { send, accept, decline, cancel }

Future<String> changeFriendRequest(
  ProviderContainer container, {
  required FriendRequestChange action,
  required String targetUserId,
  String? groupId,
  String? friendshipId,
}) async {
  final api = container.read(apiClientProvider);
  try {
    final result = await api
        .post<Map<String, dynamic>>('/api/v1/groups/friends/requests', {
          'action': action.name,
          'targetUserId': targetUserId,
          if (action == FriendRequestChange.send)
            'groupId': groupId
          else
            'friendshipId': friendshipId,
        })
        .timeout(const Duration(seconds: 15));
    return result['status'] as String;
  } finally {
    container.invalidate(circleFriendsProvider);
    if (action == FriendRequestChange.accept ||
        action == FriendRequestChange.send) {
      container.invalidate(circleFeedProvider);
      container.invalidate(sharedMealFeedProvider);
      container.invalidate(friendsReadMarkerProvider);
      container.invalidate(chatGroupsProvider);
    }
  }
}
