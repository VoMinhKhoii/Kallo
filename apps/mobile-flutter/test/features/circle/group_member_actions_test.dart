import 'dart:async';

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
import 'package:kallo_mobile/features/circle/widgets/switcher/tab_faces.dart';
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
    Locale locale = const Locale('en'),
  }) async {
    final api = FakeApiClient((request) {
      final path = Uri.parse(request.path).path;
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
    expect(find.text('Members (2)'), findsNothing);
    expect(find.text('Add people'), findsNothing);
    await tester.tap(find.text('Lunch club'));
    await tester.pumpAndSettle();
    expect(find.byType(GroupInfoPage), findsOneWidget);
    expect(find.text('Pine'), findsOneWidget);
  });

  testWidgets(
    'only the group sheet offers eligible friends and waits for confirmation',
    (tester) async {
      final api = await open(tester);
      await tester.longPress(find.text('Lunch club'));
      await tester.pumpAndSettle();
      expect(find.byType(GroupInfoPage), findsOneWidget);
      await tester.tap(find.text('Add members'));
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
    await tester.tap(find.text('Lunch club'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Thêm thành viên'));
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

  testWidgets('a direct conversation has no named group control', (
    tester,
  ) async {
    await open(tester, kind: 'direct');
    expect(find.bySemanticsLabel('Lunch club'), findsNothing);
    expect(find.text('Add people'), findsNothing);
  });

  int groupFaces(WidgetTester tester) => tester
      .widgetList<TabFaces>(find.byType(TabFaces, skipOffstage: false))
      .fold<int>(0, (sum, tab) => sum + (tab.people?.faces.length ?? 0));

  testWidgets('group faces survive an outage but stay hidden after denial', (
    tester,
  ) async {
    final api = await open(tester);
    final container = ProviderScope.containerOf(
      tester.element(find.byType(CircleScreen)),
    );
    final respond = api.handler;
    final detail = chatGroupDetailProvider('lunch');
    var status = 503;
    api.handler = (request) {
      if (Uri.parse(request.path).path == '/api/v1/chat-groups/lunch') {
        throw ApiError('FAILURE', status, false, 'failed');
      }
      return respond(request);
    };
    expect(groupFaces(tester), 2);
    for (final (code, expected) in [(503, 2), (403, 0), (503, 0)]) {
      status = code;
      container.invalidate(detail);
      await tester.pumpAndSettle();
      expect(groupFaces(tester), expected);
    }
    api.handler = respond;
    container.invalidate(detail);
    await tester.pumpAndSettle();
    expect(groupFaces(tester), 2);
  });

  for (final denied in ['details', 'feed']) {
    testWidgets(
      'a refused $denied read takes the old roster out of the sheet',
      (tester) async {
        final api = await open(tester);
        final respond = api.handler;
        final container = ProviderScope.containerOf(
          tester.element(find.byType(CircleScreen)),
        );
        await tester.tap(find.text('Lunch club'));
        await tester.pumpAndSettle();
        expect(find.text('Pine'), findsOneWidget);
        final pending = Completer<void>();
        api.handler = (request) async {
          final path = Uri.parse(request.path).path;
          if (path == '/api/v1/chat-groups/lunch') {
            if (denied == 'feed') await pending.future;
            throw ApiError(
              'FAILURE',
              denied == 'feed' ? 503 : 403,
              false,
              'failed',
            );
          }
          if (path == '/api/v1/chat-groups/lunch/feed') {
            throw ApiError('FORBIDDEN', 403, false, 'failed');
          }
          return respond(request);
        };
        if (denied == 'feed') {
          await expectLater(
            container.read(sharedMealFeedProvider('lunch').notifier).refresh(),
            throwsA(isA<ApiError>()),
          );
          await tester.pump();
          await tester.pump(const Duration(milliseconds: 100));
          expect(groupFaces(tester), 0);
          expect(find.text('Pine'), findsNothing);
          expect(find.text('Add members'), findsNothing);
          pending.complete();
        } else {
          container.invalidate(chatGroupDetailProvider('lunch'));
        }
        await tester.pumpAndSettle();
        expect(find.text('Pine'), findsNothing);
        expect(find.text('Add members'), findsNothing);
        expect(find.text('Retry'), findsOneWidget);
        expect(groupFaces(tester), 0);
        await tester.tap(find.bySemanticsLabel('Close').first);
        await tester.pumpAndSettle();
        await tester.tap(find.text('All'));
        await tester.pumpAndSettle();
        final before =
            api.requests.where((r) => r.path.contains('lunch/feed')).length;
        await tester.longPress(find.text('Lunch club'));
        await tester.pumpAndSettle();
        expect(find.text('Pine'), findsNothing);
        expect(find.text('Add members'), findsNothing);
        api.handler = respond;
        await tester.tap(find.text('Retry').first);
        await tester.pumpAndSettle();
        expect(find.text('Pine'), findsOneWidget);
        expect(find.text('Add members'), findsOneWidget);
        expect(
          api.requests.where((r) => r.path.contains('lunch/feed')),
          hasLength(before),
        );
      },
    );
  }
}
