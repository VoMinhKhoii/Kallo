import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/features/circle/data/feed_access/readable_feed.dart';
import 'package:kallo_mobile/features/circle/data/feed_providers.dart';
import 'package:kallo_mobile/models/http/api_error.dart';
import 'package:kallo_mobile/services/auth/session_provider.dart';
import 'package:kallo_mobile/services/http/api_client.dart';

import '../circle_feed_test_support.dart';

final _down = ApiError('UNKNOWN', 503, false, 'HTTP 503');

void main() {
  final feed = sharedMealFeedProvider('g');
  final readable = readableFeedProvider('g');

  late FakeApiClient api;
  setUp(
    () =>
        api = FakeApiClient(
          (request) =>
              request.path.contains('/feed')
                  ? pageJson([entryJson('head')], 'older')
                  : {'groups': <dynamic>[]},
        ),
  );

  void failWith(ApiError error) => api.handler = (_) => throw error;

  Future<void> reload(ProviderContainer container) async {
    container.invalidate(feed);
    await expectLater(container.read(feed.future), throwsA(isA<ApiError>()));
  }

  test('a failed reload keeps the posts already loaded', () async {
    final container = makeContainer(api);
    holdProvider(container, readable);
    await container.read(feed.future);

    failWith(_down);
    await reload(container);

    final state = container.read(readable);
    expect(state.hasError, isFalse);
    expect(state.requireValue.entries.single.meal.shareId, 'head');
  });

  test('a first load that fails stays a failure', () async {
    failWith(_down);
    final container = makeContainer(api);
    holdProvider(container, readable);
    await expectLater(container.read(feed.future), throwsA(isA<ApiError>()));
    expect(container.read(readable).hasError, isTrue);
  });

  for (final status in [401, 403, 404]) {
    test('a $status withholds the posts through a later outage', () async {
      final container = makeContainer(api);
      holdProvider(container, readable);
      await container.read(feed.future);

      failWith(ApiError('DENIED', status, false, 'no'));
      await reload(container);
      expect(container.read(readable).hasError, isTrue);
      expect(container.read(readable).valueOrNull, isNull);

      failWith(_down);
      await reload(container);
      expect(container.read(readable).hasError, isTrue);
      expect(container.read(readable).valueOrNull, isNull);

      final requests = api.requests.length;
      await container.read(feed.notifier).loadMore();
      expect(api.requests.length, requests);
    });
  }

  test('another account never reads the posts behind its failure', () async {
    final account = StateProvider<String?>((ref) => 'a');
    final container = ProviderContainer(
      overrides: [
        apiClientProvider.overrideWithValue(api),
        signedInUserIdProvider.overrideWith((ref) => ref.watch(account)),
      ],
    );
    addTearDown(container.dispose);
    holdProvider(container, readable);
    await container.read(feed.future);

    failWith(_down);
    container.read(account.notifier).state = 'b';
    await expectLater(container.read(feed.future), throwsA(isA<ApiError>()));

    expect(container.read(readable).hasError, isTrue);
    expect(container.read(readable).valueOrNull, isNull);
  });
}
