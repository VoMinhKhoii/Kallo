import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:kallo_mobile/features/circle/data/feed_providers.dart';
import 'package:kallo_mobile/features/circle/widgets/feed/feed_day_group.dart';
import 'package:kallo_mobile/features/circle/widgets/feed/feed_entry.dart';
import 'package:kallo_mobile/features/circle/widgets/feed/thread_feed.dart';
import 'package:kallo_mobile/models/http/api_error.dart';
import 'package:kallo_mobile/theme/kallo_theme.dart';

import 'circle_feed_test_support.dart';
import '../../l10n_test_loader.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpL10nBinding();

  const failure = 'Couldn’t load older meals.';

  bool older(Request request) => request.path.contains('before=older');

  testWidgets(
    'a failed older page keeps the posts, announces itself and retries on tap',
    (tester) async {
      var failOlder = true;
      final api = FakeApiClient((request) {
        if (older(request)) {
          if (failOlder) throw ApiError('UNAVAILABLE', 503, true, '');
          return pageJson([entryJson('tail')], null);
        }
        if (request.path.contains('/feed')) {
          return pageJson([entryJson('head')], 'older');
        }
        return readMarker(request);
      });
      await pumpCircleScreen(
        tester,
        Consumer(
          builder:
              (context, ref, _) => ThreadFeed(
                feed: ref.watch(sharedMealFeedProvider(null)),
                header: const SizedBox(height: 40),
                onRefresh: () async {},
                onRetry: () {},
                onAddFriend: () {},
              ),
        ),
        api: api,
        size: const Size(390, 700),
        expand: true,
        decodeAssets: true,
      );
      final container = ProviderScope.containerOf(
        tester.element(find.byType(ThreadFeed)),
      );

      await container.read(sharedMealFeedProvider(null).notifier).loadMore();
      await tester.pumpAndSettle();

      expect(find.byType(FeedEntry), findsOneWidget);
      expect(find.text(failure), findsOneWidget);
      final announcer = tester.widget<Semantics>(
        find
            .ancestor(of: find.text(failure), matching: find.byType(Semantics))
            .first,
      );
      expect(announcer.properties.liveRegion, isTrue);
      expect(
        tester.getTopLeft(find.text(failure)).dy -
            tester.getBottomLeft(find.byType(FeedDayGroup)).dy,
        moreOrLessEquals(KalloSpacing.sp3),
      );
      expect(
        tester.getCenter(find.text('Try again')).dx,
        moreOrLessEquals(tester.getCenter(find.text(failure)).dx, epsilon: 1),
      );
      final attempts = api.requests.where(older).length;

      await tester.drag(find.byType(Scrollable).first, const Offset(0, -200));
      await tester.pumpAndSettle();
      expect(api.requests.where(older).length, attempts);

      failOlder = false;
      await tester.tap(find.text('Try again'));
      await tester.pumpAndSettle();

      expect(api.requests.where(older).length, attempts + 1);
      expect(find.text(failure), findsNothing);
      expect(find.byType(FeedEntry), findsNWidgets(2));
    },
  );
}
