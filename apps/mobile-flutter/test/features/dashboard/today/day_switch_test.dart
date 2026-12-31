import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/features/dashboard/widgets/chrome/week_day_cell.dart';
import 'package:kallo_mobile/features/dashboard/widgets/states/card_skeletons.dart';
import 'package:kallo_mobile/features/dashboard/widgets/today/today_dials.dart';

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

Future<void> _pump(WidgetTester tester, int ms) async {
  for (var i = 0; i < ms ~/ _frame.inMilliseconds; i++) {
    await tester.pump(_frame);
  }
}

void main() {
  setUpAll(initializePoseHarness);

  testWidgets('today stays until a quick day is here, then slides', (
    tester,
  ) async {
    final dispose = await bootPose(
      tester,
      phone,
      '/dashboard',
      apiOverride: _days(wait: const Duration(milliseconds: 200)),
    );
    await tester.tap(_cell(1));
    await tester.pump();
    expect(tester.widget<WeekDayCell>(_cell(1)).isSelected, isTrue);

    await _pump(tester, 160);
    expect(find.text('Today'), findsOneWidget);
    expect(find.text('Yesterday'), findsNothing);

    for (var i = 0; i < 40; i++) {
      await tester.pump(_frame);
      expect(find.byType(TodayCardSkeleton), findsNothing);
    }
    expect(find.text('Yesterday'), findsOneWidget);
    expect(find.text('Today'), findsNothing);
    await dispose();
  });

  testWidgets('a slow day slides in as its placeholder after 0.4 s', (
    tester,
  ) async {
    final dispose = await bootPose(
      tester,
      phone,
      '/dashboard',
      apiOverride: _days(wait: const Duration(milliseconds: 1500)),
    );
    await tester.tap(_cell(1));
    await _pump(tester, 380);
    expect(find.byType(TodayCardSkeleton), findsNothing);

    await _pump(tester, 400);
    expect(find.byType(TodayCardSkeleton), findsOneWidget);
    expect(find.text('Yesterday'), findsOneWidget);

    await _pump(tester, 1200);
    expect(find.byType(TodayCardSkeleton), findsNothing);
    await dispose();
  });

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

  testWidgets('a swipe while a tapped day loads cancels the tap', (
    tester,
  ) async {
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

    await tester.tap(_cell(2));
    await tester.pump();
    await tester.fling(find.byType(TodayDials), const Offset(300, 0), 3000);
    await _pump(tester, 1500);
    expect(find.text('Yesterday'), findsOneWidget);
    expect(tester.widget<WeekDayCell>(_cell(1)).isSelected, isTrue);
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
