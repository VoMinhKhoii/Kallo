import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/features/dashboard/logic/progress/progress_history.dart';
import 'package:kallo_mobile/features/dashboard/widgets/progress/page/progress_pending_page.dart';
import 'package:kallo_mobile/features/dashboard/widgets/progress/weight/weight_card.dart';
import 'package:kallo_mobile/shared/widgets/feedback/skeleton.dart';

import 'progress_fixtures.dart';
import 'progress_harness.dart';

final _earlierMonth = find.bySemanticsLabel('Previous month');
final _earlierDays = find.bySemanticsLabel('Previous 90 days');

Future<void> _tapTimes(WidgetTester tester, Finder finder, int times) async {
  for (var i = 0; i < times; i++) {
    await tester.tap(finder);
    await _pumpAWhile(tester);
  }
}

Future<void> _pumpAWhile(WidgetTester tester) async {
  for (var i = 0; i < 12; i++) {
    await tester.pump(const Duration(milliseconds: 50));
  }
}

final _lately = heatmapOf([
  '    ---',
  for (var i = 0; i < 10; i++) '-------',
  'ooooooo',
  'ooooooo',
  'oot....',
]);

void main() {
  setUpAll(initializeProgressTests);

  testWidgets('opening Home asks for nothing older until someone goes back', (
    tester,
  ) async {
    var reads = 0;
    await pumpProgress(
      tester,
      archive: () async {
        reads++;
        return archiveFrom('2026-01-01');
      },
    );
    await tester.pump(const Duration(seconds: 10));
    expect(reads, 0);
    await tester.tap(_earlierMonth);
    await tester.pumpAndSettle();
    expect(reads, 1);
    await tester.tap(_earlierMonth);
    await tester.pumpAndSettle();
    expect(reads, 1);
  });

  testWidgets('months go back a year and stop', (tester) async {
    await pumpProgress(tester, archive: () async => archiveFrom('2025-01-01'));
    await _tapTimes(tester, _earlierMonth, 11);
    expect(find.text('Jan 2026'), findsOneWidget);
    await _tapTimes(tester, _earlierMonth, 1);
    expect(find.text('Jan 2026'), findsOneWidget);
    expect(find.text('30'), findsNWidgets(2));
    expect(tester.takeException(), isNull);
  });

  testWidgets('90 days pages back and names the year when it changes', (
    tester,
  ) async {
    await pumpProgress(tester, archive: () async => archiveFrom('2025-01-01'));
    await tester.tap(find.text('90 days'));
    await tester.pumpAndSettle();
    for (final range in [
      'Jun 27 – Sep 24',
      'Mar 29 – Jun 26',
      'Dec 29, 2025 – Mar 28, 2026',
      'Dec 29, 2025 – Mar 28, 2026',
    ]) {
      await tester.tap(_earlierDays);
      await tester.pumpAndSettle();
      expect(find.text(range), findsOneWidget);
    }
    expect(tester.takeException(), isNull);
  });

  testWidgets('a slow answer holds the page still under a skeleton', (
    tester,
  ) async {
    final reply = Completer<ProgressArchive>();
    await pumpProgress(tester, archive: () => reply.future);
    await _tapTimes(tester, _earlierMonth, 3);
    expect(find.text('Sep 2026'), findsOneWidget);
    expect(find.byType(ProgressPendingPage), findsOneWidget);
    expect(find.byType(SkeletonBar), findsNWidgets(3));
    expect(find.byType(SkeletonCircle), findsNWidgets(35));
    final before = tester.getRect(find.byType(PageView));
    expect(
      tester.getSize(find.byType(ProgressPendingPage)).height,
      closeTo(before.height, 0.01),
    );

    reply.complete(archiveFrom('2026-06-20'));
    await tester.pumpAndSettle();
    expect(find.byType(ProgressPendingPage), findsNothing);
    expect(find.text('Sep 2026'), findsOneWidget);
    expect(find.text('days on target'), findsOneWidget);
    expect(tester.getRect(find.byType(PageView)), before);
  });

  testWidgets('a failed answer keeps the months shown and retries', (
    tester,
  ) async {
    var reads = 0;
    await pumpProgress(
      tester,
      archive: () async {
        if (reads++ == 0) throw StateError('offline');
        return archiveFrom('2026-06-20');
      },
    );
    await _tapTimes(tester, _earlierMonth, 2);
    expect(find.text('Oct 2026'), findsOneWidget);
    expect(find.text('Try again'), findsNothing);
    await _tapTimes(tester, _earlierMonth, 1);
    expect(find.text('This didn’t load.'), findsOneWidget);
    expect(find.byType(SkeletonBar), findsNothing);
    await tester.tap(find.text('Try again'));
    await tester.pumpAndSettle();
    expect(reads, 2);
    expect(find.byType(ProgressPendingPage), findsNothing);
    await _tapTimes(tester, _earlierMonth, 3);
    expect(find.text('Jun 2026'), findsOneWidget);
  });

  testWidgets('a page that turns out not to exist gives way', (tester) async {
    final reply = Completer<ProgressArchive>();
    final started = [for (final w in tidyWeeks) w];
    started[0] = '    ---';
    started[1] = '---oooo';
    await pumpProgress(
      tester,
      heatmap: heatmapOf(started),
      weights: const [(date: '2026-12-20', kg: 70)],
      archive: () => reply.future,
    );
    await _tapTimes(tester, _earlierMonth, 3);
    expect(find.text('Sep 2026'), findsOneWidget);
    reply.complete((
      heatmap: heatmapOf(started),
      weights: weightsOf(const [(date: '2026-12-20', kg: 70)], recent: false),
    ));
    await tester.pumpAndSettle();
    expect(find.text('Oct 2026'), findsOneWidget);
    await tester.tap(_earlierMonth);
    await tester.pumpAndSettle();
    expect(find.text('Oct 2026'), findsOneWidget);
    await tester.tap(find.bySemanticsLabel('Next month'));
    await tester.pumpAndSettle();
    expect(find.text('Nov 2026'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('a page that went away while the other view was open is not '
      'where the switch lands', (tester) async {
    final reply = Completer<ProgressArchive>();
    final weeks = [...tidyWeeks];
    weeks[0] = '    ---';
    weeks[1] = '---oooo';
    await pumpProgress(
      tester,
      heatmap: heatmapOf(weeks),
      weights: const [(date: '2026-12-20', kg: 70)],
      archive: () => reply.future,
    );
    await tester.tap(find.text('90 days'));
    await _pumpAWhile(tester);
    await _tapTimes(tester, _earlierDays, 1);
    await tester.tap(find.text('Month'));
    await _pumpAWhile(tester);
    reply.complete((
      heatmap: heatmapOf(weeks),
      weights: weightsOf(const [(date: '2026-12-20', kg: 70)], recent: false),
    ));
    await tester.pumpAndSettle();
    final left = tester.getTopLeft(find.byType(WeightCard)).dx;

    await tester.tap(find.text('90 days'));
    await tester.pump();
    expect(tester.getTopLeft(find.byType(WeightCard)).dx, left);
    await tester.pumpAndSettle();
    expect(find.text('Sep 25 – Dec 23'), findsOneWidget);
  });

  testWidgets('less than a month of history has no way back, then a returning '
      'person gets theirs once Home has settled', (tester) async {
    var reads = 0;
    await pumpProgress(
      tester,
      heatmap: _lately,
      weights: const [],
      archive: () async {
        reads++;
        return archiveFrom('2026-05-02');
      },
    );
    await tester.tap(_earlierMonth);
    await tester.pumpAndSettle();
    expect(find.text('Dec 2026'), findsOneWidget);
    expect(reads, 0);

    final before = tester.getRect(find.byType(PageView));
    await tester.pump(const Duration(seconds: 2));
    await tester.pumpAndSettle();
    expect(reads, 1);
    expect(tester.getRect(find.byType(PageView)), before);
    await tester.tap(_earlierMonth);
    await tester.pumpAndSettle();
    expect(find.text('Nov 2026'), findsOneWidget);
  });

  testWidgets('an older month asks about its own days', (tester) async {
    await pumpProgress(tester, archive: () async => archiveFrom('2026-01-01'));
    await _tapTimes(tester, _earlierMonth, 4);
    expect(find.text('Aug 2026'), findsOneWidget);
    expect(find.textContaining('to confirm'), findsOneWidget);
    await tester.tap(find.text('5'));
    await tester.pumpAndSettle();
    expect(find.text('Wednesday, August 5'), findsOneWidget);
    expect(find.text("That's everything I ate"), findsOneWidget);
  });

  testWidgets('leaving an old month that asks never shortens the page', (
    tester,
  ) async {
    await pumpProgress(
      tester,
      heatmap: _lately,
      weights: const [],
      archive: () async => archiveFrom('2026-05-02'),
    );
    double height() => tester.getSize(find.byType(PageView)).height;
    await tester.pump(const Duration(seconds: 2));
    await tester.pumpAndSettle();
    final short = height();
    await _tapTimes(tester, _earlierMonth, 4);
    expect(find.text('Aug 2026'), findsOneWidget);
    expect(find.text('1 day to confirm'), findsOneWidget);
    final tall = height();
    expect(tall, greaterThan(short));

    for (var i = 0; i < 4; i++) {
      await tester.tap(find.bySemanticsLabel('Next month'));
      await _pumpAWhile(tester);
    }
    expect(find.text('Dec 2026'), findsOneWidget);
    expect(find.textContaining('to confirm'), findsNothing);
    expect(height(), tall);
  });

  testWidgets('a returning person can retry when their older months failed', (
    tester,
  ) async {
    var reads = 0;
    await pumpProgress(
      tester,
      heatmap: _lately,
      weights: const [],
      archive: () async {
        if (reads++ == 0) throw StateError('offline');
        return archiveFrom('2026-05-02');
      },
    );
    await tester.pump(const Duration(seconds: 2));
    await tester.pumpAndSettle();
    await tester.tap(_earlierMonth);
    await tester.pumpAndSettle();
    await tester.tap(find.text('Try again'));
    await tester.pumpAndSettle();
    expect(find.byType(ProgressPendingPage), findsNothing);
    expect(find.text('Nov 2026'), findsOneWidget);
    await _tapTimes(tester, _earlierMonth, 6);
    expect(find.text('May 2026'), findsOneWidget);
  });

  testWidgets('midnight on an old page never strands it on a skeleton', (
    tester,
  ) async {
    Future<void> on(String date) => pumpProgress(
      tester,
      date: date,
      archive: () async => archiveFrom('2026-01-01'),
    );
    await on(progressToday);
    await _tapTimes(tester, _earlierMonth, 4);
    expect(find.text('Aug 2026'), findsOneWidget);
    await on('2026-12-24');
    expect(find.text('Sep 2026'), findsOneWidget);
    expect(find.byType(ProgressPendingPage), findsNothing);
  });
}
