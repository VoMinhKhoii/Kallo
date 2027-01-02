import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/features/circle/data/chat_group_providers.dart';
import 'package:kallo_mobile/features/circle/data/circle_providers.dart';
import 'package:kallo_mobile/features/circle/data/feed_mutations.dart';
import 'package:kallo_mobile/features/circle/data/feed_providers.dart';
import 'package:kallo_mobile/features/logging/data/logging_models.dart';
import 'package:kallo_mobile/features/logging/widgets/actions/meal_action_icon_button.dart';
import 'package:kallo_mobile/features/logging/widgets/persisted/persisted_meal_share_to_circle_button.dart';
import 'package:kallo_mobile/features/circle/data/share_entry_provider.dart';
import 'package:kallo_mobile/features/circle/screens/circle_thread_screen.dart';
import 'package:kallo_mobile/features/circle/widgets/feed/feed_entry.dart';
import 'package:kallo_mobile/models/http/api_error.dart';
import 'package:kallo_mobile/models/social/circle.dart';
import 'package:kallo_mobile/services/billing/entitlements_provider.dart';

import '../../app_fonts.dart';
import '../../l10n_test_loader.dart';
import '../logging/actions/hold_to_open_menu.dart';
import 'circle_feed_test_support.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpL10nBinding();
  setUpAll(loadAppFonts);

  final me = {...entryJson('mine'), 'isSelf': true};
  final friend = entryJson('other');
  const endpoint = '/api/v1/groups/shares';

  for (final initial in ['private', 'never']) {
    testWidgets(
      'retained Log toggle can share after each stop in Circle (initially $initial)',
      (tester) async {
        final writes = <String>[];
        final api = FakeApiClient((request) {
          if (request.path != endpoint) throw StateError('Unexpected path');
          final body = request.body as Map;
          expect(body['mealId'], 'meal-mine');
          writes.add(body['visibility'] as String);
          return {...body.cast<String, dynamic>(), 'shareId': 'mine'};
        });
        final log = PersistedMealShareToCircleButton(
          mealId: 'meal-mine',
          share:
              initial == 'never'
                  ? null
                  : const MealShare(shareId: 'mine', visibility: 'private'),
        );
        await pumpCircleScreen(
          tester,
          Scaffold(body: Row(children: [log])),
          api: api,
          overrides: [
            circleFeedProvider.overrideWith((_) => Stream.value(const [])),
            chatGroupsProvider.overrideWith((_) async => const []),
          ],
        );
        final icon = find.byType(MealActionIconButton);
        final container = ProviderScope.containerOf(
          tester.element(icon),
          listen: false,
        );
        bool active() => tester.widget<MealActionIconButton>(icon).active;
        final meal = CircleFeedEntry.fromJson(me).meal;
        for (var i = 0; i < 2; i++) {
          expect(active(), isFalse);
          await tester.tap(icon);
          await tester.pumpAndSettle();
          expect(active(), isTrue);
          await tester.pump(const Duration(seconds: 4));
          await tester.pumpAndSettle();
          await stopSharingMeal(container, meal, scope: 'lunch');
          await tester.pumpAndSettle();
          expect(active(), isFalse);
        }
        expect(writes, ['circle', 'private', 'circle', 'private']);
      },
    );
  }

  Future<ProviderContainer> open(
    WidgetTester tester,
    FakeApiClient api, {
    bool own = true,
  }) async {
    final entry = CircleFeedEntry.fromJson(own ? me : friend);
    await pumpCircleScreen(
      tester,
      Scaffold(
        body: SafeArea(
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: FeedEntry(entry: entry, scope: 'lunch', onReply: () {}),
          ),
        ),
      ),
      api: api,
      size: const Size(320, 680),
      overrides: [
        circleFeedProvider.overrideWith((_) => Stream.value(const [])),
        chatGroupsProvider.overrideWith((_) async => const []),
        entitlementsUserIdProvider.overrideWithValue(null),
      ],
    );
    return ProviderScope.containerOf(tester.element(find.byType(FeedEntry)));
  }

  Future<void> askToStop(WidgetTester tester) async {
    await holdToOpenMenu(tester, find.byType(FeedEntry));
    await tester.tap(find.text('Stop sharing'));
    await tester.pumpAndSettle();
  }

  testWidgets('a friend’s meal has no stop sharing action', (tester) async {
    final api = FakeApiClient(unexpectedRequest);
    await open(tester, api, own: false);
    await holdToOpenMenu(tester, find.byType(FeedEntry));
    expect(find.text('Stop sharing'), findsNothing);
    expect(api.requests.where((r) => r.method == 'POST'), isEmpty);
  });

  testWidgets(
    'cancel keeps my post, confirm removes it from All, a group and its thread',
    (tester) async {
      final commit = Completer<Map<String, dynamic>>();
      var shared = true;
      final api = FakeApiClient((r) {
        if (r.path == endpoint && r.method == 'POST') return commit.future;
        if (r.path == sharePath('mine')) {
          if (!shared) throw ApiError('NOT_FOUND', 404, false, 'private');
          return shareJson(me);
        }
        if (r.path.endsWith('/feed')) {
          return pageJson([if (shared) me, friend], null);
        }
        return readMarker(r);
      });
      final container = await open(tester, api);
      final post = sharedMealEntryProvider('mine');
      holdProvider(container, post);
      expect(await container.read(post.future), isNotNull);
      for (final scope in [null, 'lunch']) {
        expect((await mountFeed(container, scope)).entries, hasLength(2));
      }
      await askToStop(tester);
      await tester.tap(find.text('Cancel'));
      await tester.pumpAndSettle();
      expect(api.requests.where((r) => r.path == endpoint), isEmpty);
      await askToStop(tester);
      await tester.tap(find.text('Stop sharing'));
      await tester.pumpAndSettle();
      expect(api.requests.where((r) => r.path == endpoint).single.body, {
        'mealId': 'meal-mine',
        'visibility': 'private',
      });
      for (final scope in [null, 'lunch']) {
        expect(
          container.read(sharedMealFeedProvider(scope)).requireValue.entries,
          hasLength(2),
        );
      }
      shared = false;
      commit.complete({
        'mealId': 'meal-mine',
        'visibility': 'private',
        'shareId': 'mine',
      });
      await tester.pumpAndSettle();
      for (final scope in [null, 'lunch']) {
        final feed = await container.read(sharedMealFeedProvider(scope).future);
        expect(feed.entries.single.meal.shareId, 'other');
      }
      expect(await container.read(post.future), isNull);
    },
  );

  testWidgets(
    'an open thread drops the post and its composer even if both follow-up reads fail',
    (tester) async {
      var shared = true;
      final api = FakeApiClient((r) {
        if (r.path == endpoint) {
          shared = false;
          return {
            'mealId': 'meal-mine',
            'visibility': 'private',
            'shareId': 'mine',
          };
        }
        if (r.path.endsWith('/feed') || r.path == sharePath('mine')) {
          if (!shared) throw ApiError('OFFLINE', 503, false, 'offline');
          return r.path == sharePath('mine')
              ? shareJson(me)
              : pageJson([me], null);
        }
        return readMarker(r);
      });
      await pumpCircleScreen(
        tester,
        const CircleThreadScreen(shareId: 'mine'),
        api: api,
        expand: true,
        overrides: [
          circleFeedProvider.overrideWith((_) => Stream.value(const [])),
          chatGroupsProvider.overrideWith((_) async => const []),
          entitlementsUserIdProvider.overrideWithValue(null),
        ],
      );
      expect(find.byType(FeedEntry), findsOneWidget);
      expect(find.byType(EditableText), findsOneWidget);
      await askToStop(tester);
      await tester.tap(find.text('Stop sharing'));
      await tester.pumpAndSettle();
      expect(shared, isFalse);
      expect(find.byType(FeedEntry), findsNothing);
      expect(find.byType(EditableText), findsNothing);
    },
  );

  testWidgets(
    'a refresh outage cannot restore my post or hide another person’s meal',
    (tester) async {
      var shared = true;
      final api = FakeApiClient((r) {
        if (r.path == endpoint) {
          shared = false;
          return {
            'mealId': 'meal-mine',
            'visibility': 'private',
            'shareId': 'mine',
          };
        }
        if (r.path.endsWith('/feed')) {
          if (!shared) throw ApiError('OFFLINE', 503, false, 'offline');
          return pageJson([me, friend], null);
        }
        return readMarker(r);
      });
      final container = await open(tester, api);
      await mountFeed(container, 'lunch');
      await askToStop(tester);
      await tester.tap(find.text('Stop sharing'));
      await tester.pumpAndSettle();
      final feed = container.read(sharedMealFeedProvider('lunch'));
      expect(feed.hasError, isTrue);
      expect(feed.valueOrNull?.entries.single.meal.shareId, 'other');
    },
  );

  testWidgets(
    'stop sharing can be retried without losing the meal after a failed write',
    (tester) async {
      final api = FakeApiClient((r) {
        if (r.path == endpoint) {
          throw ApiError('OFFLINE', 503, false, 'offline');
        }
        if (r.path.endsWith('/feed')) return pageJson([me], null);
        return readMarker(r);
      });
      final container = await open(tester, api);
      await mountFeed(container, null);
      await askToStop(tester);
      await tester.tap(find.text('Stop sharing'));
      await tester.pumpAndSettle();
      expect(find.text("Couldn't update sharing"), findsOneWidget);
      expect(find.byType(FeedEntry), findsOneWidget);
      expect(
        container
            .read(sharedMealFeedProvider(null))
            .requireValue
            .entries
            .single
            .meal
            .shareId,
        'mine',
      );
    },
  );
}
