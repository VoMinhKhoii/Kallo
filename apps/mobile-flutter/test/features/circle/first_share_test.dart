import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:kallo_mobile/shared/widgets/panes/detail_pane_route.dart';
import 'package:kallo_mobile/features/circle/data/circle_providers.dart';
import 'package:kallo_mobile/features/circle/data/local_blocks.dart';
import 'package:kallo_mobile/features/circle/screens/circle_screen.dart';
import 'package:kallo_mobile/features/logging/widgets/persisted/persisted_meal_share_to_circle_button.dart';
import 'package:kallo_mobile/models/http/api_error.dart';
import 'package:kallo_mobile/models/social/circle.dart';

import '../../app_fonts.dart';
import '../../l10n_test_loader.dart';
import 'circle_feed_test_support.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpL10nBinding();
  setUpAll(loadAppFonts);

  Future<FakeApiClient> open(
    WidgetTester tester,
    String status, {
    Future<void>? write,
    Future<String>? nextStatus,
    Stream<List<CircleFeedEntry>>? wall,
    bool shared = false,
    bool withThread = false,
    Size size = const Size(390, 844),
  }) async {
    var reads = 0;
    final api = FakeApiClient((request) async {
      switch (Uri.parse(request.path).path) {
        case '/api/v1/groups/friends':
          return {
            'circle': [
              {
                'friendshipId': 'f',
                'status':
                    reads++ == 0 || nextStatus == null
                        ? status
                        : await nextStatus,
                'profile': {'userId': 'friend-first', 'handle': 'mai'},
              },
            ],
          };
        case '/api/v1/groups/friends/feed':
          return pageJson([if (shared) entryJson('first')], null);
        case '/api/v1/chat-groups':
          return {'groups': <dynamic>[]};
        case '/api/v1/groups/invites':
          return {'invites': <dynamic>[]};
        case '/api/v1/groups/shares':
          await write;
          shared = true;
          return {'visibility': 'circle', 'shareId': 'first'};
        default:
          return readMarker(request);
      }
    });
    final root = GlobalKey<NavigatorState>();
    final router = GoRouter(
      navigatorKey: root,
      initialLocation: withThread ? '/circle/post' : '/circle',
      routes: [
        GoRoute(path: '/dashboard', builder: (_, __) => const Text('Today')),
        StatefulShellRoute.indexedStack(
          builder: (_, __, shell) => shell,
          branches: [
            StatefulShellBranch(
              routes: [
                GoRoute(
                  path: '/circle',
                  builder: (_, __) => const Scaffold(body: CircleScreen()),
                  routes: [
                    GoRoute(
                      path: ':shareId',
                      parentNavigatorKey: root,
                      pageBuilder:
                          (_, state) => DetailPanePage<void>(
                            key: state.pageKey,
                            child: const IgnorePointer(
                              child: Align(
                                alignment: Alignment.centerRight,
                                child: Text('Open post'),
                              ),
                            ),
                          ),
                    ),
                  ],
                ),
              ],
            ),
          ],
        ),
        GoRoute(
          path: '/logging',
          builder:
              (_, __) => const Scaffold(
                body: PersistedMealShareToCircleButton(
                  mealId: 'm1',
                  share: null,
                ),
              ),
        ),
      ],
    );
    addTearDown(router.dispose);
    await pumpCircleRouter(
      tester,
      router,
      api: api,
      size: size,
      decodeAssets: true,
      overrides: [
        circleFeedProvider.overrideWith((_) => wall ?? Stream.value(const [])),
      ],
    );
    return api;
  }

  testWidgets(
    'opening Logging next to a thread returns to that thread and Circle',
    (tester) async {
      await open(
        tester,
        'accepted',
        size: const Size(1100, 800),
        withThread: true,
      );
      expect(find.text('Open post'), findsOneWidget);
      await tester.tap(find.text('Open Logging'));
      await tester.pumpAndSettle();
      final router = GoRouter.of(
        tester.element(find.byType(PersistedMealShareToCircleButton)),
      );
      router.pop();
      await tester.pumpAndSettle();
      expect(router.state.matchedLocation, '/circle/post');
      expect(find.text('Open post'), findsOneWidget);
      expect(find.text('Open Logging'), findsOneWidget);
    },
  );

  testWidgets('a short landscape feed can scroll to the full sharing guide', (
    tester,
  ) async {
    await open(tester, 'accepted', size: const Size(800, 300));
    final action = find.text('Open Logging');
    await tester.ensureVisible(action);
    await tester.pumpAndSettle();
    expect(action.hitTestable(), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('pending invitations still show Add friend', (tester) async {
    await open(tester, 'pending');
    expect(find.text('Open Logging'), findsNothing);
    expect(find.text('Add friend'), findsOneWidget);
  });

  testWidgets('the inviter sees a connection after returning to the app', (
    tester,
  ) async {
    await open(tester, 'pending', nextStatus: Future.value('accepted'));
    tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.inactive);
    tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.resumed);
    await tester.pumpAndSettle();
    expect(find.text('Open Logging'), findsOneWidget);
  });

  testWidgets('the next wall read catches acceptance with the app open', (
    tester,
  ) async {
    final wall = StreamController<List<CircleFeedEntry>>();
    addTearDown(wall.close);
    wall.add([]);
    await open(
      tester,
      'pending',
      wall: wall.stream,
      nextStatus: Future.value('accepted'),
    );
    expect(find.text('Add friend'), findsOneWidget);
    wall.add([]);
    await tester.pumpAndSettle();
    expect(find.text('Open Logging'), findsOneWidget);
  });

  testWidgets('a slow then failed refresh retains the first share action', (
    tester,
  ) async {
    final read = Completer<String>();
    final api = await open(tester, 'accepted', nextStatus: read.future);
    await tester.drag(
      find.textContaining('friends and groups.'),
      const Offset(0, 430),
    );
    await tester.pump(const Duration(milliseconds: 350));
    await tester.pump();
    expect(
      api.requests.where((r) => r.path == '/api/v1/groups/friends'),
      hasLength(2),
    );
    expect(find.text('Open Logging'), findsOneWidget);
    read.completeError(ApiError('OFFLINE', 503, false, 'offline'));
    await tester.pumpAndSettle();
    expect(find.text('Open Logging'), findsOneWidget);
  });

  testWidgets('blocking the only friend leaves the invite action', (
    tester,
  ) async {
    final api = await open(tester, 'accepted', shared: true);
    final handle = api.handler;
    api.handler =
        (request) =>
            request.path == '/api/v1/groups/friends'
                ? {'circle': <dynamic>[]}
                : handle(request);
    expect(find.text('Bún chả Hà Nội'), findsOneWidget);
    final context = tester.element(find.byType(CircleScreen));
    final container = ProviderScope.containerOf(context, listen: false);
    container.read(localBlocksProvider.notifier).add('friend-first');
    await tester.pumpAndSettle();
    expect(find.text('Bún chả Hà Nội'), findsNothing);
    expect(find.text('Add friend'), findsOneWidget);
    expect(find.text('Open Logging'), findsNothing);
  });

  testWidgets('choosing a meal makes no post and sharing refreshes Circle', (
    tester,
  ) async {
    final write = Completer<void>();
    final api = await open(tester, 'accepted', write: write.future);
    expect(find.text('Add friend'), findsNothing);
    expect(find.textContaining('friends and groups.'), findsOneWidget);
    await tester.tap(find.text('Open Logging'));
    await tester.pumpAndSettle();
    expect(api.requests.where((r) => r.method == 'POST'), isEmpty);
    final toggle = find.byType(PersistedMealShareToCircleButton);
    await tester.tap(toggle);
    GoRouter.of(tester.element(toggle)).pop();
    await tester.pumpAndSettle();
    expect(toggle, findsNothing);
    write.complete();
    await tester.pumpAndSettle();
    expect(api.requests.where((r) => r.method == 'POST').single.body, {
      'mealId': 'm1',
      'visibility': 'circle',
    });
    expect(find.text('Bún chả Hà Nội'), findsOneWidget);
    expect(find.text('Open Logging'), findsNothing);
  });
}
