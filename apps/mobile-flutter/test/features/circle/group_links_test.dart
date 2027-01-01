import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:kallo_mobile/router.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:kallo_mobile/features/circle/logic/circle_deep_links.dart';
import 'package:kallo_mobile/features/circle/screens/group_invitation_screen.dart';
import 'package:kallo_mobile/features/circle/widgets/groups/info/group_members_card.dart';
import 'package:kallo_mobile/features/circle/data/circle_providers.dart';
import 'package:kallo_mobile/services/auth/session_provider.dart';
import 'package:kallo_mobile/services/billing/entitlement_state.dart';
import 'package:kallo_mobile/services/billing/feature_lock.dart';
import 'package:kallo_mobile/models/social/chat_group.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kallo_mobile/models/http/api_error.dart';

import '../../app_fonts.dart';
import '../../l10n_test_loader.dart';
import 'circle_feed_test_support.dart';

const code = 'b1ffcd88-8d1a-4ef8-bb6d-6bb9bd380a22';
const applicant = 'c2aade77-7e2b-4ef8-bb6d-6bb9bd380a33';

Map<String, dynamic> queue({bool active = true, bool waiting = true}) => {
  'link': active ? {'code': code, 'expiresAt': '2030-09-03T05:00:00Z'} : null,
  'requests': [
    if (active && waiting)
      {'requestId': applicant, 'displayName': 'Cedar', 'handle': 'pine'},
  ],
};

Map<String, dynamic> invitation(String state) => {
  'status': state,
  'name': 'Lunch club',
  if (state == 'pending') 'requestId': applicant,
  if (state == 'member') 'groupId': 'lunch',
};

Future<void> tap(WidgetTester tester, String label) async {
  final button = find.text(label).last;
  await tester.ensureVisible(button);
  await tester.pumpAndSettle();
  await tester.tap(button);
  await tester.pumpAndSettle();
}

