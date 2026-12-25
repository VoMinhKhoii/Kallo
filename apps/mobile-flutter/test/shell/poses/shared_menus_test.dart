import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:kallo_mobile/features/circle/widgets/feed/feed_nutrition.dart';
import 'package:kallo_mobile/features/circle/widgets/invite/circle_add_menu.dart';
import 'package:kallo_mobile/features/logging/widgets/persisted/persisted_meal_card_content.dart';
import 'package:kallo_mobile/shared/widgets/menu/kallo_menu_surface.dart';
import 'package:kallo_mobile/shared/widgets/menu/morph/morph_menu_placement.dart';
import 'package:kallo_mobile/shell/window/window_layout.dart';

import 'harness/pose_harness.dart';
import 'harness/poses.dart';

final _menu = find.byType(KalloMenuSurface);

void _expectInside(
  WidgetTester tester,
  Pose pose,
  Rect rect,
  Offset anchor, {
  double margin = 7.99,
}) {
  final pane = menuPane(WindowLayout.of(tester.element(_menu)), anchor);
  expect(rect.left, greaterThanOrEqualTo(pane.left + margin));
  expect(rect.right, lessThanOrEqualTo(pane.right - margin));
  expect(rect.top, greaterThanOrEqualTo(pose.padding.top + 11.99));
  expect(
    rect.bottom,
    lessThanOrEqualTo(pose.size.height - pose.padding.bottom - 7.99),
  );
}

void main() {
  setUpAll(initializePoseHarness);

  testWidgets("Android's back closes Circle's menu and stays in the app", (
    tester,
  ) async {
    final dispose = await bootPose(tester, phone, '/circle');
    await tester.tap(find.byType(CircleAddMenu));
    await tester.pumpAndSettle();
    expect(await tester.binding.handlePopRoute(), isTrue);
    await tester.pumpAndSettle();
    expect(_menu, findsNothing);
    expect(find.byType(CircleAddMenu).hitTestable(), findsOneWidget);
    await dispose();
  });

  for (final pose in [...poses, innerLandscapeLeft]) {
    for (final scale in [1.0, 1.3]) {
      testWidgets("Circle's menus fit ${pose.name} at ${scale}x", (
        tester,
      ) async {
        final dispose = await bootPose(
          tester,
          pose,
          '/circle',
          textScale: scale,
        );
        final add = tester.getRect(find.byType(CircleAddMenu));
        await tester.tap(find.byType(CircleAddMenu));
        await tester.pumpAndSettle();
        final menu = tester.getRect(_menu);
        _expectInside(tester, pose, menu, add.center);
        expect(menu.top, greaterThanOrEqualTo(add.bottom - 0.01));
        await tester.tapAt(Offset(menu.left - 6, menu.bottom - 6));
        await tester.pumpAndSettle();
        expect(_menu, findsNothing);

        expect(tester.takeException(), isNull);
        await dispose();
      });

      testWidgets('held items fit ${pose.name} at ${scale}x', (tester) async {
        for (final (route, item) in [
          ('/circle', find.byType(FeedNutrition)),
          ('/logging', find.byType(PersistedMealCardContent)),
        ]) {
          final dispose = await bootPose(tester, pose, route, textScale: scale);
          await tester.ensureVisible(item.first);
          await tester.pumpAndSettle();
          final resting = item.evaluate().length;
          await tester.longPress(item.first, warnIfMissed: false);
          await tester.pumpAndSettle();
          expect(item.evaluate().length, resting + 1, reason: route);
          final held = tester.getRect(item.last);
          final menu = tester.getRect(_menu);
          _expectInside(tester, pose, menu, held.center);
          _expectInside(tester, pose, held, held.center, margin: 0);
          expect(held.overlaps(menu.deflate(0.5)), isFalse, reason: route);
          expect(tester.takeException(), isNull);
          await dispose();
        }
      });
    }
  }
}
