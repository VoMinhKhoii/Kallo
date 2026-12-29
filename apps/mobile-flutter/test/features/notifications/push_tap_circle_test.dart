import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:kallo_mobile/features/circle/data/circle_providers.dart';
import 'package:kallo_mobile/features/circle/data/feed_providers.dart';
import 'package:kallo_mobile/features/circle/screens/circle_screen.dart';
import 'package:kallo_mobile/features/circle/widgets/feed/thread_feed.dart';
import 'package:kallo_mobile/features/circle/widgets/invite/deck/invite_deck.dart';
import 'package:kallo_mobile/features/circle/widgets/states/circle_error.dart';
import 'package:kallo_mobile/features/circle/widgets/states/group_gone.dart';
import 'package:kallo_mobile/features/notifications/logic/push_tap_routing.dart';
import 'package:kallo_mobile/features/onboarding/data/profile_row.dart';
import 'package:kallo_mobile/features/onboarding/providers/onboarding_providers.dart';
import 'package:kallo_mobile/models/http/api_error.dart';
import 'package:kallo_mobile/router.dart';

import '../../app_fonts.dart';
import '../../l10n_test_loader.dart';
import '../circle/circle_feed_test_support.dart';

const _noticeGone = 'The invite you opened is no longer available.';
const _groupGone = 'This group is no longer available.';
const _minh = {
  'type': 'share.invite',
  'objectType': 'invite',
  'objectId': 'minh',
};
const _lunch = {
  'type': 'group.added',
  'targetType': 'chat_group',
  'targetId': 'lunch',
};

Map<String, dynamic> _offer(String id) => {
  'id': id,
  'mode': 'copy',
  'portionFactor': 1,
  'from': {'userId': 'u-$id', 'handle': id, 'displayName': id},
  'meal': {'rawInput': 'Meal $id', 'caloriesKcal': 600},
};

ApiError _error(int status, {bool retryable = false}) =>
    ApiError('E$status', status, retryable, 'failed');

class _Server {
  List<String> offers = ['sarah'];
  bool missingOffers = false;
  Object? inboxFailure;
  Completer<void>? inboxGate;
  int inboxReads = 0;
  List<String> groups = ['lunch'];
  List<Map<String, dynamic>> friendsPosts = [];
  Object? Function() groupFeed = () => pageJson([], null);
  Object? Function() groupDetail = () => throw _error(500);
  final posts = <String, Object?>{};
  Completer<void>? postGate;

  Future<Object?> handle(Request request) async {
    final path = Uri.parse(request.path).path;
    if (request.method == 'POST') {
      posts[path] = (request.body! as Map<String, dynamic>)['inviteId'];
      await postGate?.future;
      return <String, dynamic>{};
    }
    switch (path) {
      case '/api/v1/groups/invites':
        inboxReads++;
        await inboxGate?.future;
        if (inboxFailure case final failure?) throw failure;
        if (missingOffers) return <String, dynamic>{};
        return {'invites': offers.map(_offer).toList()};
      case '/api/v1/chat-groups':
        return {
          'groups': [
            for (final id in groups)
              {
                'id': id,
                'kind': 'group',
                'title': id == 'lunch' ? 'Lunch club' : id,
                'updatedAt': '2026-07-18T00:00:00Z',
                'unread': false,
              },
          ],
        };
      case '/api/v1/groups/friends/feed':
        return pageJson(friendsPosts, null);
      case '/api/v1/chat-groups/lunch/feed':
        return groupFeed();
      case '/api/v1/chat-groups/lunch':
        return groupDetail();
      case '/api/v1/groups/friends':
        return {'circle': <dynamic>[]};
    }
    return readMarker(request);
  }
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpL10nBinding();
  setUpAll(loadAppFonts);

  late _Server server;
  late GoRouter router;
  setUp(() => server = _Server());

