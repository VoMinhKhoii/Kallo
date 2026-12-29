import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../chat_group_providers.dart';
import '../circle_providers.dart';
import '../feed_providers.dart';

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
