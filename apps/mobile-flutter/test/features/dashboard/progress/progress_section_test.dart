import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/features/dashboard/data/weight_history_provider.dart';
import 'package:kallo_mobile/features/dashboard/logic/progress/progress_history.dart';
import 'package:kallo_mobile/features/dashboard/logic/progress/square_grid.dart';
import 'package:kallo_mobile/features/dashboard/widgets/progress/days/day_squares.dart';
import 'package:kallo_mobile/features/dashboard/widgets/progress/days/progress_legend.dart';
import 'package:kallo_mobile/features/dashboard/widgets/progress/page/progress_page.dart';
import 'package:kallo_mobile/features/dashboard/widgets/progress/weight/weight_card.dart';
import 'package:kallo_mobile/features/dashboard/widgets/progress/weight/weight_plot.dart';
import 'package:kallo_mobile/models/http/api_error.dart';
import 'package:kallo_mobile/models/profile/weight.dart';
import 'package:kallo_mobile/theme/kallo_colors.dart';

import 'progress_fixtures.dart';
import 'progress_harness.dart';

Offset squareAt(WidgetTester tester, DateTime day) {
  final squares = find.byType(DaySquares);
  final SquareGrid grid = tester.widget<DaySquares>(squares).grid;
  return tester.getBottomLeft(squares) -
      Offset(0, grid.height) +
      grid.rectOf(day).center;
}

Finder dayCell(String label) => find.bySemanticsLabel(RegExp('^$label'));

Future<void> openNinetyDays(WidgetTester tester) async {
  await tester.tap(find.text('90 days'));
  await tester.pumpAndSettle();
}

Future<void> confirmDay(WidgetTester tester) async {
  await tester.tap(find.text("That's everything I ate"));
  await tester.pumpAndSettle();
  await tester.tap(find.text("That's everything I ate").last);
  await tester.pumpAndSettle();
}

const _phones = TargetPlatformVariant({
  TargetPlatform.iOS,
  TargetPlatform.android,
});

