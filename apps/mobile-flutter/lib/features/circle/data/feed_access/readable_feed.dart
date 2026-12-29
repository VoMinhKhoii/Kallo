import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../feed_providers.dart';

final readableFeedProvider = Provider.autoDispose
    .family<AsyncValue<SharedMealFeedState>, String?>((ref, scope) {
      final source = sharedMealFeedProvider(scope);
      final feed = ref.watch(source);
      final kept = feed.valueOrNull;
      if (feed is AsyncError &&
          kept != null &&
          kept.entries.isNotEmpty &&
          !ref.read(source.notifier).withheld) {
        return AsyncData(kept);
      }
      return feed.whenData((state) => state);
    });
