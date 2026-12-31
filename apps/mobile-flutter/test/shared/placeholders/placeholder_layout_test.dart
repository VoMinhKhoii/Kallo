import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:kallo_mobile/features/circle/widgets/states/circle_skeleton.dart';
import 'package:kallo_mobile/features/dashboard/widgets/chrome/week_day_cell.dart';
import 'package:kallo_mobile/features/dashboard/widgets/states/card_skeletons.dart';
import 'package:kallo_mobile/features/logging/data/handoff_slots.dart';
import 'package:kallo_mobile/features/logging/screens/logging_screen.dart';
import 'package:kallo_mobile/features/logging/widgets/feed/placeholder/loading_skeletons.dart';
import 'package:kallo_mobile/features/nutrition/widgets/states/nutrition_skeleton.dart';
import 'package:kallo_mobile/shared/widgets/feedback/bones/meal_bone.dart';
import 'package:kallo_mobile/shared/widgets/gauge/rounded_gauge_arc.dart';
import 'package:kallo_mobile/shared/widgets/list/grouped_list_card.dart';
import 'package:kallo_mobile/shared/widgets/nutrition/meal_block.dart';
import 'package:kallo_mobile/shell/nav/nav_actions.dart';

import '../../features/circle/circle_feed_test_support.dart';
import '../../shell/poses/harness/fixture_api.dart';
import '../../shell/poses/harness/fixtures.dart';
import '../../shell/poses/harness/pose_harness.dart';
import '../../shell/poses/harness/poses.dart';

typedef Marks = List<Rect> Function(WidgetTester tester);

List<Rect> _rects(WidgetTester tester, Finder finder) => [
  for (var i = 0; i < finder.evaluate().length; i++)
    tester.getRect(finder.at(i)),
];

List<Rect> _arcs(WidgetTester tester) =>
    _rects(tester, find.byType(RoundedGaugeArc));

Future<({List<Rect> placeholder, List<Rect> real})> _open(
  WidgetTester tester, {
  required Pose pose,
  required String route,
  required String waitsFor,
  required Type skeleton,
  required Marks placeholder,
  required Marks real,
}) async {
  final fixtures = PoseFixtures();
  final respond = fixtureApi(fixtures).handler;
  List<Rect>? before;
  final api = FakeApiClient((request) async {
    if (Uri.parse(request.path).path == waitsFor) {
      Timer(const Duration(milliseconds: 1000), () {
        if (find.byType(skeleton).evaluate().isEmpty) return;
        before ??= placeholder(tester);
      });
      await Future<void>.delayed(const Duration(milliseconds: 1500));
    }
    return respond(request);
  });
  final pushed = route == '/logging';
  final dispose = await bootPose(
    tester,
    pose,
    pushed ? '/dashboard' : route,
    apiOverride: api,
  );
  if (pushed) {
    final shell = tester.element(find.byType(Navigator).last);
    ProviderScope.containerOf(
      shell,
    ).read(pendingLoggingDayProvider.notifier).state = fixtures.date(1);
    openLogging(GoRouter.of(shell));
    for (var i = 0; i < 30; i++) {
      await tester.pump(const Duration(milliseconds: 100));
    }
    await tester.pumpAndSettle();
  }
  expect(before, isNotNull, reason: 'the placeholder never showed');
  final after = real(tester);
  await tester.pump(const Duration(seconds: 2));
  await dispose();
  return (placeholder: before!, real: after);
}

void _expectSame(List<Rect> placeholder, List<Rect> real) {
  final shown = real.length;
  expect(placeholder.length, greaterThanOrEqualTo(shown));
  for (var i = 0; i < shown; i++) {
    expect(
      placeholder[i],
      rectMoreOrLessEquals(real[i], epsilon: 1),
      reason: 'mark $i',
    );
  }
}

void main() {
  setUpAll(initializePoseHarness);

  for (final pose in [phone, innerLandscape, outerLandscape]) {
    testWidgets('Home waits in its own shape (${pose.name})', (tester) async {
      final seen = await _open(
        tester,
        pose: pose,
        route: '/dashboard',
        waitsFor: '/api/v1/dashboard',
        skeleton: DashboardSkeleton,
        placeholder:
            (tester) => [
              ..._rects(tester, find.byType(WeekDayCell)),
              ..._arcs(tester),
              tester.getRect(find.byType(MealBone).first).topLeft &
                  const Size(1, 1),
            ],
        real:
            (tester) => [
              ..._rects(tester, find.byType(WeekDayCell)),
              ..._arcs(tester),
              tester.getRect(find.byType(MealBlock).first).topLeft &
                  const Size(1, 1),
            ],
      );
      expect(seen.real, hasLength(12));
      _expectSame(seen.placeholder, seen.real);
    });
  }

  for (final pose in [phone, innerLandscape]) {
    testWidgets('Log waits in its own shape (${pose.name})', (tester) async {
      final seen = await _open(
        tester,
        pose: pose,
        route: '/logging',
        waitsFor: '/api/v1/logging/day',
        skeleton: LoggingDaySkeleton,
        placeholder:
            (tester) => [
              ..._rects(
                tester,
                find.descendant(
                  of: find.byType(MacroSummarySkeleton),
                  matching: find.byType(RoundedGaugeArc),
                ),
              ),
              ..._rects(tester, find.byType(MealBone)),
            ],
        real:
            (tester) =>
                [
                  for (final type in [RoundedGaugeArc, MealBlock])
                    ..._rects(
                      tester,
                      find.descendant(
                        of: find.byType(LoggingScreen),
                        matching: find.byType(type),
                      ),
                    ),
                ].take(6).toList(),
      );
      expect(seen.real, hasLength(6));
      _expectSame(seen.placeholder, seen.real);
    });
  }

  testWidgets('Nutrition waits in its own shape', (tester) async {
    Rect card(WidgetTester tester) =>
        tester.getRect(find.text('Protein').first).topLeft & const Size(1, 1);
    final seen = await _open(
      tester,
      pose: phone,
      route: '/nutrition',
      waitsFor: '/api/v1/nutrition/overview',
      skeleton: NutritionSkeleton,
      placeholder: (tester) => [card(tester)],
      real: (tester) => [card(tester)],
    );
    _expectSame(seen.placeholder, seen.real);
  });

  testWidgets('Circle waits in its own shape', (tester) async {
    Rect top(WidgetTester tester, Finder finder) =>
        tester.getRect(finder.first).topLeft & const Size(1, 1);
    final seen = await _open(
      tester,
      pose: phone,
      route: '/circle',
      waitsFor: '/api/v1/groups/friends/feed',
      skeleton: CircleWallSkeleton,
      placeholder:
          (tester) => [
            top(tester, find.byType(GroupedListCard)),
            top(tester, find.byType(MealBone)),
          ],
      real:
          (tester) => [
            top(tester, find.byType(GroupedListCard)),
            top(tester, find.byType(MealBlock)),
          ],
    );
    _expectSame(seen.placeholder, seen.real);
  });
}
