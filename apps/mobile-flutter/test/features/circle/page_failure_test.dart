import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:kallo_mobile/features/circle/data/chat_group_providers.dart';
import 'package:kallo_mobile/features/circle/data/circle_providers.dart';
import 'package:kallo_mobile/features/circle/data/feed_providers.dart';
import 'package:kallo_mobile/features/circle/screens/circle_screen.dart';
import 'package:kallo_mobile/features/circle/widgets/feed/feed_entry.dart';
import 'package:kallo_mobile/features/circle/widgets/states/circle_error.dart';
import 'package:kallo_mobile/features/circle/widgets/states/group_gone.dart';
import 'package:kallo_mobile/features/circle/widgets/switcher/circle_tab.dart';
import 'package:kallo_mobile/models/http/api_error.dart';
import 'package:kallo_mobile/shared/widgets/feedback/adjacent_retry.dart';
import 'package:kallo_mobile/shared/widgets/surface/kallo_button.dart';

import '../../app_fonts.dart';
import '../../l10n_test_loader.dart';
import 'circle_feed_test_support.dart';

const _friendsFeed = '/api/v1/groups/friends/feed';
const _groups = '/api/v1/chat-groups';
const _invites = '/api/v1/groups/invites';
const _lunch = '/api/v1/chat-groups/lunch';
const _lunchFeed = '/api/v1/chat-groups/lunch/feed';

class _Server {
  final failing = <String, int>{};
  Completer<void>? gate;
  late final api = FakeApiClient(_handle);

  int reads(String path) =>
      api.requests.where((request) => _pathOf(request) == path).length;

  static String _pathOf(Request request) => Uri.parse(request.path).path;

  Future<Object?> _handle(Request request) async {
    final path = _pathOf(request);
    await gate?.future;
    if (failing[path] case final status?) {
      throw ApiError('E$status', status, false, 'failed');
    }
    return switch (path) {
      _friendsFeed || _lunchFeed => pageJson([entryJson('s1')], null),
      _invites => {'invites': <dynamic>[]},
      _groups => {
        'groups': [
          {
            'id': 'lunch',
            'kind': 'group',
            'title': 'Lunch club',
            'updatedAt': '2026-07-18T00:00:00Z',
            'unread': false,
          },
        ],
      },
      _lunch => {
        'group': {
          'id': 'lunch',
          'kind': 'group',
          'name': 'Lunch club',
          'myRole': 'member',
          'members': <dynamic>[],
        },
      },
      '/api/v1/groups/friends' => {'circle': <dynamic>[]},
      _ => readMarker(request),
    };
  }
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpL10nBinding();
  setUpAll(loadAppFonts);

  late _Server server;
  setUp(() => server = _Server());

  void fail(Iterable<String> paths, [int status = 500]) {
    for (final path in paths) {
      server.failing[path] = status;
    }
  }

