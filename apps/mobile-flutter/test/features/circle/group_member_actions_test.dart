import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:kallo_mobile/features/circle/data/chat_group_providers.dart';
import 'package:kallo_mobile/features/circle/data/circle_providers.dart';
import 'package:kallo_mobile/features/circle/data/feed_providers.dart';
import 'package:kallo_mobile/features/circle/screens/circle_screen.dart';
import 'package:kallo_mobile/features/circle/widgets/groups/info/group_add_page.dart';
import 'package:kallo_mobile/features/circle/widgets/groups/info/group_info_page.dart';
import 'package:kallo_mobile/models/http/api_error.dart';
import 'package:kallo_mobile/services/billing/entitlements_provider.dart';

import '../../app_fonts.dart';
import '../../l10n_test_loader.dart';
import 'circle_feed_test_support.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpL10nBinding();
  setUpAll(loadAppFonts);

  Future<FakeApiClient> open(
    WidgetTester tester, {
    String kind = 'group',
    bool gone = false,
    Locale locale = const Locale('en'),
  }) async {
    final api = FakeApiClient((request) {
      final path = Uri.parse(request.path).path;
      if (gone && path == '/api/v1/chat-groups/lunch/feed') {
        throw ApiError('FORBIDDEN', 403, false, 'refused');
      }
      return switch (path) {
        '/api/v1/chat-groups' => {
          'groups': [
            {
              'id': 'lunch',
              'kind': kind,
              'title': 'Lunch club',
              'updatedAt': '2026-07-18T00:00:00Z',
              'unread': false,
            },
          ],
        },
        '/api/v1/chat-groups/lunch' => {
          'group': {
            'id': 'lunch',
            'kind': kind,
            'name': 'Lunch club',
            'myRole': 'member',
            'members': [
              {'userId': 'host', 'displayName': 'Pine', 'role': 'owner'},
              {'userId': 'me', 'displayName': 'Maple', 'role': 'member'},
            ],
          },
        },
        '/api/v1/groups/friends/feed' ||
        '/api/v1/chat-groups/lunch/feed' => pageJson([], null),
        '/api/v1/groups/friends' => {
          'circle': [
            for (final (id, name, status) in [
              ('host', 'Pine', 'accepted'),
              ('next', 'Cedar', 'accepted'),
              ('pending', 'Elm', 'pending'),
            ])
              {
                'friendshipId': id,
                'status': status,
                'profile': {'userId': id, 'handle': id, 'displayName': name},
              },
          ],
        },
        '/api/v1/groups/invites' => {'invites': <dynamic>[]},
        _ => readMarker(request),
      };
    });
    final router = GoRouter(
      initialLocation: '/circle',
      routes: [
        GoRoute(
          path: '/circle',
          builder: (_, __) => const Scaffold(body: CircleScreen()),
        ),
      ],
    );
    addTearDown(router.dispose);
    await pumpCircleRouter(
      tester,
      router,
      api: api,
      size: const Size(320, 700),
      locale: locale,
      decodeAssets: true,
      overrides: [
        circleFeedProvider.overrideWith((_) => Stream.value(const [])),
        circleSelectedViewProvider.overrideWith((_) => 'lunch'),
        entitlementsUserIdProvider.overrideWithValue(null),
      ],
    );
    return api;
  }

  testWidgets('a member can see the roster from a named group feed', (
    tester,
  ) async {
    await open(tester);
    await tester.tap(find.text('Members (2)'));
    await tester.pumpAndSettle();
    expect(find.byType(GroupInfoPage), findsOneWidget);
    expect(find.text('Pine'), findsOneWidget);
  });

  testWidgets(
    'Add people goes straight to eligible friends without adding anyone',
    (tester) async {
      final api = await open(tester);
      await tester.tap(find.text('Add people'));
      await tester.pumpAndSettle();
      expect(find.byType(GroupAddPage), findsOneWidget);
      expect(find.text('Cedar'), findsOneWidget);
      expect(find.text('Elm'), findsNothing);
      expect(
        find.descendant(
          of: find.byType(GroupAddPage),
          matching: find.text('Pine'),
        ),
        findsNothing,
      );
      expect(api.requests.where((r) => r.path.endsWith('/members')), isEmpty);
      expect(
        api.requests.where((r) => r.path == '/api/v1/chat-groups/lunch'),
        hasLength(1),
      );
    },
  );

  testWidgets('Vietnamese actions fit a narrow phone with large type', (
    tester,
  ) async {
    tester.platformDispatcher.textScaleFactorTestValue = 1.3;
    addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
    await open(tester, locale: const Locale('vi'));
    expect(find.text('Thành viên (2)').hitTestable(), findsOneWidget);
    await tester.tap(find.text('Thêm người'));
    await tester.pumpAndSettle();
    expect(find.text('Cedar').hitTestable(), findsOneWidget);
    final title = tester.renderObject<RenderParagraph>(
      find.descendant(
        of: find.byType(GroupAddPage),
        matching: find.text('Thêm người'),
      ),
    );
    expect(title.didExceedMaxLines, isFalse);
    expect(tester.takeException(), isNull);
  });

  for (final status in [503, 403, 404]) {
    testWidgets(
      'reloading known members with $status keeps actions only while access is intact',
      (tester) async {
        final api = await open(tester);
        final respond = api.handler;
        final container = ProviderScope.containerOf(
          tester.element(find.byType(CircleScreen)),
        );
        final detail = chatGroupDetailProvider('lunch');
        api.handler = (request) {
          if (request.path == '/api/v1/chat-groups/lunch') {
            throw ApiError('FAILURE', status, false, 'failed');
          }
          return respond(request);
        };
        container.invalidate(detail);
        await tester.pumpAndSettle();
        expect(container.read(detail).hasError, isTrue);
        if (status != 503) {
          expect(find.text('Members (2)'), findsNothing);
          expect(find.text('Add people'), findsNothing);
          return;
        }
        expect(find.text('Members (2)').hitTestable(), findsOneWidget);
        await tester.tap(find.text('Add people'));
        await tester.pumpAndSettle();
        api.handler = respond;
        await tester.tap(find.text('Retry'));
        await tester.pumpAndSettle();
        expect(find.text('Cedar').hitTestable(), findsOneWidget);
      },
    );
  }

  for (final failFeed in [false, true]) {
    testWidgets(
      'revoked access survives a later outage with feed failure $failFeed',
      (tester) async {
        final api = await open(tester);
        final respond = api.handler;
        final container = ProviderScope.containerOf(
          tester.element(find.byType(CircleScreen)),
        );
        final detail = chatGroupDetailProvider('lunch');
        final feed = sharedMealFeedProvider('lunch');
        Future<void> reload(int status) async {
          api.handler = (request) {
            if (request.path == '/api/v1/chat-groups/lunch' ||
                (failFeed &&
                    request.path == '/api/v1/chat-groups/lunch/feed')) {
              throw ApiError('FAILURE', status, false, 'failed');
            }
            return respond(request);
          };
          container.invalidate(detail);
          if (failFeed) container.invalidate(feed);
          await tester.pumpAndSettle();
          expect(container.read(detail).hasError, isTrue);
          expect(find.text('Members (2)'), findsNothing);
          expect(find.text('Add people'), findsNothing);
        }

        await reload(403);
        await reload(503);
        api.handler = respond;
        container.invalidate(detail);
        container.invalidate(feed);
        await tester.pumpAndSettle();
        expect(find.text('Members (2)').hitTestable(), findsOneWidget);
      },
    );
  }

  testWidgets(
    'returning to a refused feed does not revive actions from a cached roster',
    (tester) async {
      final api = await open(tester);
      final respond = api.handler;
      final container = ProviderScope.containerOf(
        tester.element(find.byType(CircleScreen)),
      );
      final detail = chatGroupDetailProvider('lunch');
      final feed = sharedMealFeedProvider('lunch');
      final original = container.read(detail).requireValue;
      int status = 403;
      api.handler = (request) {
        if (request.path == '/api/v1/chat-groups/lunch/feed') {
          throw ApiError('FAILURE', status, false, 'failed');
        }
        return respond(request);
      };
      await expectLater(
        container.read(feed.notifier).refresh(),
        throwsA(isA<ApiError>()),
      );
      await tester.pumpAndSettle();
      expect(find.text('Add people'), findsNothing);
      await tester.tap(find.text('All'));
      await tester.pumpAndSettle();
      status = 503;
      await tester.tap(find.text('Lunch club').first);
      await tester.pumpAndSettle();
      expect(container.read(detail).requireValue, same(original));
      expect(container.read(feed).hasError, isTrue);
      expect(find.text('Members (2)'), findsNothing);
      expect(find.text('Add people'), findsNothing);
      api.handler = respond;
      container.invalidate(feed);
      await tester.pumpAndSettle();
      expect(find.text('Add people').hitTestable(), findsOneWidget);
    },
  );

  testWidgets(
    'a recovered feed keeps the count through a second detail outage',
    (tester) async {
      final api = await open(tester);
      final respond = api.handler;
      final container = ProviderScope.containerOf(
        tester.element(find.byType(CircleScreen)),
      );
      final detail = chatGroupDetailProvider('lunch');
      final feed = sharedMealFeedProvider('lunch');
      var offline = true;
      api.handler = (request) {
        if (request.path == '/api/v1/chat-groups/lunch' ||
            (offline && request.path == '/api/v1/chat-groups/lunch/feed')) {
          throw ApiError('FAILURE', 503, false, 'failed');
        }
        return respond(request);
      };
      container.invalidate(detail);
      container.invalidate(feed);
      await tester.pumpAndSettle();
      expect(container.read(feed).hasError, isTrue);
      expect(find.text('Members (2)'), findsNothing);
      offline = false;
      await tester.tap(find.text('Try again'));
      await tester.pumpAndSettle();
      expect(container.read(feed).hasError, isFalse);
      expect(container.read(detail).hasError, isTrue);
      expect(find.text('Members (2)').hitTestable(), findsOneWidget);
      expect(find.text('Add people').hitTestable(), findsOneWidget);
    },
  );

  for (final (kind, gone) in [('group', true), ('direct', false)]) {
    testWidgets('no member controls on $kind with lost access $gone', (
      tester,
    ) async {
      await open(tester, kind: kind, gone: gone);
      expect(find.text('Members (2)'), findsNothing);
      expect(find.text('Add people'), findsNothing);
    });
  }
}
