import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../models/http/api_error.dart';
import '../../data/chat_group_providers.dart';
import '../../data/feed_providers.dart';

bool isGroupAccessLost(AsyncValue<Object?> read) {
  final error = read.error;
  return error is ApiError && const {403, 404}.contains(error.status);
}

void recheckGroup(ProviderContainer container, String groupId) {
  container.invalidate(chatGroupsProvider);
  container.invalidate(chatGroupDetailProvider(groupId));
  final feed = sharedMealFeedProvider(groupId);
  if (!container.exists(feed)) return;
  final current = container.read(feed);
  if (current.hasValue && !current.hasError) {
    unawaited(
      container.read(feed.notifier).refresh().catchError((Object _) {}),
    );
  } else {
    container.invalidate(feed);
  }
}
