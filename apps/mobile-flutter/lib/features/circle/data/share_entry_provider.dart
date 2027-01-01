/// Reading ONE Circle post by id, when no loaded feed holds it.
library;

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../models/http/api_error.dart';
import '../../../models/social/circle.dart';
import '../../../services/auth/session_provider.dart';
import '../../../services/http/api_client.dart';
import '../../../services/http/query.dart';
import 'local_blocks.dart';

final shareStoppedProvider = Provider.autoDispose.family<Object, String>(
  (ref, shareId) => Object(),
);

const Duration _shareRequestTimeout = Duration(seconds: 15);

/// One shared meal, fetched by share id — the thread page's FALLBACK source
/// (`thread_providers.dart` explains when it is reached).
///
/// Not patched optimistically. A heart or reply on a post read through this
/// provider waits for its POST and this provider's refetch (two round trips)
/// because the optimistic writes in `feed_mutations.dart` only reach feed
/// caches. If that lag has to go, lift the per-entry transforms out of
/// `SharedMealFeedNotifier` into pure functions and apply them here too — do
/// not add a second patch site.
///
/// Backed by `GET /api/v1/groups/shares/<shareId>` → `{ entry }`, the same
/// entry shape the feeds return (`app/api/v1/groups/shares/[shareId]/route.ts`).
final sharedMealEntryProvider = FutureProvider.autoDispose
    .family<CircleFeedEntry?, String>((ref, shareId) async {
      requireSignedIn(ref);
      final api = ref.watch(apiClientProvider);
      final since = ref.read(localBlocksProvider.notifier).generation;
      try {
        final entry = await runWithRetry(() async {
          final json = await api
              .get<Map<String, dynamic>>(
                '/api/v1/groups/shares/${Uri.encodeComponent(shareId)}',
              )
              .timeout(_shareRequestTimeout);
          return CircleFeedEntry.fromJson(
            json['entry'] as Map<String, dynamic>,
          );
        });
        stampEntries([entry], since);
        return entry;
      } on ApiError catch (error) {
        if (error.status == 403 || error.status == 404) return null;
        rethrow;
      }
    });
