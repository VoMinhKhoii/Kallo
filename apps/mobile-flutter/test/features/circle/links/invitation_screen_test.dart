import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:kallo_mobile/features/circle/data/circle_providers.dart';
import 'package:kallo_mobile/features/circle/data/feed_providers.dart';
import 'package:kallo_mobile/features/circle/data/links/invites.dart';
import 'package:kallo_mobile/features/circle/logic/circle_deep_links.dart';
import 'package:kallo_mobile/features/circle/screens/invitation_screen.dart';
import 'package:kallo_mobile/models/http/api_error.dart';
import 'package:kallo_mobile/router.dart';
import 'package:kallo_mobile/services/auth/session_provider.dart';
import 'package:kallo_mobile/shared/widgets/surface/kallo_button.dart';

import '../../../app_fonts.dart';
import '../../../l10n_test_loader.dart';
import '../circle_feed_test_support.dart';

const code = '7kq2mxp9wb';
const path = '/api/v1/invites/$code';

Map<String, dynamic> friend(String status) => {
  'kind': 'friend',
  'status': status,
  'from': 'Alex',
};

Map<String, dynamic> group(String status) => {
  'kind': 'group',
  'status': status,
  'from': 'Alex',
  'name': 'Lunch club',
  'groupId': status == 'joined' ? 'lunch' : null,
};

