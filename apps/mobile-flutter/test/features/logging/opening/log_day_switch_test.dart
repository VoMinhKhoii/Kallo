import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:kallo_mobile/features/logging/data/handoff_slots.dart';
import 'package:kallo_mobile/features/logging/screens/logging_screen.dart';
import 'package:kallo_mobile/features/logging/widgets/feed/placeholder/loading_skeletons.dart';
import 'package:kallo_mobile/features/logging/widgets/persisted/persisted_meal_card.dart';
import 'package:kallo_mobile/shared/widgets/brand/kallo_mark.dart';
import 'package:kallo_mobile/shell/nav/nav_actions.dart';

import '../../../shell/poses/harness/pose_harness.dart';
import '../../../shell/poses/harness/poses.dart';
import 'log_opening_recorder.dart';

void main() {
  setUpAll(initializePoseHarness);

  for (final (label, wait, placeholder) in [
    ('quick', const Duration(milliseconds: 200), false),
    ('slow', const Duration(milliseconds: 1200), true),
  ]) {
    testWidgets('a $label day keeps the last one on screen for up to 0.4 s', (
      tester,
    ) async {
      final dispose = await bootPose(
        tester,
        phone,
        '/dashboard',
        apiOverride: slowApi(wait: wait),
      );
      final shell = tester.element(find.byType(Navigator).last);
      openLogging(GoRouter.of(shell));
      await tester.pump();
      await tester.pump(const Duration(seconds: 3));
      final before = tester.element(find.byType(PersistedMealCard).first);

      ProviderScope.containerOf(
        shell,
      ).read(pendingLoggingDayProvider.notifier).state = fixtureDay(2);
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 180));
      expect(before.mounted, isTrue);

      final seen = <bool>{};
      for (var i = 0; i < 110; i++) {
        await tester.pump(kFrame);
        seen.add(find.byType(LoggingDaySkeleton).evaluate().isNotEmpty);
      }
      expect(seen, placeholder ? {true, false} : {false});
      expect(before.mounted, isFalse);
      expect(find.byType(PersistedMealCard), findsWidgets);

      Navigator.of(tester.element(find.byType(LoggingScreen))).pop();
      await tester.pumpAndSettle();
      await dispose();
    });
  }

  testWidgets('a placeholder that has shown stays, even for an empty day', (
    tester,
  ) async {
    final dispose = await bootPose(
      tester,
      phone,
      '/dashboard',
      apiOverride: slowApi(
        wait: const Duration(milliseconds: 450),
        emptyDay: 2,
      ),
    );
    final shell = tester.element(find.byType(Navigator).last);
    openLogging(GoRouter.of(shell));
    await tester.pump();
    await tester.pump(const Duration(seconds: 3));

    ProviderScope.containerOf(
      shell,
    ).read(pendingLoggingDayProvider.notifier).state = fixtureDay(2);
    await tester.pump();
    final shown = <int>[];
    for (var at = 0; at < 1200; at += kFrame.inMilliseconds) {
      if (find.byType(LoggingDaySkeleton).evaluate().isNotEmpty) shown.add(at);
      await tester.pump(kFrame);
    }
    expect(shown.first, inInclusiveRange(380, 420));
    expect(shown.last - shown.first, greaterThanOrEqualTo(380));
    expect(find.byType(KalloMark), findsWidgets);

    Navigator.of(tester.element(find.byType(LoggingScreen))).pop();
    await tester.pumpAndSettle();
    await dispose();
  });
}
