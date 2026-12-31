import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/features/dashboard/widgets/chrome/week_day_cell.dart';
import 'package:kallo_mobile/features/dashboard/widgets/today/today_dials.dart';
import 'package:kallo_mobile/features/dashboard/widgets/today/today_section.dart';
import 'package:kallo_mobile/shared/widgets/gauge/rounded_gauge_arc.dart';

import '../../../shell/poses/harness/fixture_api.dart';
import '../../../shell/poses/harness/fixtures.dart';
import '../../../shell/poses/harness/pose_harness.dart';
import '../../../shell/poses/harness/poses.dart';
import '../../circle/circle_feed_test_support.dart';

const _frame = Duration(milliseconds: 20);

FakeApiClient _days({required Duration wait}) {
  final base = fixtureApi(PoseFixtures()).handler;
  return FakeApiClient((request) async {
    if (request.path.startsWith('/api/v1/logging/day')) {
      await Future<void>.delayed(wait);
    }
    return base(request);
  });
}

Finder _cell(int daysAgo) => find.byWidgetPredicate(
  (widget) =>
      widget is WeekDayCell && widget.date == PoseFixtures().date(daysAgo),
);

double _fill(WidgetTester tester, int daysAgo) {
  final day = PoseFixtures().date(daysAgo);
  final arc = find.descendant(
    of: find.descendant(
      of: find.byWidgetPredicate(
        (widget) => widget is TodaySection && widget.args.date == day,
      ),
      matching: find.byType(RoundedGaugeArc),
    ),
    matching: find.byType(CustomPaint),
  );
  final dynamic painter = tester.widget<CustomPaint>(arc.first).painter;
  return (painter as dynamic).progress as double;
}

Future<void> _pump(WidgetTester tester, int ms) async {
  for (var i = 0; i < ms ~/ _frame.inMilliseconds; i++) {
    await tester.pump(_frame);
  }
}

void main() {
  setUpAll(initializePoseHarness);

  for (final daysAgo in [1, 2]) {
    testWidgets('a tap $daysAgo back turns at once and fills from zero', (
      tester,
    ) async {
      final dispose = await bootPose(
        tester,
        phone,
        '/dashboard',
        apiOverride: _days(wait: const Duration(milliseconds: 200)),
      );
      await tester.tap(_cell(daysAgo));
      await tester.pump();
      await tester.pump(_frame);
      expect(tester.widget<WeekDayCell>(_cell(daysAgo)).isSelected, isTrue);
      expect(_fill(tester, daysAgo), 0);

      final fills = <double>[];
      for (var i = 0; i < 80; i++) {
        await tester.pump(_frame);
        fills.add(_fill(tester, daysAgo));
      }
      expect(fills, orderedEquals([...fills]..sort()));
      expect(fills.toSet().length, greaterThan(20));
      expect(fills.last, greaterThan(0.5));
      await dispose();
    });
  }

  testWidgets('tapping back while a day loads stays on today', (tester) async {
    final dispose = await bootPose(
      tester,
      phone,
      '/dashboard',
      apiOverride: _days(wait: const Duration(milliseconds: 200)),
    );
    await tester.tap(_cell(1));
    await _pump(tester, 100);
    await tester.tap(_cell(0));
    await _pump(tester, 1000);
    expect(find.text('Today'), findsOneWidget);
    expect(tester.widget<WeekDayCell>(_cell(0)).isSelected, isTrue);
    await dispose();
  });

  testWidgets('a second tap during the slide wins over the first', (
    tester,
  ) async {
    final dispose = await bootPose(
      tester,
      phone,
      '/dashboard',
      apiOverride: _days(wait: const Duration(milliseconds: 200)),
    );
    await tester.tap(_cell(1));
    await _pump(tester, 220);
    await tester.tap(_cell(2));
    await _pump(tester, 1500);
    expect(tester.widget<WeekDayCell>(_cell(2)).isSelected, isTrue);
    expect(find.text('Yesterday'), findsNothing);
    await dispose();
  });

  testWidgets('a swipe after a tap takes the mark with it', (tester) async {
    final dispose = await bootPose(
      tester,
      phone,
      '/dashboard',
      apiOverride: _days(wait: const Duration(milliseconds: 350)),
    );
    await tester.tap(_cell(1));
    await _pump(tester, 1500);
    await tester.fling(find.byType(TodayDials), const Offset(-300, 0), 1500);
    await _pump(tester, 800);
    expect(tester.widget<WeekDayCell>(_cell(0)).isSelected, isTrue);
    await dispose();
  });

  testWidgets('a slide stopped by a finger leaves the strip on the card', (
    tester,
  ) async {
    final dispose = await bootPose(
      tester,
      phone,
      '/dashboard',
      apiOverride: _days(wait: const Duration(milliseconds: 100)),
    );
    final today = find.text('Today');
    final rest = tester.getTopLeft(today).dx;
    await tester.tap(_cell(1));
    while (tester.getTopLeft(today).dx == rest) {
      await tester.pump(const Duration(milliseconds: 4));
    }
    final finger = await tester.startGesture(
      tester.getCenter(find.byType(TodayDials).last),
    );
    await tester.pump(_frame);
    await finger.up();
    await _pump(tester, 1000);
    expect(today, findsOneWidget);
    expect(tester.widget<WeekDayCell>(_cell(0)).isSelected, isTrue);

    await tester.tap(_cell(1));
    await _pump(tester, 1000);
    expect(find.text('Yesterday'), findsOneWidget);
    await dispose();
  });
}
