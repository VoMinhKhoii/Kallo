import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:kallo_mobile/features/circle/screens/circle_screen.dart';
import 'package:kallo_mobile/features/circle/widgets/feed/thread_feed.dart';
import 'package:kallo_mobile/features/circle/data/circle_providers.dart';
import 'package:kallo_mobile/features/circle/data/local_blocks.dart';
import 'package:kallo_mobile/features/circle/widgets/states/circle_error.dart';
import 'package:kallo_mobile/features/circle/widgets/groups/info/group_members_card.dart';
import 'package:kallo_mobile/features/circle/widgets/invite/circle_list.dart';
import 'package:kallo_mobile/features/circle/widgets/manage/friend_requests.dart';
import 'package:kallo_mobile/models/http/api_error.dart';
import 'package:kallo_mobile/models/social/chat_group.dart';
import 'package:kallo_mobile/models/social/circle.dart';

import '../../app_fonts.dart';
import '../../l10n_test_loader.dart';
import 'circle_feed_test_support.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpL10nBinding();
  setUpAll(loadAppFonts);
  const me = ChatGroupMember(
    userId: 'me',
    handle: 'maple',
    displayName: 'Maple',
    role: 'owner',
  );
  const cedar = ChatGroupMember(
    userId: 'pine',
    handle: 'pine',
    displayName: 'Cedar',
    role: 'member',
  );
  const ash = ChatGroupMember(
    userId: 'ash',
    handle: 'ash',
    displayName: 'Ash',
    role: 'member',
  );
  final group = ChatGroupDetail(
    id: 'lunch',
    kind: 'group',
    name: 'Lunch club',
    myRole: 'owner',
    members: [
      me,
      cedar,
      ash,
      ChatGroupMember.fromJson({
        'userId': 'elm',
        'handle': 'elm',
        'role': 'member',
        'removedByMe': true,
      }),
      const ChatGroupMember(
        userId: 'birch',
        handle: 'birch',
        displayName: 'Birch',
        role: 'member',
        blockedByMe: true,
      ),
    ],
  );
  const accepted = CircleMember(
    friendshipId: 'f2',
    status: 'accepted',
    profile: ash,
  );
  CircleMember pending(String direction) => CircleMember(
    friendshipId: 'f1',
    status: 'pending',
    direction: direction,
    profile: cedar,
  );

  Future<void> tap(WidgetTester tester, String label) async {
    await tester.tap(find.text(label).last);
    await tester.pumpAndSettle();
  }

  Future<FakeApiClient> show(
    WidgetTester tester, {
    String? direction,
    bool list = false,
    bool fail = false,
  }) async {
    final api = FakeApiClient((request) {
      if (fail) throw ApiError('FAILED', 500, true, 'offline');
      final body = request.body as Map;
      return {
        'status': switch (body['action']) {
          'send' => 'pending',
          'accept' => 'accepted',
          _ => 'dismissed',
        },
      };
    });
    await pumpCircleScreen(
      tester,
      Scaffold(
        body: SafeArea(
          child: SingleChildScrollView(
            child:
                list
                    ? const CircleListSection()
                    : GroupMembersCard(
                      group: group,
                      selfId: 'me',
                      onAdd: () {},
                      onRemove: (_) async => true,
                      onRemoved: (_) {},
                    ),
          ),
        ),
      ),
      api: api,
      decodeAssets: true,
      size: const Size(320, 710),
      overrides: [
        circleFriendsProvider.overrideWith(
          (_) async => [
            if (!list) accepted,
            if (direction != null) pending(direction),
          ],
        ),
      ],
    );
    return api;
  }

  testWidgets(
    'opening requests refreshes a retained roster and resume reconciles a cancelled request',
    (tester) async {
      final showList = ValueNotifier(false);
      addTearDown(showList.dispose);
      var incoming = false;
      await pumpCircleScreen(
        tester,
        Consumer(
          builder: (context, ref, _) {
            ref.watch(circleFriendsProvider);
            return Scaffold(
              body: ValueListenableBuilder<bool>(
                valueListenable: showList,
                builder:
                    (_, open, child) =>
                        open
                            ? const CircleListSection()
                            : const SizedBox.shrink(),
              ),
            );
          },
        ),
        decodeAssets: true,
        overrides: [
          circleFriendsProvider.overrideWith(
            (_) async => [accepted, if (incoming) pending('incoming')],
          ),
        ],
      );
      incoming = true;
      showList.value = true;
      await tester.pumpAndSettle();
      expect(find.text('Respond'), findsOneWidget);
      incoming = false;
      tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.inactive);
      tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.resumed);
      await tester.pumpAndSettle();
      expect(find.text('Respond'), findsNothing);
      expect(find.text('Ash'), findsOneWidget);
    },
  );

  Future<void> resume(WidgetTester tester) async {
    tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.inactive);
    tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.resumed);
    await tester.pumpAndSettle();
  }

  testWidgets(
    'a failed resume keeps Respond usable but never verifies a stale picker',
    (tester) async {
      var offline = false;
      var incoming = true;
      final api = FakeApiClient((request) {
        incoming = false;
        offline = false;
        return {'status': 'accepted'};
      });
      await pumpCircleScreen(
        tester,
        const Scaffold(body: CircleListSection()),
        api: api,
        decodeAssets: true,
        overrides: [
          circleFriendsProvider.overrideWith((_) async {
            if (offline) throw ApiError('OFFLINE', 503, true, 'offline');
            return [accepted, if (incoming) pending('incoming')];
          }),
        ],
      );
      final container = ProviderScope.containerOf(
        tester.element(find.byType(CircleListSection)),
        listen: false,
      );
      await tap(tester, 'Respond');
      offline = true;
      await resume(tester);
      expect(container.read(visibleCircleFriendsProvider).hasError, isTrue);
      expect(find.text('Ash'), findsOneWidget);
      expect(find.text('Respond'), findsOneWidget);
      await tap(tester, 'Accept');
      expect((api.requests.single.body as Map)['friendshipId'], 'f1');
      expect(find.text('Respond'), findsNothing);
      await tester.pump(const Duration(seconds: 5));
      await tester.pumpAndSettle();
    },
  );

  testWidgets(
    'a cached list still filters local blocks and stays hidden after access loss',
    (tester) async {
      ApiError? failure;
      await pumpCircleScreen(
        tester,
        const Scaffold(body: CircleListSection()),
        decodeAssets: true,
        overrides: [
          circleFriendsProvider.overrideWith((_) async {
            if (failure != null) throw failure;
            return [accepted, pending('incoming')];
          }),
        ],
      );
      final container = ProviderScope.containerOf(
        tester.element(find.byType(CircleListSection)),
        listen: false,
      );
      failure = ApiError('OFFLINE', 503, true, 'offline');
      await resume(tester);
      container.read(localBlocksProvider.notifier).add('ash');
      await tester.pumpAndSettle();
      expect(find.text('Ash'), findsNothing);
      expect(find.text('Respond'), findsOneWidget);
      failure = ApiError('DENIED', 403, false, 'denied');
      await resume(tester);
      expect(find.byType(CircleErrorCard), findsOneWidget);
      expect(find.text('Respond'), findsNothing);
      failure = ApiError('OFFLINE', 503, true, 'offline');
      await resume(tester);
      expect(find.byType(CircleErrorCard), findsOneWidget);
      expect(find.text('Respond'), findsNothing);
      failure = null;
      await resume(tester);
      expect(find.text('Respond'), findsOneWidget);
      expect(find.text('Ash'), findsNothing);
    },
  );

  testWidgets(
    'pulling to refresh also checks the roster kept by the open Circle tab',
    (tester) async {
      var incoming = false;
      final api = FakeApiClient((request) {
        switch (Uri.parse(request.path).path) {
          case '/api/v1/groups/friends/feed':
            return pageJson([], null);
          case '/api/v1/chat-groups':
            return {'groups': <dynamic>[]};
          case '/api/v1/groups/invites':
            return {'invites': <dynamic>[]};
          default:
            return readMarker(request);
        }
      });
      final router = GoRouter(
        initialLocation: '/circle',
        routes: [
          GoRoute(
            path: '/circle',
            builder:
                (_, _) => Consumer(
                  builder: (context, ref, _) {
                    ref.watch(circleFriendsProvider);
                    return const Scaffold(body: CircleScreen());
                  },
                ),
          ),
        ],
      );
      addTearDown(router.dispose);
      await pumpCircleRouter(
        tester,
        router,
        api: api,
        decodeAssets: true,
        size: const Size(390, 844),
        overrides: [
          circleFeedProvider.overrideWith((_) => Stream.value(const [])),
          circleFriendsProvider.overrideWith(
            (_) async => [if (incoming) pending('incoming')],
          ),
        ],
      );
      final container = ProviderScope.containerOf(
        tester.element(find.byType(CircleScreen)),
        listen: false,
      );
      expect(container.read(circleFriendsProvider).requireValue, isEmpty);
      incoming = true;
      await tester.widget<ThreadFeed>(find.byType(ThreadFeed)).onRefresh();
      await tester.pumpAndSettle();
      expect(
        container.read(circleFriendsProvider).requireValue.single.direction,
        'incoming',
      );
    },
  );

  testWidgets('sends only to another member and only after confirmation', (
    tester,
  ) async {
    final api = await show(tester);
    expect(find.text('Add friend'), findsOneWidget);
    await tap(tester, 'Add friend');
    expect(find.textContaining('Cedar (@pine)'), findsOneWidget);
    await tap(tester, 'Cancel');
    expect(api.requests, isEmpty);
    await tap(tester, 'Add friend');
    await tap(tester, 'Send request');
    expect(api.requests.single.path, '/api/v1/groups/friends/requests');
    expect(api.requests.single.body, {
      'action': 'send',
      'targetUserId': 'pine',
      'groupId': 'lunch',
    });
    await tester.pump(const Duration(seconds: 5));
    await tester.pumpAndSettle();
  });

  for (final (direction, open, label, action) in [
    ('incoming', 'Respond', 'Accept', 'accept'),
    ('incoming', 'Respond', 'Decline', 'decline'),
    ('outgoing', 'Request sent', 'Cancel request', 'cancel'),
  ]) {
    testWidgets(
      '$action acts on the current pending request without any accepted friends',
      (tester) async {
        final api = await show(tester, direction: direction, list: true);
        expect(find.text('Friend requests (1)'), findsOneWidget);
        expect(
          tester.getBottomRight(find.byType(CircleListSection)).dy,
          tester.getBottomRight(find.byType(FriendRequests)).dy,
        );
        await tap(tester, open);
        expect(api.requests, isEmpty);
        await tap(tester, label);
        expect(api.requests.single.body, {
          'action': action,
          'targetUserId': 'pine',
          'friendshipId': 'f1',
        });
        await tester.pump(const Duration(seconds: 5));
        await tester.pumpAndSettle();
      },
    );
  }
  testWidgets('shows a refused request and keeps the group usable', (
    tester,
  ) async {
    final api = await show(tester, direction: 'incoming', fail: true);
    await tap(tester, 'Respond');
    await tap(tester, 'Accept');
    expect(api.requests, hasLength(1));
    expect(find.text('Couldn’t update the request.'), findsOneWidget);
    expect(find.text('Respond'), findsOneWidget);
    await tester.pump(const Duration(seconds: 5));
    await tester.pumpAndSettle();
  });
}
