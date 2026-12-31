import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:kallo_mobile/features/logging/screens/logging_screen.dart';
import 'package:kallo_mobile/features/logging/widgets/feed/summary/macro_bar_rows.dart';
import 'package:kallo_mobile/shell/nav/nav_actions.dart';

import '../../../shell/poses/harness/pose_harness.dart';
import '../../../shell/poses/harness/poses.dart';
import '../../circle/circle_feed_test_support.dart';
import 'log_opening_recorder.dart';

Future<void> _closeLog(WidgetTester tester) async {
  Navigator.of(tester.element(find.byType(LoggingScreen))).pop();
  await tester.pumpAndSettle();
  expect(find.byType(LoggingScreen), findsNothing);
}

void _expectStill(List<LogFrame> frames, Seen? Function(LogFrame) part) {
  expect(frames, isNotEmpty);
  expect(frames.where((f) => f.skeleton), isEmpty);
  final first = part(frames.first);
  expect(first, isNotNull, reason: 'on the page before it slides in');
  expect(frames.map((f) => f.chip).toSet(), hasLength(1), reason: 'date chip');
  for (final frame in frames) {
    expect(part(frame)!.opacity, 1, reason: '$frame');
    expect(part(frame)!.top, closeTo(first!.top, 1.5), reason: '$frame');
  }
}

void _expectFillsOnceLanded(List<LogFrame> frames) {
  final fills = [for (final f in frames) f.arc!];
  final started = frames.firstWhere((f) => f.arc! > 0).at;
  expect(started, inInclusiveRange(280, 400));
  expect(fills, orderedEquals([...fills]..sort()));
  expect(fills.last, greaterThan(0.5));
}

int _dayRequests(FakeApiClient api, String date) =>
    api.requests
        .where((r) => r.path.startsWith('/api/v1/logging/day?date=$date'))
        .length;

void main() {
  setUpAll(initializePoseHarness);

  testWidgets(
    'Log opens on the day Home holds, and the dials fill once it lands',
    (tester) async {
      final dispose = await bootPose(
        tester,
        phone,
        '/dashboard',
        apiOverride: slowApi(),
      );

      for (var visit = 0; visit < 2; visit++) {
        final frames = await openLogAndRecord(tester);
        _expectStill(frames, (f) => f.dial);
        _expectStill(frames, (f) => f.card);
        _expectFillsOnceLanded(frames);
        await _closeLog(tester);
      }
      await dispose();
    },
  );

  testWidgets('the macro bars on a short window wait for the page too', (
    tester,
  ) async {
    final dispose = await bootPose(
      tester,
      phoneLandscape,
      '/dashboard',
      apiOverride: slowApi(),
    );
    openLogging(GoRouter.of(tester.element(find.byType(Navigator).last)));
    await tester.pump();
    final fills = <(int, double)>[];
    for (var at = 0; at < 1400; at += kFrame.inMilliseconds) {
      final bars = find.descendant(
        of: find.byType(MacroBarRows),
        matching: find.byType(FractionallySizedBox),
      );
      if (bars.evaluate().isNotEmpty) {
        final bar = tester.widget<FractionallySizedBox>(bars.first);
        fills.add((at, bar.widthFactor!));
      }
      await tester.pump(kFrame);
    }
    expect(fills.firstWhere((f) => f.$2 > 0).$1, inInclusiveRange(280, 400));
    expect(fills.last.$2, greaterThan(0.5));
    await _closeLog(tester);
    await dispose();
  });

  testWidgets('an empty day opens still too', (tester) async {
    final dispose = await bootPose(
      tester,
      phone,
      '/dashboard',
      apiOverride: slowApi(emptyDay: 0),
    );

    final frames = await openLogAndRecord(tester);
    _expectStill(frames, (f) => f.dial);
    _expectStill(frames, (f) => f.mark);
    await _closeLog(tester);
    await dispose();
  });

  testWidgets('the held day is checked against the server once', (
    tester,
  ) async {
    final api = slowApi();
    final dispose = await bootPose(
      tester,
      phone,
      '/dashboard',
      apiOverride: api,
    );
    final today = fixtureDay(0);
    expect(_dayRequests(api, today), 0);

    await openLogAndRecord(tester, frames: 30);
    expect(_dayRequests(api, today), 0, reason: 'not while the page slides');
    await tester.pump(const Duration(seconds: 1));
    expect(_dayRequests(api, today), 1);

    await _closeLog(tester);
    await openLogAndRecord(tester);
    expect(_dayRequests(api, today), 1);
    await _closeLog(tester);
    await dispose();
  });

  void expectFixedLayout(List<LogFrame> frames) {
    expect(
      frames.map((f) => f.header).toSet(),
      hasLength(1),
      reason: 'the header kept its height, so the feed under it never moved',
    );
    final cards = [for (final f in frames) f.card].nonNulls.toList();
    expect(cards.map((c) => c.top).toSet(), hasLength(1));
    expect(cards.every((c) => c.opacity == 1), isTrue);
  }

  testWidgets('a day nobody holds opens without a grey mark when it is quick', (
    tester,
  ) async {
    final dispose = await bootPose(
      tester,
      phone,
      '/dashboard',
      apiOverride: slowApi(),
    );

    final frames = await openLogAndRecord(tester, day: fixtureDay(2));
    expect(frames.first.card, isNull);
    expect(frames.where((f) => f.skeleton), isEmpty);
    expectFixedLayout(frames);
    await _closeLog(tester);
    await dispose();
  });

  testWidgets('a slow day waits as its placeholder, then dissolves in', (
    tester,
  ) async {
    final dispose = await bootPose(
      tester,
      phone,
      '/dashboard',
      apiOverride: slowApi(wait: const Duration(milliseconds: 900)),
    );

    final frames = await openLogAndRecord(tester, day: fixtureDay(2));
    final marked = [
      for (final f in frames)
        if (f.skeleton) f.at,
    ];
    expect(marked.first, inInclusiveRange(380, 440));
    expect(marked.last, inInclusiveRange(1000, 1200));
    expect(frames.last.skeleton, isFalse);
    expect(
      frames.where((f) => f.skeleton && f.card != null),
      isNotEmpty,
      reason: 'the placeholder fades out over the card',
    );
    expectFixedLayout(frames);
    await _closeLog(tester);
    await dispose();
  });
}
