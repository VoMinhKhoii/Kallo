import 'dart:async';

import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:kallo_mobile/features/circle/widgets/invite/circle_list.dart';
import 'package:kallo_mobile/features/circle/widgets/manage/friend_row.dart';
import 'package:kallo_mobile/features/circle/widgets/states/circle_error.dart';
import 'package:kallo_mobile/features/circle/widgets/states/friend_list_skeleton.dart';
import 'package:kallo_mobile/models/http/api_error.dart';
import 'package:kallo_mobile/shared/widgets/surface/kallo_button.dart';

import '../../../app_fonts.dart';
import '../circle_feed_test_support.dart';

const _friendsPath = '/api/v1/groups/friends';

class _Backend {
  Completer<void>? gate;
  bool fails = false;

  late final api = FakeApiClient((request) async {
    if (request.method == 'GET' && request.path == _friendsPath) {
      if (gate != null) await gate!.future;
      if (fails) throw ApiError('SERVER_ERROR', 503, false, 'down');
      return {
        'circle': [
          {
            'friendshipId': 'f-1',
            'status': 'accepted',
            'profile': {
              'userId': 'id-1',
              'handle': 'minh',
              'displayName': 'Minh Anh',
            },
          },
        ],
      };
    }
    if (request.method == 'GET') return <String, dynamic>{};
    return unexpectedRequest(request);
  });

  int get fetches =>
      api.requests
          .where((r) => r.method == 'GET' && r.path == _friendsPath)
          .length;
}

Future<void> _pump(WidgetTester tester, _Backend backend) => pumpCircleScreen(
  tester,
  const Scaffold(
    body: Padding(
      padding: EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [CircleListSection()],
      ),
    ),
  ),
  api: backend.api,
  size: const Size(390, 844),
  settle: false,
);

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUpAll(() async {
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(
          const MethodChannel('plugins.flutter.io/shared_preferences'),
          (call) async => call.method == 'getAll' ? <String, Object>{} : null,
        );
    await EasyLocalization.ensureInitialized();
    await loadAppFonts();
  });

  testWidgets('shows friend-row placeholders while the list loads', (
    tester,
  ) async {
    final backend = _Backend()..gate = Completer<void>();
    await _pump(tester, backend);
    await tester.pump();

    expect(find.byType(FriendListSkeleton), findsOneWidget);
    expect(find.bySemanticsLabel('Loading…'), findsOneWidget);
    expect(find.byType(CircleErrorCard), findsNothing);

    backend.gate!.complete();
    await tester.pumpAndSettle();
    expect(find.byType(FriendListSkeleton), findsNothing);
    expect(find.byType(FriendRow), findsOneWidget);
  });

  testWidgets('names the missing friends list, centred, with a busy retry', (
    tester,
  ) async {
    final backend = _Backend()..fails = true;
    await _pump(tester, backend);
    await tester.pumpAndSettle();

    expect(find.text('Couldn’t load friends.'), findsOneWidget);
    expect(find.text("Couldn't load your circle"), findsNothing);
    final card = tester.getRect(find.byType(CircleErrorCard));
    final title = tester.getRect(find.text('Couldn’t load friends.'));
    final retry = tester.getRect(find.byType(KalloButton));
    expect(title.center.dx, closeTo(card.center.dx, 0.5));
    expect(retry.center.dx, closeTo(card.center.dx, 0.5));

    backend
      ..fails = false
      ..gate = Completer<void>();
    await tester.tap(find.text('Try again'));
    await tester.pump();
    await tester.pump();

    expect(backend.fetches, 2);
    expect(find.byType(CircleErrorCard), findsOneWidget);
    expect(
      tester.widget<KalloButton>(find.byType(KalloButton)).loading,
      isTrue,
    );
    expect(find.byType(FriendListSkeleton), findsNothing);

    backend.gate!.complete();
    await tester.pumpAndSettle();
    expect(find.byType(CircleErrorCard), findsNothing);
    expect(find.byType(FriendRow), findsOneWidget);
  });
}
