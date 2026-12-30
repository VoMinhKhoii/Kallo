import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/features/dashboard/widgets/weight/compact_weight_log.dart';
import 'package:kallo_mobile/features/logging/widgets/sheets/quick_log_sheet.dart';
import 'package:kallo_mobile/shared/widgets/icons/tinted_svg.dart';
import 'package:kallo_mobile/shared/widgets/menu/kallo_menu_surface.dart';
import 'package:kallo_mobile/shell/nav/bottom/bottom_rail.dart';
import 'package:kallo_mobile/shell/nav/pill_nav_surface.dart';
import 'package:kallo_mobile/theme/kallo_palette.dart';

import '../poses/harness/pose_harness.dart';
import '../poses/harness/poses.dart';

const labels = ['Today', 'Log', 'Add', 'Nutrition', 'Circle'];

Finder tab(String label) => find.descendant(
  of: find.byType(PillNavSurface),
  matching: find.bySemanticsLabel(label),
);

Finder glyph(String label) => find.descendant(
  of: tab(label),
  matching: find.byWidgetPredicate((w) => w is Icon || w is TintedSvg),
);

void main() {
  setUpAll(initializePoseHarness);

  testWidgets('five fixed centers share one spacing at every phone width', (
    tester,
  ) async {
    final dispose = await bootPose(tester, phone, '/dashboard');
    for (final width in [320.0, 375.0, 390.0, 430.0, 660.0]) {
      resize(tester, Pose('width', Size(width, 844), phone.padding));
      await settlePose(tester);
      final initial =
          labels.map((label) => tester.getCenter(glyph(label))).toList();
      final step = (initial.last.dx - initial.first.dx) / 4;
      for (final (i, point) in initial.indexed) {
        expect(
          point.dx,
          closeTo(width / 2 + (i - 2) * step, .05),
          reason: 'Keep the ${labels[i]} glyph evenly spaced at width $width',
        );
      }
      for (final label in ['Nutrition', 'Circle', 'Today']) {
        await tester.tap(tab(label));
        await settlePose(tester);
        for (final (i, key) in labels.indexed) {
          expect(
            (tester.getCenter(glyph(key)) - initial[i]).distance,
            lessThan(.05),
            reason: '$key moved after selecting $label at width $width',
          );
        }
        final surface = tester.getRect(find.byType(PillNavSurface));
        final add = tester.getRect(tab('Add'));
        final highlight = tester.getRect(
          find.byKey(const ValueKey('tab-highlight')),
        );
        expect(
          (highlight.center - tester.getCenter(glyph(label))).distance,
          lessThan(.05),
        );
        expect(highlight.height, 50);
        if (width == 390) expect(highlight.width, closeTo(75.19, .05));
        expect(add.width, 56);
        expect(highlight.center.dy - add.center.dy, closeTo(10.38, .01));
        expect(surface.bottom - highlight.bottom, closeTo(4, .05));
        if (label == 'Nutrition') {
          final end = Offset(highlight.left + 25, highlight.center.dy);
          final towardAdd = add.center - end;
          final gap = towardAdd.distance - 25 - add.width / 2;
          expect(
            gap,
            closeTo(8, .05),
            reason: 'Leave 4 pt on each side of the notch',
          );
          final rail = RailGeometry.outline(
            surface.width,
          ).shift(surface.topLeft);
          final bend = math.acos(-towardAdd.dy / towardAdd.distance);
          for (final side in [-1, 1]) {
            final origin = Offset(
              add.center.dx + side * (end.dx - add.center.dx),
              end.dy,
            );
            for (var sample = 0; sample <= 160; sample++) {
              final angle = bend * sample / 160;
              final ray = Offset(-side * math.sin(angle), -math.cos(angle));
              final location = 'width $width, side $side, sample $sample';
              expect(
                rail.contains(origin + ray * 28.95),
                isTrue,
                reason: location,
              );
              expect(
                rail.contains(origin + ray * 29.05),
                isFalse,
                reason: location,
              );
            }
          }
        } else {
          expect(
            math.min(
              highlight.left - surface.left,
              surface.right - highlight.right,
            ),
            closeTo(4, .05),
          );
        }
        for (final name in labels) {
          final hit = tester.getSize(tab(name));
          expect(math.min(hit.width, hit.height), greaterThanOrEqualTo(44));
        }
        if (label == 'Today') {
          await tester.tapAt(highlight.centerRight - const Offset(1, 0));
          await settlePose(tester);
          expect(tab('Today'), findsOneWidget, reason: 'The edge opened Log');
        }
      }
    }
    await dispose();
  });

  testWidgets('Add opens above its button, centered and clear of the trigger', (
    tester,
  ) async {
    final previous = KalloPalette.currentId;
    KalloPalette.apply(KalloPaletteId.aurora);
    addTearDown(() => KalloPalette.apply(previous));
    final dispose = await bootPose(tester, tiny, '/nutrition', textScale: 1.3);
    final add = tab('Add');
    final button = tester.getRect(add);
    await tester.tap(add);
    await settlePose(tester);
    final menu = tester.getRect(find.byType(KalloMenuSurface));
    expect(menu.center.dx, closeTo(button.center.dx, .05));
    expect(button.top - menu.bottom, closeTo(12, .05));
    await tester.tapAt(button.center);
    await settlePose(tester);
    expect(find.byType(KalloMenuSurface), findsNothing);
    expect(tester.getRect(add), button);
    await dispose();
  });

  for (final (choice, sheet) in [
    ('Log a meal', QuickLogSheet),
    ('Log weight', CompactWeightLog),
  ]) {
    testWidgets('$choice closes the menu and opens its sheet', (tester) async {
      final dispose = await bootPose(tester, phone, '/nutrition');
      await tester.tap(tab('Add'));
      await settlePose(tester);
      await tester.tap(find.text(choice));
      await settlePose(tester);
      expect(find.byType(KalloMenuSurface), findsNothing);
      expect(find.byType(sheet), findsOneWidget);
      await dispose();
    });
  }
}
