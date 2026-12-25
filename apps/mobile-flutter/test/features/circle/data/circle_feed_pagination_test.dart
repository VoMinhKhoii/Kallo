import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/features/circle/data/feed_providers.dart';
import 'package:kallo_mobile/models/http/api_error.dart';

import '../circle_feed_test_support.dart';

Map<String, dynamic> _page(List<String> ids, String? cursor) =>
    pageJson(ids.map(entryJson).toList(), cursor);

bool _older(Request request) => request.path.contains('before=older');

void main() {
  test(
    'a transient older-page failure keeps the posts and stops automatic loads',
    () async {
      final api = FakeApiClient((request) {
        if (_older(request)) throw ApiError('UNAVAILABLE', 503, true, '');
        return _page(['head'], 'older');
      });
      final container = makeContainer(api);
      await mountFeed(container, null);
      final feed = sharedMealFeedProvider(null);
      final notifier = container.read(feed.notifier);

      await notifier.loadMore();
      final failed = container.read(feed).requireValue;
      expect(failed.entries.single.meal.shareId, 'head');
      expect(failed.loadMoreFailed, isTrue);
      expect(failed.isLoadingMore, isFalse);
      final attempts = api.requests.where(_older).length;

      await notifier.loadMore();
      await notifier.loadMore();
      expect(api.requests.where(_older).length, attempts);

      notifier.toggleReactionLocal('head');
      expect(container.read(feed).requireValue.loadMoreFailed, isTrue);
      await notifier.loadMore();
      expect(api.requests.where(_older).length, attempts);
    },
  );

  test(
    'retry loads the same cursor once, shows loading, then appends',
    () async {
      final retried = Completer<Object?>();
      var failOlder = true;
      final api = FakeApiClient((request) {
        if (!_older(request)) return _page(['head'], 'older');
        if (failOlder) throw TimeoutException('slow');
        return retried.future;
      });
      final container = makeContainer(api);
      await mountFeed(container, null);
      final feed = sharedMealFeedProvider(null);
      final notifier = container.read(feed.notifier);
      await notifier.loadMore();
      expect(container.read(feed).requireValue.loadMoreFailed, isTrue);
      final before = api.requests.where(_older).length;

      failOlder = false;
      final first = notifier.retryLoadMore();
      final second = notifier.retryLoadMore();
      final loading = container.read(feed).requireValue;
      expect(loading.isLoadingMore, isTrue);
      expect(loading.loadMoreFailed, isFalse);
      retried.complete(_page(['tail'], null));
      await Future.wait([first, second]);

      expect(api.requests.where(_older).length, before + 1);
      final loaded = container.read(feed).requireValue;
      expect(loaded.entries.map((e) => e.meal.shareId), ['head', 'tail']);
      expect(loaded.loadMoreFailed, isFalse);
      expect(loaded.nextCursor, isNull);
    },
  );

  test('a retry that fails again returns to the inline failure', () async {
    final api = FakeApiClient((request) {
      if (_older(request)) throw ApiError('UNAVAILABLE', 503, true, '');
      return _page(['head'], 'older');
    });
    final container = makeContainer(api);
    await mountFeed(container, null);
    final feed = sharedMealFeedProvider(null);
    final notifier = container.read(feed.notifier);
    await notifier.loadMore();

    await notifier.retryLoadMore();

    final state = container.read(feed).requireValue;
    expect(state.entries.single.meal.shareId, 'head');
    expect(state.loadMoreFailed, isTrue);
    expect(state.isLoadingMore, isFalse);
  });

  test('a successful refresh clears the failure', () async {
    var failOlder = true;
    final api = FakeApiClient((request) {
      if (_older(request) && failOlder) {
        throw ApiError('UNAVAILABLE', 503, true, '');
      }
      if (_older(request)) return _page(['tail'], null);
      return _page(['head'], 'older');
    });
    final container = makeContainer(api);
    await mountFeed(container, null);
    final feed = sharedMealFeedProvider(null);
    final notifier = container.read(feed.notifier);
    await notifier.loadMore();
    expect(container.read(feed).requireValue.loadMoreFailed, isTrue);

    await notifier.refresh();
    expect(container.read(feed).requireValue.loadMoreFailed, isFalse);

    failOlder = false;
    await notifier.loadMore();
    expect(
      container.read(feed).requireValue.entries.map((e) => e.meal.shareId),
      ['head', 'tail'],
    );
  });

  for (final error in [
    ApiError('NO_ACCESS', 403, false, ''),
    ApiError('GONE', 404, false, ''),
    ApiError('NOT_AUTHENTICATED', 401, true, ''),
  ]) {
    test(
      'losing access (${error.status}) on an older page clears the posts',
      () async {
        final api = FakeApiClient((request) {
          if (request.path.contains('before=older')) throw error;
          return _page(['head'], 'older');
        });
        final container = makeContainer(api);
        await mountFeed(container, 'g');
        final feed = sharedMealFeedProvider('g');

        await container.read(feed.notifier).loadMore();

        final state = container.read(feed);
        expect(state.hasError, isTrue);
        expect(state.error, same(error));
        expect(state.valueOrNull?.entries, isEmpty);
      },
    );
  }

  test('a gateway page in place of older meals keeps the posts', () async {
    final api = FakeApiClient((request) {
      if (_older(request)) throw ApiError('UNKNOWN', 502, false, 'HTTP 502');
      return _page(['head'], 'older');
    });
    final container = makeContainer(api);
    await mountFeed(container, null);
    final feed = sharedMealFeedProvider(null);

    await container.read(feed.notifier).loadMore();

    final state = container.read(feed).requireValue;
    expect(state.entries.single.meal.shareId, 'head');
    expect(state.loadMoreFailed, isTrue);
  });

  test(
    'older-page loads wait for a background reload instead of racing it',
    () async {
      final reload = Completer<Object?>();
      var headCalls = 0;
      final api = FakeApiClient((request) {
        if (_older(request)) throw ApiError('UNAVAILABLE', 503, true, '');
        return ++headCalls == 1 ? _page(['head'], 'older') : reload.future;
      });
      final container = makeContainer(api);
      await mountFeed(container, null);
      final feed = sharedMealFeedProvider(null);
      await container.read(feed.notifier).loadMore();
      final attempts = api.requests.where(_older).length;

      container.invalidate(feed);
      container.read(feed);
      await Future<void>.delayed(Duration.zero);
      await container.read(feed.notifier).retryLoadMore();
      await container.read(feed.notifier).loadMore();
      expect(api.requests.where(_older).length, attempts);

      reload.complete(_page(['fresh'], 'older'));
      final state = await container.read(feed.future);
      expect(state.entries.single.meal.shareId, 'fresh');
      expect(state.loadMoreFailed, isFalse);
    },
  );
}