  Future<ProviderContainer> boot(
    WidgetTester tester, {
    String at = '/circle',
  }) async {
    router = GoRouter(
      initialLocation: at,
      routes: [
        StatefulShellRoute.indexedStack(
          builder: (_, __, shell) => Scaffold(body: shell),
          branches: [
            StatefulShellBranch(
              routes: [
                GoRoute(
                  path: '/dashboard',
                  builder: (_, __) => const Text('Dashboard'),
                ),
              ],
            ),
            StatefulShellBranch(
              routes: [
                GoRoute(
                  path: '/circle',
                  builder: (_, __) => const CircleScreen(),
                ),
              ],
            ),
          ],
        ),
        GoRoute(path: '/logging', builder: (_, __) => const Text('Logging')),
      ],
    );
    addTearDown(router.dispose);
    await pumpCircleRouter(
      tester,
      router,
      api: FakeApiClient(server.handle),
      overrides: [
        routerProvider.overrideWithValue(router),
        profileProvider.overrideWith(
          (_) => const ProfileRow({'shouldAskAutoShare': false}),
        ),
        circleFeedProvider.overrideWith((_) => Stream.value(const [])),
      ],
    );
    return ProviderScope.containerOf(
      tester.element(find.byType(Scaffold).first),
    );
  }

  Future<void> tap(
    WidgetTester tester,
    ProviderContainer container,
    Map<String, dynamic> payload,
  ) async {
    routePushTap(container, payload);
    await tester.pumpAndSettle();
  }

  List<String> deck(WidgetTester tester) =>
      tester
          .widget<InviteDeck>(find.byType(InviteDeck))
          .invites
          .map((invite) => invite.id)
          .toList();