void main() {
  setUpAll(initializeProgressTests);

  testWidgets('one switch drives both cards', (tester) async {
    await pumpProgress(tester);
    expect(find.text('Dec 2026'), findsOneWidget);
    expect(find.text('19'), findsNWidgets(2));
    expect(find.text('days on target'), findsOneWidget);
    expect(find.text('68.3'), findsOneWidget);

    await openNinetyDays(tester);
    expect(find.text('Sep 25 – Dec 23'), findsOneWidget);
    expect(find.text('53'), findsOneWidget);
    expect(find.byType(DaySquares), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('a swipe turns both cards and the date flips halfway', (
    tester,
  ) async {
    await pumpProgress(tester);
    final title = tester.getTopLeft(find.text('Progress'));
    final drag = await tester.startGesture(
      tester.getCenter(find.byType(WeightPlot)),
    );
    await drag.moveBy(const Offset(30, 0));
    await drag.moveBy(const Offset(120, 0));
    await tester.pump();
    expect(find.text('Dec 2026'), findsOneWidget);
    expect(find.byType(WeightPlot), findsNWidgets(2));
    await drag.moveBy(const Offset(90, 0));
    await tester.pump();
    expect(find.text('Nov 2026'), findsOneWidget);
    expect(tester.getTopLeft(find.text('Progress')), title);
    await drag.up();
    await tester.pumpAndSettle();
    expect(find.text('Nov 2026'), findsOneWidget);
    expect(find.byType(WeightPlot), findsOneWidget);
  }, variant: _phones);

  testWidgets('a swipe the system takes for Back settles on the same month', (
    tester,
  ) async {
    await pumpProgress(tester);
    final before = tester.getRect(find.byType(WeightCard));
    final drag = await tester.startGesture(Offset(14, before.center.dy));
    await drag.moveBy(const Offset(30, 0));
    await drag.moveBy(const Offset(50, 0));
    await tester.pump();
    expect(find.byType(WeightPlot), findsNWidgets(2));
    await drag.cancel();
    await tester.pumpAndSettle();
    expect(find.text('Dec 2026'), findsOneWidget);
    expect(tester.getRect(find.byType(WeightCard)), before);
  }, variant: _phones);

  testWidgets('system Back closes the confirm sheet and leaves Home', (
    tester,
  ) async {
    await pumpProgress(tester);
    await tester.tap(find.text('13'));
    await tester.pumpAndSettle();
    await tester.binding.handlePopRoute();
    await tester.pumpAndSettle();
    expect(find.text("That's everything I ate"), findsNothing);
    expect(find.text('Dec 2026'), findsOneWidget);
  });

  testWidgets('a vertical drag on the cards scrolls the page', (tester) async {
    await pumpProgress(tester);
    final before = tester.getTopLeft(find.text('Progress')).dy;
    await tester.drag(find.byType(WeightPlot), const Offset(0, -150));
    await tester.pumpAndSettle();
    expect(tester.getTopLeft(find.text('Progress')).dy, lessThan(before - 80));
    expect(find.text('Dec 2026'), findsOneWidget);
  }, variant: _phones);

  testWidgets('the chevrons stop where the records stop', (tester) async {
    await pumpProgress(tester);
    final earlier = find.bySemanticsLabel('Previous month');
    final later = find.bySemanticsLabel('Next month');
    await tester.tap(later);
    await tester.pumpAndSettle();
    expect(find.text('Dec 2026'), findsOneWidget);
    for (final month in ['Nov 2026', 'Oct 2026', 'Sep 2026', 'Sep 2026']) {
      await tester.tap(earlier);
      await tester.pumpAndSettle();
      expect(find.text(month), findsOneWidget);
    }
    await tester.fling(find.byType(WeightPlot), const Offset(300, 0), 1200);
    await tester.pumpAndSettle();
    expect(find.text('Sep 2026'), findsOneWidget);
    await tester.tap(later);
    await tester.pumpAndSettle();
    expect(find.text('Oct 2026'), findsOneWidget);
  }, variant: _phones);

  testWidgets('tapping a day reads it in both cards, and a second tap clears', (
    tester,
  ) async {
    await pumpProgress(tester);
    final height = tester.getSize(find.byType(WeightCard)).height;
    await tester.tap(find.text('15').last);
    await tester.pumpAndSettle();
    expect(find.text('Tuesday, December 15'), findsNWidgets(2));
    expect(find.text('kcal'), findsOneWidget);
    expect(find.text('69.3'), findsOneWidget);
    expect(find.text('days on target'), findsNothing);
    expect(tester.getSize(find.byType(WeightCard)).height, height);

    await tester.tap(find.text('15').last);
    await tester.pumpAndSettle();
    expect(find.text('days on target'), findsOneWidget);
  });

  testWidgets('a confirmed Under day reads its numbers', (tester) async {
    await pumpProgress(tester);
    await tester.tap(find.text('12'));
    await tester.pumpAndSettle();
    expect(find.text('Saturday, December 12'), findsNWidgets(2));
    expect(find.text("That's everything I ate"), findsNothing);
  });

  testWidgets('tapping the weight line reads the nearest weigh-in', (
    tester,
  ) async {
    await pumpProgress(tester);
    final plot = tester.getRect(find.byType(WeightPlot));
    await tester.tapAt(Offset(plot.left + 33 + 14 / 30 * 305, plot.center.dy));
    await tester.pumpAndSettle();
    expect(find.text('Tuesday, December 15'), findsNWidgets(2));
  });

  testWidgets('a waiting day opens its own sheet and stops there', (
    tester,
  ) async {
    final api = MarkingApi();
    await pumpProgress(tester, api: api);
    await tester.tap(find.text('13'));
    await tester.pumpAndSettle();
    expect(find.text('Sunday, December 13'), findsOneWidget);
    await confirmDay(tester);
    expect(api.marked, ['2026-12-13']);
    expect(find.text("That's everything I ate"), findsNothing);
    expect(find.text('Dec 2026'), findsOneWidget);
  });

  testWidgets('a waiting square opens its own sheet, and closing ends it', (
    tester,
  ) async {
    await pumpProgress(tester);
    await openNinetyDays(tester);
    await tester.tapAt(squareAt(tester, DateTime.utc(2026, 11, 22)));
    await tester.pumpAndSettle();
    expect(find.text('Sunday, November 22'), findsOneWidget);
    await tester.tapAt(const Offset(10, 10));
    await tester.pumpAndSettle();
    expect(find.text("That's everything I ate"), findsNothing);
    expect(find.text('53'), findsOneWidget);
  });

  testWidgets('the row walks through every waiting day', (tester) async {
    final api = MarkingApi();
    await pumpProgress(tester, api: api);
    await openNinetyDays(tester);
    await tester.tap(find.text('2 days to confirm'));
    await tester.pumpAndSettle();
    expect(find.text('Sunday, December 13'), findsOneWidget);
    await confirmDay(tester);
    expect(find.text('Sunday, November 22'), findsOneWidget);
    await confirmDay(tester);
    expect(find.text("That's everything I ate"), findsNothing);
    expect(api.marked, ['2026-12-13', '2026-11-22']);
  });

  testWidgets('each month asks about its own days, at one page height', (
    tester,
  ) async {
    await pumpProgress(tester);
    final height = tester.getSize(find.byType(PageView)).height;
    expect(find.text('1 day to confirm'), findsOneWidget);

    await tester.tap(find.bySemanticsLabel('Previous month'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('1 day to confirm'));
    await tester.pumpAndSettle();
    expect(find.text('Sunday, November 22'), findsOneWidget);
    await tester.tap(find.bySemanticsLabel('Close'));
    await tester.pumpAndSettle();

    await tester.tap(find.bySemanticsLabel('Previous month'));
    await tester.pumpAndSettle();
    expect(find.text('Oct 2026'), findsOneWidget);
    expect(find.textContaining('to confirm'), findsNothing);
    expect(tester.getSize(find.byType(PageView)).height, height);
  });

  testWidgets('a mark that lands as the sheet leaves turns no page', (
    tester,
  ) async {
    final api = MarkingApi()..gate = Completer<void>();
    await pumpProgress(tester, api: api);
    await tester.tap(find.text('1 day to confirm'));
    await tester.pumpAndSettle();
    await tester.tap(find.text("That's everything I ate"));
    await tester.pumpAndSettle();
    await tester.tap(find.text("That's everything I ate").last);
    await tester.pump(const Duration(milliseconds: 400));
    await tester.tapAt(const Offset(10, 10));
    await tester.pump(const Duration(milliseconds: 50));
    api.gate!.complete();
    await tester.pumpAndSettle();
    expect(api.marked, ['2026-12-13']);
    expect(find.text("That's everything I ate"), findsNothing);
    expect(find.text('Dec 2026'), findsOneWidget);
  });

  testWidgets('a swipe that starts on a waiting day never opens its sheet', (
    tester,
  ) async {
    await pumpProgress(tester);
    await tester.drag(find.text('13'), const Offset(300, 0));
    await tester.pumpAndSettle();
    expect(find.text("That's everything I ate"), findsNothing);
    expect(find.text('Nov 2026'), findsOneWidget);

    await tester.tap(find.bySemanticsLabel('Next month'));
    await tester.pumpAndSettle();
    await openNinetyDays(tester);
    await tester.dragFrom(
      squareAt(tester, DateTime.utc(2026, 12, 13)),
      const Offset(-120, 0),
    );
    await tester.pumpAndSettle();
    expect(find.text("That's everything I ate"), findsNothing);
  }, variant: _phones);

  testWidgets('only a waiting day says it needs confirming', (tester) async {
    final semantics = tester.ensureSemantics();
    await pumpProgress(tester);
    expect(
      find.bySemanticsLabel(
        'Sunday, December 13, Under, 800 kcal, needs confirming',
      ),
      findsOneWidget,
    );
    expect(dayCell('Saturday, December 12, Under'), findsOneWidget);
    expect(dayCell('Saturday, December 12.*needs confirming'), findsNothing);
    expect(find.bySemanticsLabel(RegExp('Down 0.8 kg')), findsOneWidget);

    await openNinetyDays(tester);
    expect(
      find.semantics.byLabel(
        'Sunday, November 22, Under, 800 kcal, needs confirming',
      ),
      findsOne,
    );
    semantics.dispose();
  });

  testWidgets('the row leaves when nothing waits', (tester) async {
    await pumpProgress(
      tester,
      heatmap: heatmapOf([for (final w in tidyWeeks) w.replaceAll('p', 'l')]),
    );
    expect(find.textContaining('to confirm'), findsNothing);
    expect(tester.takeException(), isNull);
  });

  testWidgets('a legend key counts and lights its own days', (tester) async {
    await pumpProgress(tester);
    await tester.tap(find.text('Under'));
    await tester.pumpAndSettle();
    expect(find.text('days under target'), findsOneWidget);
    expect(
      tester.widget<ProgressLegend>(find.byType(ProgressLegend)).group,
      isNotNull,
    );
    await tester.tap(find.text('Under'));
    await tester.pumpAndSettle();
    expect(find.text('days on target'), findsOneWidget);
  });

  testWidgets('the change takes the colour of the goal', (tester) async {
    Color colorOf() => tester.widget<Text>(find.text('0.8 kg')).style!.color!;
    await pumpProgress(tester);
    expect(colorOf(), KalloColors.trendGood);
    await tester.pumpWidget(const SizedBox());
    await pumpProgress(tester, goal: WeightGoalDirection.up);
    expect(colorOf(), KalloColors.trendBad);
  });

  testWidgets('90 days waits for its weights, the month does not', (
    tester,
  ) async {
    final reply = Completer<WeightSummaryData>();
    await pumpProgress(
      tester,
      history: () => reply.future,
      archive: () => Completer<ProgressArchive>().future,
    );
    expect(find.text('68.3'), findsOneWidget);
    await tester.tap(find.text('90 days'));
    for (var i = 0; i < 10; i++) {
      await tester.pump(const Duration(milliseconds: 100));
    }
    expect(find.byType(WeightCardPlaceholder), findsOneWidget);
    expect(find.text('53'), findsOneWidget);
    final height = tester.getSize(find.byType(WeightCard)).height;
    reply.complete(weightsOf(noisyWeights, recent: false));
    await tester.pumpAndSettle();
    expect(find.byType(WeightCardPlaceholder), findsNothing);
    expect(find.text('68.3'), findsOneWidget);
    expect(tester.getSize(find.byType(WeightCard)).height, height);
  });

  testWidgets('the change waits for the weigh-in before the month', (
    tester,
  ) async {
    final reply = Completer<WeightSummaryData>();
    await pumpProgress(
      tester,
      weights: const [
        (date: '2026-12-05', kg: 69.4),
        (date: '2026-12-20', kg: 68.8),
      ],
      history: () => reply.future,
    );
    expect(find.text('68.8'), findsOneWidget);
    expect(find.textContaining(' kg'), findsNothing);
    reply.complete(
      weightsOf(const [(date: '2026-11-20', kg: 70.4)], recent: false),
    );
    await tester.pumpAndSettle();
    expect(find.text('1.6 kg'), findsOneWidget);
  });

  testWidgets('a failed read never guesses the change', (tester) async {
    await pumpProgress(
      tester,
      weights: const [
        (date: '2026-12-05', kg: 69),
        (date: '2026-12-20', kg: 68),
      ],
      history: () async => throw StateError('offline'),
    );
    expect(find.text('68.0'), findsOneWidget);
    expect(find.textContaining(' kg'), findsNothing);
  });

  testWidgets('weights kept from before access was lost are not shown', (
    tester,
  ) async {
    var reads = 0;
    await pumpProgress(
      tester,
      archive: () async => throw ApiError('FORBIDDEN', 403, false, 'no access'),
      history: () async {
        if (reads++ == 0) return weightsOf(noisyWeights, recent: false);
        throw ApiError('FORBIDDEN', 403, false, 'no access');
      },
    );
    await openNinetyDays(tester);
    expect(find.text('68.3'), findsOneWidget);
    ProviderScope.containerOf(
      tester.element(find.byType(WeightCard)),
    ).invalidate(weightHistoryProvider);
    await tester.pumpAndSettle();
    expect(find.text('68.3'), findsNothing);
    expect(find.textContaining('weight trend did not load'), findsOneWidget);
  });

  testWidgets('the year of weights stands in for the 90 days that failed', (
    tester,
  ) async {
    await pumpProgress(
      tester,
      history: () async => throw StateError('offline'),
    );
    await openNinetyDays(tester);
    expect(find.text('68.3'), findsOneWidget);
    expect(find.text('Try again'), findsNothing);
  });

  testWidgets('weights that did not load say so and retry alone', (
    tester,
  ) async {
    var reads = 0;
    await pumpProgress(
      tester,
      archive: () async => throw StateError('offline'),
      history: () async {
        if (reads++ == 0) throw StateError('offline');
        return weightsOf(noisyWeights, recent: false);
      },
    );
    await openNinetyDays(tester);
    expect(find.textContaining('weight trend did not load'), findsOneWidget);
    expect(find.text('53'), findsOneWidget);
    await tester.tap(find.text('Try again'));
    await tester.pumpAndSettle();
    expect(find.text('68.3'), findsOneWidget);
  });

  testWidgets('a new account has a month and nowhere to page', (tester) async {
    await pumpProgress(
      tester,
      heatmap: heatmapOf([
        '    ---',
        for (var i = 0; i < 12; i++) '-------',
        '---....',
      ]),
      weights: const [],
    );
    expect(find.text('0'), findsOneWidget);
    expect(find.text('–'), findsOneWidget);
    expect(
      find.bySemanticsLabel(RegExp('Log your first weight')),
      findsOneWidget,
    );
    await tester.tap(find.bySemanticsLabel('Previous month'));
    await tester.pumpAndSettle();
    expect(find.text('Dec 2026'), findsOneWidget);
  });

  testWidgets('a last weight from months ago is not called a first one', (
    tester,
  ) async {
    await pumpProgress(tester, weights: const [(date: '2026-10-15', kg: 72)]);
    expect(find.text('72.0'), findsOneWidget);
    expect(
      find.bySemanticsLabel(RegExp('Log your first weight')),
      findsNothing,
    );
  });

  testWidgets('Reduce Motion turns the page without travel', (tester) async {
    await pumpProgress(tester, reduceMotion: true);
    await tester.tap(find.bySemanticsLabel('Previous month'));
    await tester.pump();
    await tester.pump();
    expect(find.text('Nov 2026'), findsOneWidget);
    expect(find.byType(WeightPlot), findsOneWidget);
  });

  for (final (name, size, scale, locale) in [
    ('a 320pt phone', const Size(320, 700), 1.0, 'en'),
    ('a 320pt phone in Vietnamese', const Size(320, 700), 1.0, 'vi'),
    ('a wide pane', const Size(584, 900), 1.0, 'en'),
    ('1.3x text', const Size(402, 800), 1.3, 'vi'),
    ('the largest text', const Size(320, 1200), 3.1, 'vi'),
  ]) {
    testWidgets('both views fit $name', (tester) async {
      await pumpProgress(
        tester,
        size: size,
        textScale: scale,
        locale: Locale(locale),
        heatmap: heatmapOf(messyWeeks),
        weights: [for (final w in noisyWeights) (date: w.date, kg: w.kg + 60)],
      );
      await tester.tap(find.text('5'));
      await tester.pumpAndSettle();
      expect(tester.takeException(), isNull);
      expect(
        tester.getSize(find.byType(ProgressPage)).height,
        closeTo(tester.getSize(find.byType(PageView)).height, 0.01),
      );
      await tester.tap(find.textContaining('90'));
      await tester.pumpAndSettle();
      expect(tester.takeException(), isNull);
      expect(
        tester.getSize(find.byType(ProgressPage)).height,
        closeTo(tester.getSize(find.byType(PageView)).height, 0.01),
      );
      final grid = tester.widget<DaySquares>(find.byType(DaySquares)).grid;
      expect(
        grid.rectOf(DateTime.utc(2026, 12, 23)).right,
        closeTo(grid.width, 0.01),
      );
    });
  }
}