GoRouter _router(Widget Function(GoRouterState) invitation) => GoRouter(
  initialLocation: '/circle/invite/$code',
  routes: [
    GoRoute(
      path: '/circle/invite/:slug',
      builder: (_, state) => invitation(state),
    ),
    GoRoute(path: '/circle', builder: (_, _) => const Text('Your Circle')),
    GoRoute(path: '/start', builder: (_, _) => const Text('Welcome')),
    GoRoute(path: '/paywall', builder: (_, _) => const Text('Plans')),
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

Future<ProviderContainer> show(
  WidgetTester tester,
  FakeApiClient api, {
  bool signedOut = false,
  Locale locale = const Locale('en'),
  Size size = const Size(320, 568),
}) async {
  final router = _router((_) => const InvitationScreen(inviteRef: code));
  addTearDown(router.dispose);
  await pumpCircleRouter(
    tester,
    router,
    api: api,
    locale: locale,
    size: size,
    decodeAssets: true,
    overrides: [if (signedOut) signedInUserIdProvider.overrideWithValue(null)],
  );
  return ProviderScope.containerOf(
    tester.element(find.byType(InvitationScreen)),
    listen: false,
  );
}

Future<Future<void> Function()> showWithLinks(
  WidgetTester tester,
  FakeApiClient api,
) async {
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
  final router = _router(
    (state) => CircleDeepLinkListener(
      child: InvitationScreen(
        key: ValueKey(state.matchedLocation),
        inviteRef: state.pathParameters['slug']!,
      ),
    ),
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
  return () async {
    stream.success('https://kallo.fit/i/$code');
    await tester.pump();
    await tester.pumpAndSettle();
  };
}

Future<void> tap(WidgetTester tester, String label) async {
  await tester.tap(find.text(label));
  await tester.pumpAndSettle();
}

void expectPage(List<String> words, String? action) {
  for (final text in words) {
    expect(find.text(text), findsOneWidget);
  }
  expect(
    find.byType(KalloButton),
    action == null ? findsNothing : findsOneWidget,
  );
  if (action != null) {
    expect(find.widgetWithText(KalloButton, action), findsOneWidget);
  }
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpL10nBinding();
  setUpAll(loadAppFonts);

  testWidgets('joins a group in one tap and opens it', (tester) async {
    final api = FakeApiClient(
      (r) => group(r.method == 'POST' ? 'joined' : 'open'),
    );
    final container = await show(tester, api);
    expectPage(['Alex invited you to', 'Lunch club'], 'Join');
    await tap(tester, 'Join');
    expect(api.requests.map((r) => '${r.method} ${r.path}'), [
      'GET $path',
      'POST $path/accept',
    ]);
    expectPage(['You’re in', 'Lunch club'], 'Open group');
    await tap(tester, 'Open group');
    expect(find.text('Your Circle'), findsOneWidget);
    expect(container.read(circleSelectedViewProvider), 'lunch');
  });

  testWidgets('accepts a friend in one tap', (tester) async {
    final api = FakeApiClient(
      (r) => friend(r.method == 'POST' ? 'joined' : 'open'),
    );
    await show(tester, api);
    expectPage(['Alex', 'wants to be friends on Kallo'], 'Accept');
    await tap(tester, 'Accept');
    expectPage(['You’re friends with', 'Alex'], 'Open Circle');
  });

  for (final (preview, words, action) in [
    (friend('own'), ['This is your invite link'], 'Open Circle'),
    (friend('joined'), ['You’re friends with', 'Alex'], 'Open Circle'),
    (group('joined'), ['You’re in', 'Lunch club'], 'Open group'),
    (group('full'), ['Lunch club', 'is full'], 'Open Circle'),
  ]) {
    testWidgets('a settled invitation says "${words.join(' ')}"', (
      tester,
    ) async {
      await show(tester, FakeApiClient((_) => preview));
      expectPage(words, action);
    });
  }

  for (final (preview, action, title, note) in [
    (
      group('open'),
      'Join',
      'Free includes 2 groups',
      'To join Lunch club, leave a group or get\u00a0Premium.',
    ),
    (
      friend('open'),
      'Accept',
      'Free includes 10 friends',
      'To add Alex, remove a friend or get\u00a0Premium.',
    ),
  ]) {
    testWidgets('"$title" comes before the plans', (tester) async {
      final api = FakeApiClient((r) {
        if (r.method == 'GET') return preview;
        throw ApiError('feature_locked', 402, false, 'locked');
      });
      await show(tester, api);
      await tap(tester, action);
      expect(find.text(title), findsOneWidget);
      expect(find.text(note), findsOneWidget);
      expect(find.text('Plans'), findsNothing);
      await tap(tester, 'Not now');
      expect(find.text(title), findsNothing);
      expect(find.widgetWithText(KalloButton, action), findsOneWidget);

      await tap(tester, action);
      await tap(tester, 'View plans');
      expect(find.text('Plans'), findsOneWidget);
    });
  }

  for (final (preview, action, status, words) in [
    (group('open'), 'Join', 409, ['Lunch club', 'is full']),
    (
      friend('open'),
      'Accept',
      409,
      ['Alex', 'can’t add more friends right now'],
    ),
    (
      group('open'),
      'Join',
      404,
      ['This link is unavailable', 'Contact the owner for a new one.'],
    ),
  ]) {
    testWidgets('a refusal reads "${words.join(' ')}"', (tester) async {
      final api = FakeApiClient((r) {
        if (r.method == 'GET') return preview;
        throw ApiError('X', status, false, 'refused');
      });
      await show(tester, api);
      await tap(tester, action);
      expectPage(words, 'Open Circle');
    });
  }

  testWidgets('a failed tap keeps the invitation', (tester) async {
    final api = FakeApiClient((r) {
      if (r.method == 'GET') return friend('open');
      throw Exception('offline');
    });
    await show(tester, api);
    await tester.tap(find.text('Accept'));
    await tester.pump();
    await tester.pump();
    expect(find.text('That didn’t go through. Try again.'), findsOneWidget);
    expectPage(['Alex'], 'Accept');
    await tester.pump(const Duration(seconds: 5));
    await tester.pumpAndSettle();
  });

  testWidgets('offline offers a retry that loads the invitation', (
    tester,
  ) async {
    var offline = true;
    final api = FakeApiClient((_) {
      if (offline) throw Exception('offline');
      return friend('open');
    });
    await show(tester, api);
    expectPage(['Couldn’t load this invitation'], 'Try again');
    offline = false;
    await tap(tester, 'Try again');
    expectPage(['Alex'], 'Accept');
  });

  testWidgets('signed out it shows the invitation and survives sign-in', (
    tester,
  ) async {
    await show(tester, FakeApiClient((_) => group('open')), signedOut: true);
    expectPage(['Alex invited you to', 'Lunch club'], 'Sign in to join');
    await tap(tester, 'Sign in to join');
    expect(find.text(code), findsOneWidget);
  });

  testWidgets('an unavailable link leaves a visitor only the way out', (
    tester,
  ) async {
    await show(
      tester,
      FakeApiClient((_) => throw ApiError('NOT_FOUND', 404, false, 'gone')),
      signedOut: true,
    );
    expectPage(['This link is unavailable'], null);
    await tester.tap(find.byTooltip('Close'));
    await tester.pumpAndSettle();
    expect(find.text('Welcome'), findsOneWidget);
  });

  testWidgets('long Vietnamese names fit a small phone', (tester) async {
    await show(
      tester,
      FakeApiClient(
        (_) => {
          ...group('open'),
          'from': 'Nguyễn Thị Phương Thảo Trần Hoàng Minh Châu 2027',
          'name': 'Hội chị em văn phòng ăn trưa lành mạnh mỗi ngày quận Bảy',
        },
      ),
      locale: const Locale('vi'),
    );
    expect(tester.takeException(), isNull);
    expect(find.text('Tham gia'), findsOneWidget);
  });

  testWidgets('reopening the same link refreshes it', (tester) async {
    var status = 'open';
    final api = FakeApiClient((_) => group(status));
    final reopen = await showWithLinks(tester, api);
    final container = ProviderScope.containerOf(
      tester.element(find.byType(InvitationScreen)),
      listen: false,
    );
    expect(find.text('Join'), findsOneWidget);
    status = 'joined';
    await reopen();
    expect(find.text('Open group'), findsOneWidget);
    expect(api.requests, hasLength(2));
    expect(container.read(pendingInviteSlugProvider), isNull);
  });

  for (final (refusal, words) in [
    (409, 'is full'),
    (404, 'This link is unavailable'),
  ]) {
    testWidgets('reopening the link clears "$words"', (tester) async {
      final api = FakeApiClient((r) {
        if (r.method == 'GET') return group('open');
        throw ApiError('X', refusal, false, 'refused');
      });
      final reopen = await showWithLinks(tester, api);
      await tap(tester, 'Join');
      expect(find.text(words), findsOneWidget);
      await reopen();
      expect(find.text(words), findsNothing);
      expectPage(['Alex invited you to', 'Lunch club'], 'Join');
    });
  }

  test('joining again drops posts from the earlier membership', () async {
    var shareId = 'earlier';
    final container = makeContainer(
      FakeApiClient(
        (r) => switch (r.path) {
          '/api/v1/chat-groups/lunch/feed' => pageJson([
            entryJson(shareId),
          ], null),
          '$path/accept' => group('joined'),
          _ => unexpectedRequest(r),
        },
      ),
    );
    Future<String> post() async {
      final feed = sharedMealFeedProvider('lunch');
      final reader = container.listen(feed, (_, _) {});
      final state = await container.read(feed.future);
      reader.close();
      return state.entries.single.meal.shareId;
    }

    expect(await post(), 'earlier');
    shareId = 'later';
    expect(await post(), 'earlier');
    await acceptInvitation(container, code);
    expect(await post(), 'later');
  });

  test('reads every link shape and nothing else', () {
    for (final link in [
      'https://kallo.fit/i/$code',
      'https://kallo.fit/i/${code.toUpperCase()}',
      'https://kallo.fit/vi/i/$code',
      'nham://i/$code',
      'nham://invite/$code',
    ]) {
      expect(inviteRefFrom(Uri.parse(link)), code, reason: link);
    }
    for (final link in [
      'nham://invite/Alex_1',
      'https://kallo.fit/en/invite/alex_1',
      'https://kallo.fit/invite/alex_1',
    ]) {
      expect(inviteRefFrom(Uri.parse(link)), 'alex_1', reason: link);
    }
    for (final link in [
      'nham://auth-callback',
      'nham://today',
      'nham://invite/',
      'https://kallo.fit/i/',
      'https://kallo.fit/en/dashboard',
      'https://kallo.fit/en/invite/..%2F..%2Fsettings',
      'https://kallo.fit/i/foo%2Fbar',
      'https://kallo.fit/en/invite/a%3Fx%3D1',
    ]) {
      expect(inviteRefFrom(Uri.parse(link)), isNull, reason: link);
    }
  });
}