  group('a tapped meal invite', () {
    testWidgets('waits for a new read on the same route, then leads', (
      tester,
    ) async {
      final container = await boot(tester);
      expect(deck(tester), ['sarah']);
      expect(server.inboxReads, 1);

      server
        ..offers = ['sarah', 'minh']
        ..inboxGate = Completer<void>();
      await tap(tester, container, _minh);
      expect(server.inboxReads, 2);
      expect(find.byType(InviteDeck), findsNothing);
      expect(find.text(_noticeGone), findsNothing);

      server.inboxGate!.complete();
      await tester.pumpAndSettle();
      expect(deck(tester), ['minh', 'sarah']);
      expect(find.text('Shared with you · 2 waiting'), findsOneWidget);
      expect(server.posts, isEmpty);
    });

    testWidgets('leads when Circle opens from another tab', (tester) async {
      server.offers = ['sarah', 'minh'];
      final container = await boot(tester, at: '/dashboard');
      await tap(tester, container, _minh);
      expect(deck(tester), ['minh', 'sarah']);
    });

    testWidgets('scrolls a feed the reader had moved back to the top', (
      tester,
    ) async {
      server
        ..offers = ['sarah', 'minh']
        ..friendsPosts = [for (var i = 0; i < 12; i++) entryJson('s$i')];
      final container = await boot(tester);
      await tester.drag(find.byType(ThreadFeed), const Offset(0, -1500));
      await tester.pumpAndSettle();
      expect(find.byType(InviteDeck).hitTestable(), findsNothing);

      await tap(tester, container, _minh);
      expect(find.text('Meal minh').hitTestable(), findsOneWidget);
    });

    testWidgets('accepts the meal on show and leaves no notice behind', (
      tester,
    ) async {
      server.offers = ['sarah', 'minh'];
      final container = await boot(tester);
      await tap(tester, container, _minh);

      await tester.tap(find.text('Accept'));
      await tester.pumpAndSettle();
      server.offers = ['sarah'];
      await tester.tap(find.text('Add meal'));
      await tester.pumpAndSettle();
      expect(server.posts, {'/api/v1/groups/invites/accept': 'minh'});

      await tester.pump(const Duration(seconds: 3));
      router.pop();
      await tester.pumpAndSettle();
      expect(deck(tester), ['sarah']);
      expect(find.text(_noticeGone), findsNothing);
    });

    testWidgets('does not lose the response already on its way', (
      tester,
    ) async {
      final container = await boot(tester);
      server.postGate = Completer<void>();
      await tester.tap(find.text('Accept'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Add meal'));
      await tester.pump(const Duration(milliseconds: 500));

      server.offers = ['sarah', 'minh'];
      routePushTap(container, _minh);
      await tester.pumpAndSettle();
      expect(deck(tester), ['minh', 'sarah']);

      server.offers = ['minh'];
      server.postGate!.complete();
      await tester.pumpAndSettle();
      expect(server.posts, {'/api/v1/groups/invites/accept': 'sarah'});
      expect(deck(tester), ['minh']);
      expect(find.text('Accept').hitTestable(), findsOneWidget);
    });

    testWidgets('that has ended is explained above the other offers', (
      tester,
    ) async {
      final container = await boot(tester);
      await tap(tester, container, _minh);
      expect(find.text(_noticeGone), findsOneWidget);
      expect(find.text('Other meal invites'), findsOneWidget);
      expect(find.text('Shared with you'), findsNothing);
      expect(deck(tester), ['sarah']);

      server.offers = [];
      await tester.tap(find.text('Dismiss'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Dismiss').last);
      await tester.pumpAndSettle();
      expect(server.posts, {'/api/v1/groups/invites/dismiss': 'sarah'});
      expect(find.text(_noticeGone), findsNothing);
    });

    testWidgets('that has ended is explained in an empty inbox', (
      tester,
    ) async {
      server.offers = [];
      final container = await boot(tester);
      await tap(tester, container, _minh);
      expect(find.text(_noticeGone), findsOneWidget);
      expect(find.text('Other meal invites'), findsNothing);
      expect(find.byType(InviteDeck), findsNothing);
    });

    testWidgets('a stalled inbox offers retry and preserves the tap', (
      tester,
    ) async {
      final container = await boot(tester);
      final blocked = Completer<void>();
      server.inboxGate = blocked;
      await tap(tester, container, _minh);
      await tester.pump(const Duration(seconds: 16));
      await tester.pumpAndSettle();
      expect(find.text('Try again'), findsOneWidget);
      expect(find.text(_noticeGone), findsNothing);
      expect(find.byType(InviteDeck), findsNothing);

      server
        ..inboxGate = null
        ..offers = ['sarah', 'minh'];
      await tester.tap(find.text('Try again'));
      await tester.pumpAndSettle();
      expect(deck(tester), ['minh', 'sarah']);

      server.offers = ['sarah'];
      blocked.complete();
      await tester.pumpAndSettle();
      expect(deck(tester), ['minh', 'sarah']);
      expect(find.text(_noticeGone), findsNothing);
    });

    testWidgets('a missing inbox is not a confirmed empty inbox', (
      tester,
    ) async {
      final container = await boot(tester);
      server.missingOffers = true;
      await tap(tester, container, _minh);
      expect(find.text('Try again'), findsOneWidget);
      expect(find.text(_noticeGone), findsNothing);
    });

    testWidgets('keeps the retry, and the request, when the read fails', (
      tester,
    ) async {
      final container = await boot(tester);
      server
        ..offers = ['sarah', 'minh']
        ..inboxFailure = _error(400);
      await tap(tester, container, _minh);
      expect(
        find.textContaining('Couldn’t load meal invites.'),
        findsOneWidget,
      );
      expect(find.text(_noticeGone), findsNothing);

      server.inboxFailure = null;
      await tester.tap(find.text('Try again'));
      await tester.pumpAndSettle();
      expect(deck(tester), ['minh', 'sarah']);
    });

    testWidgets('is forgotten after leaving Circle', (tester) async {
      final container = await boot(tester);
      await tap(tester, container, _minh);
      expect(find.text(_noticeGone), findsOneWidget);

      unawaited(router.push('/logging'));
      await tester.pumpAndSettle();
      router.pop();
      await tester.pumpAndSettle();
      expect(find.text(_noticeGone), findsOneWidget);

      router.go('/dashboard');
      await tester.pumpAndSettle();
      router.go('/circle');
      await tester.pumpAndSettle();
      expect(find.text(_noticeGone), findsNothing);
      expect(find.text('Shared with you'), findsOneWidget);
    });

    testWidgets('is forgotten when the reader opens a group', (tester) async {
      final container = await boot(tester);
      await tap(tester, container, _minh);
      await tester.tap(find.text('Lunch club'));
      await tester.pumpAndSettle();
      expect(find.text(_noticeGone), findsNothing);
      expect(deck(tester), ['sarah']);
    });

    testWidgets('gives way to the next notification', (tester) async {
      final container = await boot(tester);
      await tap(tester, container, _minh);
      await tap(tester, container, {'type': 'friend.joined'});
      expect(find.text(_noticeGone), findsNothing);
      expect(deck(tester), ['sarah']);
    });
  });

  group('a tapped group', () {
    for (final status in [403, 404]) {
      testWidgets('refused with a $status says so and leads back to Circle', (
        tester,
      ) async {
        server
          ..groups = []
          ..groupFeed = (() => throw _error(status))
          ..groupDetail = () => throw _error(status);
        final container = await boot(tester, at: '/dashboard');
        await tap(tester, container, _lunch);
        expect(find.text(_groupGone), findsOneWidget);
        expect(find.byType(CircleErrorCard), findsNothing);
        expect(container.read(circleSelectedViewProvider), 'lunch');

        await tester.tap(find.text('Back to Circle'));
        await tester.pumpAndSettle();
        expect(find.byType(GroupGone), findsNothing);
        expect(container.read(circleSelectedViewProvider), isNull);
        expect(find.text('No shared meals yet'), findsOneWidget);
      });
    }

    testWidgets('still offers a retry after a temporary failure', (
      tester,
    ) async {
      server
        ..groups = []
        ..groupFeed = () => throw _error(503, retryable: true);
      final container = await boot(tester);
      await tap(tester, container, _lunch);
      expect(find.byType(CircleErrorCard), findsOneWidget);
      expect(find.text(_groupGone), findsNothing);
      expect(container.read(circleSelectedViewProvider), 'lunch');

      server.groupFeed = () => pageJson([], null);
      await tester.tap(find.text('Try again').last);
      await tester.pumpAndSettle();
      expect(
        find.text('Nothing has been shared in this group yet.'),
        findsOneWidget,
      );
    });

    testWidgets('rechecks a group that is already open', (tester) async {
      final container = await boot(tester);
      server.groupFeed = () => pageJson([entryJson('s1')], null);
      await tap(tester, container, _lunch);
      expect(find.text('Bún chả Hà Nội'), findsOneWidget);

      server.groupFeed = () => throw _error(503, retryable: true);
      await tap(tester, container, _lunch);
      expect(find.text('Bún chả Hà Nội'), findsOneWidget);

      server.groupFeed = () => throw _error(404);
      await tap(tester, container, _lunch);
      expect(find.text(_groupGone), findsOneWidget);
      expect(find.text('Bún chả Hà Nội'), findsNothing);

      server.groupFeed = () => throw _error(503, retryable: true);
      await tap(tester, container, _lunch);
      expect(find.byType(CircleErrorCard), findsOneWidget);
      expect(find.textContaining('Nothing has been shared'), findsNothing);
    });

    testWidgets('a failed pull on a lost group is not an empty group', (
      tester,
    ) async {
      final container = await boot(tester);
      server.groupFeed = () => pageJson([entryJson('s1')], null);
      await tap(tester, container, _lunch);
      server.groupFeed = () => throw _error(404);
      await tap(tester, container, _lunch);
      expect(find.text(_groupGone), findsOneWidget);

      server.groupFeed = () => throw _error(503, retryable: true);
      await tester.fling(
        find.byType(CustomScrollView),
        const Offset(0, 500),
        1500,
      );
      await tester.pumpAndSettle();
      expect(find.byType(CircleErrorCard), findsOneWidget);
      expect(find.textContaining('Nothing has been shared'), findsNothing);
    });

    testWidgets('hides cached posts once its details are refused', (
      tester,
    ) async {
      final container = await boot(tester);
      server.groupFeed = () => pageJson([entryJson('s1')], null);
      server.groupDetail = () => throw _error(404);
      await tap(tester, container, _lunch);
      expect(find.text(_groupGone), findsOneWidget);
      expect(find.text('Bún chả Hà Nội'), findsNothing);
    });

    testWidgets('names an empty group once, from its tab', (tester) async {
      final container = await boot(tester);
      await tap(tester, container, _lunch);
      expect(
        find.text('Nothing has been shared in Lunch club yet.'),
        findsOneWidget,
      );
    });
  });
}
