import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:kallo_mobile/features/logging/data/handoff_slots.dart';
import 'package:kallo_mobile/features/logging/screens/logging_screen.dart';
import 'package:kallo_mobile/features/logging/widgets/feed/summary/macro_summary.dart';
import 'package:kallo_mobile/features/logging/widgets/persisted/persisted_meal_card.dart';
import 'package:kallo_mobile/features/logging/widgets/timeline/timeline_chip.dart';
import 'package:kallo_mobile/shared/widgets/brand/kallo_mark.dart';
import 'package:kallo_mobile/shared/widgets/feedback/skeleton.dart';
import 'package:kallo_mobile/shared/widgets/gauge/calorie_dial.dart';
import 'package:kallo_mobile/shared/widgets/gauge/rounded_gauge_arc.dart';
import 'package:kallo_mobile/shell/nav/nav_actions.dart';

import '../../../shell/poses/harness/fixture_api.dart';
import '../../../shell/poses/harness/fixtures.dart';
import '../../circle/circle_feed_test_support.dart';

const kFrame = Duration(milliseconds: 16);

const kEmptyDay = {
  'persistedMeals': <dynamic>[],
  'pendingConfirmations': <dynamic>[],
};

FakeApiClient slowApi({
  Duration wait = const Duration(milliseconds: 300),
  int? emptyDay,
}) {
  final fixtures = PoseFixtures();
  final base = fixtureApi(fixtures).handler;
  return FakeApiClient((request) async {
    await Future<void>.delayed(wait);
    final answer = await base(request);
    if (emptyDay == null) return answer;
    if (emptyDay == 0 && request.path.startsWith('/api/v1/dashboard?')) {
      return {...answer! as Map<String, dynamic>, 'day': kEmptyDay};
    }
    final empty = request.path.contains('date=${fixtures.date(emptyDay)}');
    return request.path.startsWith('/api/v1/logging/day') && empty
        ? kEmptyDay
        : answer;
  });
}

class Seen {
  const Seen(this.top, this.opacity);

  final double top;
  final double opacity;

  @override
  String toString() =>
      '${top.toStringAsFixed(0)}@${opacity.toStringAsFixed(2)}';
}

class LogFrame {
  const LogFrame({
    required this.at,
    required this.skeleton,
    required this.chip,
    required this.arc,
    this.header,
    this.dial,
    this.card,
    this.mark,
  });

  final int at;
  final bool skeleton;
  final double chip;
  final double? arc;
  final double? header;
  final Seen? dial;
  final Seen? card;
  final Seen? mark;

  @override
  String toString() =>
      '${at}ms skeleton=$skeleton dial=$dial card=$card mark=$mark';
}

double? logArc(WidgetTester tester) {
  final arcs = find.descendant(
    of: find.descendant(
      of: find.byType(LoggingScreen),
      matching: find.byType(RoundedGaugeArc),
    ),
    matching: find.byType(CustomPaint),
  );
  if (arcs.evaluate().isEmpty) return null;
  final dynamic painter = tester.widget<CustomPaint>(arcs.first).painter;
  return (painter as dynamic).progress as double;
}

Seen? _see(WidgetTester tester, Type type) {
  final screen = find.byType(LoggingScreen);
  final found = find.descendant(of: screen, matching: find.byType(type));
  if (screen.evaluate().isEmpty || found.evaluate().isEmpty) return null;
  final element = found.evaluate().first;
  var opacity = 1.0;
  element.visitAncestorElements((ancestor) {
    final widget = ancestor.widget;
    if (widget is LoggingScreen) return false;
    if (widget is Opacity) opacity *= widget.opacity;
    if (widget is FadeTransition) opacity *= widget.opacity.value;
    return true;
  });
  return Seen(
    tester.getTopLeft(found.first).dy - tester.getTopLeft(screen).dy,
    opacity,
  );
}

bool logMarked(WidgetTester tester) {
  final marks = find.descendant(
    of: find.descendant(
      of: find.byType(LoggingScreen),
      matching: find.byType(SkeletonPulse),
    ),
    matching: find.byType(AnimatedOpacity),
  );
  return tester.widgetList<AnimatedOpacity>(marks).any((m) => m.opacity > 0);
}

Future<List<LogFrame>> openLogAndRecord(
  WidgetTester tester, {
  int frames = 90,
  String? day,
}) async {
  final shell = tester.element(find.byType(Navigator).last);
  if (day != null) {
    ProviderScope.containerOf(shell)
        .read(pendingLoggingDayProvider.notifier)
        .state = day;
  }
  openLogging(GoRouter.of(shell));
  await tester.pump();
  final seen = <LogFrame>[];
  for (var i = 0; i < frames; i++) {
    final screen = find.byType(LoggingScreen);
    if (screen.evaluate().isNotEmpty) {
      seen.add(
        LogFrame(
          at: i * kFrame.inMilliseconds,
          skeleton: logMarked(tester),
          chip: tester.getSize(find.byType(TimelineChip)).width,
          arc: logArc(tester),
          header:
              find.byType(MacroSummary).evaluate().isEmpty
                  ? null
                  : tester.getSize(find.byType(MacroSummary)).height,
          dial: _see(tester, CalorieDial),
          card: _see(tester, PersistedMealCard),
          mark: _see(tester, KalloMark),
        ),
      );
    }
    await tester.pump(kFrame);
  }
  return seen;
}

String fixtureDay(int daysAgo) => PoseFixtures().date(daysAgo);