Future<void> showFlow(
  WidgetTester tester,
  FakeApiClient api, {
  bool owner = false,
  bool locked = false,
  Locale locale = const Locale('en'),
  Size size = const Size(320, 650),
}) async {
  final router = GoRouter(
    initialLocation: '/entry',
    routes: [
      GoRoute(
        path: '/entry',
        builder:
            (_, _) =>
                owner
                    ? Scaffold(
                      body: SafeArea(
                        child: SingleChildScrollView(
                          padding: const EdgeInsets.all(16),
                          child: GroupMembersCard(
                            group: const ChatGroupDetail(
                              id: 'lunch',
                              name: 'Lunch club',
                              kind: 'group',
                              myRole: 'owner',
                              members: [],
                            ),
                            selfId: 'me',
                            onAdd: () {},
                            onRemove: (_) async => false,
                            onRemoved: (_) {},
                          ),
                        ),
                      ),
                    )
                    : const GroupInvitationScreen(code: code),
      ),
      GoRoute(path: '/circle', builder: (_, _) => const Text('Your Circle')),
      GoRoute(path: '/paywall', builder: (_, _) => const Text('Plans')),
    ],
  );
  addTearDown(router.dispose);
  await pumpCircleRouter(
    tester,
    router,
    api: api,
    locale: locale,
    size: size,
    decodeAssets: true,
    overrides: [
      if (owner) circleFriendsProvider.overrideWith((_) async => const []),
      if (locked)
        premiumLockProvider(
          PremiumFeature.unlimitedCircle,
        ).overrideWithValue(true),
    ],
  );
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpL10nBinding();
  setUpAll(loadAppFonts);
  testWidgets(
    'reopening the same group link updates status and consumes the pending route',
    (tester) async {
      final messenger =
          TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger;
      const messages = MethodChannel('com.llfbandit.app_links/messages');
      const events = EventChannel('com.llfbandit.app_links/events');
      late MockStreamHandlerEventSink stream;
      messenger.setMockMethodCallHandler(messages, (_) async => null);
      messenger.setMockStreamHandler(
        events,
        MockStreamHandler.inline(
          onListen: (_, sink) {
            stream = sink;
          },
        ),
      );
      var state = 'pending';
      final api = FakeApiClient((_) => invitation(state));
      final router = GoRouter(
        initialLocation: '/circle/invite/g/$code',
        routes: [
          GoRoute(
            path: '/paywall',
            builder: (_, __) => const Scaffold(body: Text('Plans')),
          ),
          GoRoute(
            path: '/circle/invite/g/:code',
            builder:
                (_, route) => CircleDeepLinkListener(
                  child: GroupInvitationScreen(
                    key: ValueKey(route.matchedLocation),
                    code: route.pathParameters['code']!,
                  ),
                ),
          ),
        ],
      );
      addTearDown(() async {
        router.dispose();
        await tester.pump();
        messenger.setMockStreamHandler(events, null);
        messenger.setMockMethodCallHandler(messages, null);
      });
      await pumpCircleRouter(
        tester,
        router,
        api: api,
        decodeAssets: true,
        overrides: [routerProvider.overrideWithValue(router)],
      );
      final container = ProviderScope.containerOf(
        tester.element(find.byType(GroupInvitationScreen)),
        listen: false,
      );
      expect(find.text('Withdraw request'), findsOneWidget);
      state = 'member';
      stream.success('nham://invite/g/$code');
      await tester.pump();
      await tester.pumpAndSettle();
      expect(container.read(pendingInviteSlugProvider), isNull);
      expect(find.text('Open group'), findsOneWidget);
      expect(api.requests.map((r) => r.method), ['GET', 'GET']);
      openPaywall(tester.element(find.byType(GroupInvitationScreen)));
      await tester.pumpAndSettle();
      expect(find.text('Plans'), findsOneWidget);
      state = 'available';
      stream.success('nham://invite/g/$code');
      await tester.pump();
      await tester.pumpAndSettle();
      expect(find.text('Plans'), findsNothing);
      expect(find.text('Ask to join'), findsOneWidget);
      expect(container.read(pendingInviteSlugProvider), isNull);
      expect(api.requests.map((r) => r.method), ['GET', 'GET', 'GET']);
    },
  );

  testWidgets(
    'a visitor can see when a request was declined and decide whether to retry',
    (tester) async {
      var state = 'declined';
      final api = FakeApiClient((r) {
        if (r.method == 'POST') state = 'pending';
        return invitation(state);
      });
      await showFlow(tester, api);
      expect(find.textContaining('declined'), findsOneWidget);
      expect(api.requests.single.method, 'GET');
      await tap(tester, 'Ask again');
      expect(find.text('Withdraw request'), findsOneWidget);
    },
  );

  testWidgets('an applicant at their own limit reaches the plan screen', (
    tester,
  ) async {
    final api = FakeApiClient((r) {
      if (r.method == 'POST') {
        throw ApiError('feature_locked', 402, false, 'locked');
      }
      return invitation('available');
    });
    await showFlow(tester, api);
    await tap(tester, 'Ask to join');
    expect(find.text('Plans'), findsOneWidget);
  });

  testWidgets(
    'signed out opens no preview and sign-in remembers the group without asking to join',
    (tester) async {
      final api = FakeApiClient((_) => throw StateError('unexpected request'));
      final router = GoRouter(
        initialLocation: '/entry',
        routes: [
          GoRoute(
            path: '/entry',
            builder:
                (_, _) => ProviderScope(
                  overrides: [signedInUserIdProvider.overrideWithValue(null)],
                  child: const GroupInvitationScreen(code: code),
                ),
          ),
          GoRoute(
            path: '/sign-in',
            builder:
                (_, _) => Consumer(
                  builder:
                      (_, ref, _) =>
                          Text(ref.watch(pendingInviteSlugProvider) ?? 'lost'),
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
        size: const Size(320, 650),
      );
      expect(find.text('Lunch club'), findsNothing);
      expect(find.text('Ask to join'), findsNothing);
      await tap(tester, 'Sign in to continue');
      expect(find.text('g/$code'), findsOneWidget);
      expect(api.requests, isEmpty);
    },
  );
  testWidgets('a member can add friends but cannot read the group link queue', (
    tester,
  ) async {
    final api = FakeApiClient((_) => throw StateError('unexpected request'));
    await pumpCircleScreen(
      tester,
      Scaffold(
        body: GroupMembersCard(
          group: const ChatGroupDetail(
            id: 'lunch',
            name: 'Lunch club',
            kind: 'group',
            myRole: 'member',
            members: [],
          ),
          selfId: 'me',
          onAdd: () {},
          onRemove: (_) async => false,
          onRemoved: (_) {},
        ),
      ),
      api: api,
      decodeAssets: true,
      overrides: [circleFriendsProvider.overrideWith((_) async => const [])],
    );
    expect(find.text('Add members'), findsOneWidget);
    expect(find.text('Group link and requests'), findsNothing);
    expect(api.requests, isEmpty);
  });
  test('group invitations keep their own path on both native link shapes', () {
    for (final url in [
      'nham://invite/g/$code',
      'https://kallo.fit/vi/invite/g/${code.toUpperCase()}',
      'https://kallo.fit/invite/g/$code',
    ]) {
      expect(inviteSlugFrom(Uri.parse(url)), 'g/$code');
    }
    for (final url in [
      'nham://invite/g/no',
      'https://kallo.fit/en/invite/g/$code/more',
      'https://kallo.fit/en/invite/g/%2F',
    ]) {
      expect(inviteSlugFrom(Uri.parse(url)), isNull);
    }
    expect(inviteSlugFrom(Uri.parse('nham://invite/maple')), 'maple');
  });
  testWidgets(
    'reading, asking, withdrawing and checking membership are separate actions',
    (tester) async {
      var state = 'available';
      final api = FakeApiClient((request) {
        if (request.method == 'POST') {
          final data = request.body as Map;
          state = data['action'] == 'withdraw' ? 'available' : 'pending';
        }
        return invitation(state);
      });
      await showFlow(tester, api);
      expect(api.requests.single.method, 'GET');
      expect(api.requests.single.path, '/api/v1/groups/join/$code');
      expect(find.text('Lunch club'), findsOneWidget);
      await tap(tester, 'Ask to join');
      expect(find.text('Open group'), findsNothing);
      await tap(tester, 'Withdraw request');
      await tap(tester, 'Ask to join');
      state = 'member';
      await tap(tester, 'Check status');
      expect(api.requests.where((r) => r.method == 'POST').map((r) => r.body), [
        {'action': 'request'},
        {'action': 'withdraw', 'requestId': applicant},
        {'action': 'request'},
      ]);
      await tap(tester, 'Open group');
      expect(find.text('Your Circle'), findsOneWidget);
    },
  );
  testWidgets('a revoked link hides the name and request controls', (
    tester,
  ) async {
    final api = FakeApiClient(
      (_) => throw ApiError('NOT_FOUND', 404, false, 'Gone'),
    );
    await showFlow(tester, api);
    expect(find.textContaining('unavailable'), findsOneWidget);
    expect(find.text('Ask to join'), findsNothing);
    expect(api.requests.single.method, 'GET');
  });
  for (final (active, action) in [
    (false, 'Create group link'),
    (true, 'Approve'),
  ]) {
    testWidgets('a locked owner reaches plans without submitting $action', (
      tester,
    ) async {
      final api = FakeApiClient((_) => queue(active: active));
      await showFlow(tester, api, owner: true, locked: true);
      await tap(tester, 'Group link and requests');
      await tap(tester, action);
      expect(find.text('Plans'), findsOneWidget);
      expect(api.requests.single.method, 'GET');
    });
  }
  testWidgets(
    'owner confirms the exact request and explicitly turns off the link',
    (tester) async {
      var active = false;
      var waiting = true;
      final api = FakeApiClient((request) {
        if (request.method == 'POST') {
          final body = request.body as Map;
          if (body['action'] == 'create') active = true;
          if (body['action'] == 'approve') waiting = false;
          if (body['action'] == 'revoke') active = false;
        }
        return queue(active: active, waiting: waiting);
      });
      await showFlow(tester, api, owner: true);
      expect(api.requests, isEmpty);
      expect(
        tester.getCenter(find.text('Add members')).dy,
        lessThan(tester.getCenter(find.text('Group link and requests')).dy),
      );
      await tap(tester, 'Group link and requests');
      expect(api.requests.single.method, 'GET');
      expect(api.requests.single.path, '/api/v1/chat-groups/lunch/link');
      await tap(tester, 'Create group link');
      expect(
        tester.widget<SelectableText>(find.byType(SelectableText)).data,
        endsWith('/en/join/$code'),
      );
      expect(find.textContaining('@pine'), findsOneWidget);
      await tap(tester, 'Approve');
      await tap(tester, 'Cancel');
      expect(waiting, isTrue);
      await tap(tester, 'Approve');
      await tap(tester, 'Approve');
      expect(find.textContaining('@pine'), findsNothing);
      await tap(tester, 'Turn off link');
      await tap(tester, 'Turn off link');
      expect(find.text('Create group link'), findsOneWidget);
      expect(api.requests.where((r) => r.method == 'POST').map((r) => r.body), [
        {'action': 'create'},
        {'action': 'approve', 'requestId': applicant},
        {'action': 'revoke', 'code': code},
      ]);
    },
  );
  testWidgets('a declined request does not add anyone', (tester) async {
    var waiting = true;
    final api = FakeApiClient((r) {
      if (r.method == 'POST') waiting = false;
      return queue(waiting: waiting);
    });
    await showFlow(tester, api, owner: true, locale: const Locale('vi'));
    await tap(tester, 'Liên kết và yêu cầu');
    await tap(tester, 'Từ chối');
    expect(api.requests.singleWhere((r) => r.method == 'POST').body, {
      'action': 'decline',
      'requestId': applicant,
    });
    expect(find.textContaining('@pine'), findsNothing);
  });
}
