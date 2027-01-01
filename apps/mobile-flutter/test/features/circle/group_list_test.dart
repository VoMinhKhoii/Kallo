import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:kallo_mobile/features/circle/data/circle_providers.dart';
import 'package:kallo_mobile/features/circle/screens/circle_manage_screen.dart';
import 'package:kallo_mobile/features/circle/screens/circle_screen.dart';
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
    bool empty = false,
    Locale locale = const Locale('en'),
  }) async {
    final api = FakeApiClient((request) {
      final path = Uri.parse(request.path).path;
      return switch (path) {
        '/api/v1/chat-groups' => {
          'groups': [
            for (final item in [
              if (!empty) ('lunch', 'group', 'Lunch club'),
              ('private', 'direct', 'Private chat'),
              if (!empty) ('walk', 'group', 'Walking together'),
            ])
              {
                'id': item.$1,
                'kind': item.$2,
                'title': item.$3,
                'updatedAt': '2026-07-18T00:00:00Z',
                'unread': false,
              },
          ],
        },
        '/api/v1/chat-groups/lunch' => {
          'group': {
            'id': 'lunch',
            'kind': 'group',
            'name': 'Lunch club',
            'myRole': 'member',
            'members': <dynamic>[],
          },
        },
        '/api/v1/groups/friends/feed' ||
        '/api/v1/chat-groups/lunch/feed' => pageJson([], null),
        '/api/v1/groups/friends' => {'circle': <dynamic>[]},
        '/api/v1/groups/invites' => {'invites': <dynamic>[]},
        _ => readMarker(request),
      };
    });
    final root = GlobalKey<NavigatorState>();
    final router = GoRouter(
      navigatorKey: root,
      initialLocation: '/circle',
      routes: [
        StatefulShellRoute.indexedStack(
          builder: (_, __, shell) => Scaffold(body: shell),
          branches: [
            StatefulShellBranch(
              routes: [
                GoRoute(
                  path: '/circle',
                  builder: (_, __) => const CircleScreen(),
                  routes: [circleManageRoute(root)],
                ),
              ],
            ),
            StatefulShellBranch(
              routes: [
                GoRoute(
                  path: '/dashboard',
                  builder: (_, __) => const Text('Today'),
                ),
              ],
            ),
          ],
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
        entitlementsUserIdProvider.overrideWithValue(null),
      ],
    );
    return api;
  }

  testWidgets(
    'the group count opens only named groups without loading details',
    (tester) async {
      final api = await open(tester);
      await tester.tap(find.text('Groups (2)'));
      await tester.pumpAndSettle();
      expect(find.byType(CircleManageScreen), findsOneWidget);
      expect(find.text('Open group'), findsNWidgets(2));
      final title = tester.renderObject<RenderParagraph>(
        find.text('Walking together'),
      );
      expect(title.didExceedMaxLines, isFalse);
      expect(find.text('Private chat'), findsNothing);
      expect(
        api.requests.where((r) => r.path.startsWith('/api/v1/chat-groups/')),
        isEmpty,
      );
      await tester.tap(find.text('Open group').first);
      await tester.pumpAndSettle();
      expect(find.byType(CircleManageScreen), findsNothing);
      expect(
        find.text('Nothing has been shared in Lunch club yet.'),
        findsOneWidget,
      );
    },
  );

  testWidgets('opening Today from a widget dismisses the group list', (
    tester,
  ) async {
    await open(tester);
    await tester.tap(find.text('Groups (2)'));
    await tester.pumpAndSettle();
    final manager = tester.element(find.byType(CircleManageScreen));
    GoRouter.of(manager).go('/dashboard');
    await tester.pumpAndSettle();
    expect(find.text('Today').hitTestable(), findsOneWidget);
    expect(find.byType(CircleManageScreen), findsNothing);
  });

  testWidgets('a direct chat still gives an empty group list', (tester) async {
    await open(tester, empty: true);
    await tester.tap(find.text('Groups (0)'));
    await tester.pumpAndSettle();
    expect(find.text('No groups yet'), findsOneWidget);
  });

  testWidgets('the short Vietnamese header fits on a small phone', (
    tester,
  ) async {
    await open(tester, locale: const Locale('vi'));
    await tester.tap(find.text('Nhóm (2)'));
    await tester.pumpAndSettle();
    expect(find.text('Xem nhóm'), findsNWidgets(2));
    expect(tester.takeException(), isNull);
  });
}