  Future<void> open(
    WidgetTester tester, {
    String? group,
    Size size = const Size(390, 844),
    Locale locale = const Locale('en'),
  }) async {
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
      api: server.api,
      size: size,
      locale: locale,
      decodeAssets: true,
      overrides: [
        circleFeedProvider.overrideWith((_) => Stream.value(const [])),
        if (group != null)
          circleSelectedViewProvider.overrideWith((_) => group),
      ],
    );
  }

  final pageRetry = find.descendant(
    of: find.byType(CircleErrorCard),
    matching: find.byType(KalloButton),
  );

  testWidgets('a page that lost every read offers one retry for all of them', (
    tester,
  ) async {
    fail([_friendsFeed, _groups, _invites]);
    await open(tester);

    expect(find.byType(CircleErrorCard), findsOneWidget);
    expect(find.byType(AdjacentRetry), findsNothing);
    expect(find.byType(CircleTab), findsNothing);
    final before = [for (final path in server.failing.keys) server.reads(path)];

    server.gate = Completer<void>();
    await tester.tap(pageRetry);
    await tester.pump();
    expect(tester.widget<KalloButton>(pageRetry).loading, isTrue);
    expect(find.byType(AdjacentRetry), findsNothing);

    final paths = server.failing.keys.toList();
    server.failing.clear();
    server.gate!.complete();
    server.gate = null;
    await tester.pumpAndSettle();

    expect(find.byType(CircleErrorCard), findsNothing);
    expect(find.byType(FeedEntry), findsOneWidget);
    expect(find.text('Lunch club'), findsOneWidget);
    for (final (index, path) in paths.indexed) {
      expect(server.reads(path), greaterThan(before[index]), reason: path);
    }
  });

  testWidgets('the retry leaves the reads that worked alone', (tester) async {
    fail([_friendsFeed, _invites]);
    await open(tester);
    expect(find.text('Lunch club'), findsOneWidget);
    expect(find.byType(AdjacentRetry), findsNothing);
    final groupReads = server.reads(_groups);
    final inviteReads = server.reads(_invites);

    await tester.tap(pageRetry);
    await tester.pumpAndSettle();

    expect(server.reads(_groups), groupReads);
    expect(server.reads(_invites), inviteReads + 1);
    expect(find.byType(CircleErrorCard), findsOneWidget);
    expect(find.byType(AdjacentRetry), findsNothing);
  });

  testWidgets('with posts loaded each failed section keeps its own retry', (
    tester,
  ) async {
    fail([_groups, _invites]);
    await open(tester);

    expect(find.byType(CircleErrorCard), findsNothing);
    expect(find.byType(FeedEntry), findsOneWidget);
    expect(find.byType(AdjacentRetry), findsNWidgets(2));
  });

  testWidgets('a failed reload keeps the posts on the page', (tester) async {
    await open(tester);
    expect(find.byType(FeedEntry), findsOneWidget);

    fail([_friendsFeed]);
    ProviderScope.containerOf(
      tester.element(find.byType(CircleScreen)),
    ).invalidate(sharedMealFeedProvider(null));
    await tester.pumpAndSettle();

    expect(find.byType(CircleErrorCard), findsNothing);
    expect(find.byType(FeedEntry), findsOneWidget);
  });

  testWidgets('a linked group that lost everything recovers with one tap', (
    tester,
  ) async {
    fail([_lunchFeed, _lunch, _groups, _invites]);
    await open(tester, group: 'lunch');

    expect(find.byType(CircleErrorCard), findsOneWidget);
    expect(find.byType(AdjacentRetry), findsNothing);
    expect(find.text('All'), findsOneWidget);
    final detailReads = server.reads(_lunch);

    server.failing.clear();
    await tester.tap(pageRetry);
    await tester.pumpAndSettle();

    expect(server.reads(_lunch), greaterThan(detailReads));
    expect(find.byType(CircleErrorCard), findsNothing);
    expect(find.text('Lunch club'), findsOneWidget);
    expect(find.byType(FeedEntry), findsOneWidget);
  });

  testWidgets('a linked group that cannot load still leads back to All', (
    tester,
  ) async {
    fail([_lunchFeed, _lunch, _groups]);
    await open(tester, group: 'lunch');
    await tester.tap(find.text('All'));
    await tester.pumpAndSettle();
    expect(find.byType(CircleErrorCard), findsNothing);
    expect(find.byType(FeedEntry), findsOneWidget);
  });

  testWidgets('a group that is gone leaves no posts behind on the next view', (
    tester,
  ) async {
    await open(tester, group: 'lunch');
    expect(find.byType(FeedEntry), findsOneWidget);
    final circle = ProviderScope.containerOf(
      tester.element(find.byType(CircleScreen)),
    );

    fail([_lunch], 404);
    circle.invalidate(chatGroupDetailProvider('lunch'));
    await tester.pumpAndSettle();
    expect(find.byType(GroupGone), findsOneWidget);

    final reply = server.gate = Completer<void>();
    circle.read(circleSelectedViewProvider.notifier).state = null;
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 100));
    expect(find.byType(FeedEntry), findsNothing);
    reply.complete();
    await tester.pumpAndSettle();
    expect(find.byType(FeedEntry), findsOneWidget);
  });

  testWidgets('a refused linked group is gone, not a failure to retry', (
    tester,
  ) async {
    fail([_lunchFeed, _lunch], 403);
    await open(tester, group: 'lunch');
    expect(find.byType(GroupGone), findsOneWidget);
    expect(find.byType(CircleErrorCard), findsNothing);
    expect(find.byType(FeedEntry), findsNothing);
  });

  for (final (group, scale) in [(null, 1.0), (null, 1.3), ('lunch', 1.0)]) {
    testWidgets('the Vietnamese retry clears the tab bar on a 320pt phone '
        '(${group ?? 'friends'}, ${scale}x text)', (tester) async {
      const navHeight = 96.0;
      tester.view.padding = const FakeViewPadding(bottom: navHeight);
      tester.platformDispatcher.textScaleFactorTestValue = scale;
      addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
      fail([_friendsFeed, _lunchFeed, _lunch, _groups, _invites]);
      await open(
        tester,
        group: group,
        size: const Size(320, 568),
        locale: const Locale('vi'),
      );

      expect(tester.takeException(), isNull);
      expect(find.text('Thử lại'), findsOneWidget);
      expect(
        tester.getRect(pageRetry).bottom,
        lessThanOrEqualTo(568 - navHeight),
      );
    });
  }
}
