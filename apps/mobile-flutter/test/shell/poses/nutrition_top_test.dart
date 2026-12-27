import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:kallo_mobile/features/nutrition/widgets/charts/macro_trend_chart.dart';
import 'package:kallo_mobile/features/nutrition/widgets/nutrients/macro_rows_card.dart';
import 'package:kallo_mobile/features/nutrition/widgets/scope/counted_days_row.dart';
import 'package:kallo_mobile/features/nutrition/widgets/scope/range_menu.dart';
import 'package:kallo_mobile/features/nutrition/widgets/states/nutrition_skeleton.dart';
import 'package:kallo_mobile/features/nutrition/widgets/summary/day_summary.dart';
import 'package:kallo_mobile/shared/widgets/badges/trend_badge.dart';
import 'package:kallo_mobile/shared/widgets/list/list_row.dart';
import 'package:kallo_mobile/shared/widgets/menu/kallo_menu_surface.dart';
import 'package:kallo_mobile/shared/widgets/menu/morph/morph_menu_placement.dart';
import 'package:kallo_mobile/shell/window/window_layout.dart';

import 'harness/pose_harness.dart';
import 'harness/poses.dart';

final _menu = find.byType(KalloMenuSurface);
final _range = find.byType(NutritionRangeMenu);
final _days = find.byType(CountedDaysRow);

void _expectInside(WidgetTester tester, Pose pose, Offset anchor) {
  final menu = tester.getRect(_menu);
  final pane = menuPane(WindowLayout.of(tester.element(_menu)), anchor);
  expect(menu.left, greaterThanOrEqualTo(pane.left + 7.99));
  expect(menu.right, lessThanOrEqualTo(pane.right - 7.99));
  expect(menu.top, greaterThanOrEqualTo(pose.padding.top + 11.99));
  expect(
    menu.bottom,
    lessThanOrEqualTo(pose.size.height - pose.padding.bottom - 7.99),
  );
}

void main() {
  setUpAll(initializePoseHarness);

  for (final locale in ['en', 'vi']) {
    for (final pose in [...poses, innerLandscapeLeft]) {
      testWidgets('the top of Nutrition fits ${pose.name} in $locale', (
        tester,
      ) async {
        for (final scale in [1.0, 1.3]) {
          final dispose = await bootPose(
            tester,
            pose,
            '/nutrition',
            textScale: scale,
            locale: locale,
          );
          expect(tester.takeException(), isNull);
          final card = tester.getRect(find.byType(DaySummary));
          final range = tester.getRect(_range);
          expect(range.right, closeTo(card.right, 0.01));
          expect(range.height, greaterThanOrEqualTo(44));

          await tester.tap(_range);
          await tester.pumpAndSettle();
          _expectInside(tester, pose, range.center);
          await tester.tapAt(
            tester.getRect(_menu).topLeft - const Offset(4, 0),
          );
          await tester.pumpAndSettle();
          expect(_menu, findsNothing);

          await tester.ensureVisible(_days);
          await tester.pumpAndSettle();
          await tester.tap(_days);
          await tester.pumpAndSettle();
          _expectInside(tester, pose, tester.getCenter(_days));
          expect(tester.takeException(), isNull);
          await dispose();
        }
      });
    }
  }

  testWidgets('the title stays while the chart name and range scroll away', (
    tester,
  ) async {
    final dispose = await bootPose(tester, phone, '/nutrition');
    final title = find.text('Nutrition');
    final resting = tester.getRect(title.first);
    await tester.dragFrom(const Offset(200, 600), const Offset(0, -300));
    await tester.pumpAndSettle();
    expect(tester.getRect(title.first), resting);
    expect(_range.hitTestable(), findsNothing);
    await dispose();
  });

  testWidgets('picking a day names it and keeps the range', (tester) async {
    final dispose = await bootPose(tester, phone, '/nutrition');
    expect(find.text('Average calories'), findsOneWidget);
    expect(find.byType(TrendBadge), findsOneWidget);
    final card = tester.getSize(find.byType(DaySummary));
    final summary = tester.widget<DaySummary>(find.byType(DaySummary));

    await tester.tap(_range);
    await tester.pumpAndSettle();
    final chart = tester.getRect(find.byType(MacroTrendChart));
    await tester.tapAt(Offset(chart.left + 60, chart.bottom - 60));
    await tester.pumpAndSettle();
    expect(_menu, findsNothing);
    expect(
      tester.widget<DaySummary>(find.byType(DaySummary)).selectedIndex,
      isNull,
      reason: 'the tap only closes the menu',
    );

    summary.onSelect(3);
    await tester.pumpAndSettle();
    expect(find.text('Average calories'), findsNothing);
    expect(find.text('Calories'), findsOneWidget);
    expect(find.byType(TrendBadge), findsNothing);
    expect(
      tester.widget<DaySummary>(find.byType(DaySummary)).dateSpan,
      matches(RegExp(r'^[A-Z][a-z]+day, [A-Z][a-z]+ \d+')),
    );
    expect(tester.getSize(find.byType(DaySummary)), card);
    expect(find.text('7 days'), findsOneWidget);

    await tester.tap(_days);
    await tester.pumpAndSettle();
    await tester.tap(find.text('All logged days'));
    await tester.pumpAndSettle();
    expect(find.text('Average calories'), findsOneWidget);
    expect(find.text('7 of 7 days counted'), findsOneWidget);
    await dispose();
  });

  testWidgets('the loading page is as tall as the page it stands in for', (
    tester,
  ) async {
    final dispose = await bootPose(tester, phone, '/nutrition');
    final summary = tester.getRect(find.byType(DaySummary));
    final macros = tester.getRect(find.byType(MacroRowsCard));
    final change = tester.getRect(find.byType(TrendBadge));
    expect(change.right, closeTo(summary.right - 16, 0.01));
    expect(
      tester.getSize(
        find.descendant(of: _days, matching: find.byType(ListRow)),
      ),
      Size(summary.width - 32, 64),
    );
    await dispose();

    await tester.pumpWidget(
      Directionality(
        textDirection: TextDirection.ltr,
        child: Align(
          alignment: Alignment.topLeft,
          child: SizedBox(
            width: summary.width,
            child: const SingleChildScrollView(child: NutritionSkeleton()),
          ),
        ),
      ),
    );
    final cards = find.descendant(
      of: find.byType(NutritionSkeleton),
      matching: find.byWidgetPredicate(
        (w) =>
            w is Container &&
            w.decoration is BoxDecoration &&
            (w.decoration! as BoxDecoration).borderRadius ==
                BorderRadius.circular(22),
      ),
    );
    expect(tester.getSize(cards.at(0)).height, closeTo(summary.height, 1));
    expect(tester.getSize(cards.at(1)).height, closeTo(macros.height, 1));
  });
}
