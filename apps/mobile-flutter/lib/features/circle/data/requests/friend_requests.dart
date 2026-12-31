import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../services/http/api_client.dart';
import '../chat_group_providers.dart' show chatGroupsProvider;
import '../circle_providers.dart'
    show circleFeedProvider, circleFriendsProvider;
import '../feed_providers.dart'
    show friendsReadMarkerProvider, sharedMealFeedProvider;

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
