import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../chat_group_providers.dart';
import '../circle_providers.dart';
import '../feed_providers.dart';
import '../local_blocks.dart';

enum FriendFeedAction { addFriend, openLogging }

final emptyFriendsActionProvider = Provider.autoDispose<FriendFeedAction?>((
  ref,
) {
  final friends = ref.watch(circleFriendsProvider);
  final blocks = ref.watch(localBlocksProvider);
  final accepted = friends.valueOrNull?.any(
    (friend) =>
        friend.isAccepted && !blocks.hides(friend.profile.userId, friend),
  );
  if (accepted == true) {
    return FriendFeedAction.openLogging;
  }
  if (!friends.isLoading) {
    void refresh() => ref.invalidate(circleFriendsProvider);
    final lifecycle = AppLifecycleListener(onResume: refresh);
    ref.onDispose(lifecycle.dispose);
    ref.listen(circleFeedProvider, (previous, next) {
      if (previous?.hasValue == true &&
          next.asData != null &&
          !next.isLoading) {
        refresh();
      }
    });
  }
  return friends.isLoading && !friends.hasValue
      ? null
      : FriendFeedAction.addFriend;
});

List<ProviderBase<AsyncValue<Object?>>> _visibleReads(String? scope) => [
  sharedMealFeedProvider(scope),
  chatGroupsProvider,
  mealShareInvitesProvider,
  if (scope != null) chatGroupDetailProvider(scope),
];

final circlePageRetryingProvider = Provider.autoDispose.family<bool, String?>((
  ref,
  scope,
) {
  final reads = [for (final read in _visibleReads(scope)) ref.watch(read)];
  return reads.any((read) => read.hasError && read.isLoading);
});

void retryFailedCircleReads(WidgetRef ref, String? scope) {
  final reads = [
    ..._visibleReads(scope),
    circleFeedProvider,
    circleFriendsProvider,
    friendsReadMarkerProvider,
  ];
  for (final read in reads) {
    if (!ref.exists(read)) continue;
    final state = ref.read(read);
    if (state.hasError && !state.isLoading) ref.invalidate(read);
  }
}
