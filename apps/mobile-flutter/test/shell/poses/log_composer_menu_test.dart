import 'dart:math' as math;

import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:kallo_mobile/features/logging/widgets/composer/bar/action_button.dart';
import 'package:kallo_mobile/features/logging/widgets/composer/bar/mode_label.dart';
import 'package:kallo_mobile/features/logging/widgets/composer/composer_card_surface.dart';
import 'package:kallo_mobile/shared/widgets/menu/morph/morph_menu_placement.dart';
import 'package:kallo_mobile/shared/widgets/menu/kallo_menu_surface.dart';
import 'package:kallo_mobile/shared/widgets/surface/scroll_separator.dart';
import 'package:kallo_mobile/shell/window/window_layout.dart';

import 'harness/pose_harness.dart';
import 'harness/poses.dart';

Finder get _plus =>
    find.bySemanticsLabel(tr('logging.modeSelector.title')).first;

final _menu = find.byType(KalloMenuSurface);

final _mode = find.byType(ComposerModeLabel);

double _raiseKeyboard(WidgetTester tester, Pose pose) {
  final height = math.min(336.0, pose.size.height * 0.45);
  tester.view.viewInsets = FakeViewPadding(
    bottom: height * pose.devicePixelRatio,
  );
  tester.view.padding = FakeViewPadding(
    left: pose.padding.left * pose.devicePixelRatio,
    top: pose.padding.top * pose.devicePixelRatio,
    right: pose.padding.right * pose.devicePixelRatio,
  );
  return height;
}

void main() {
  setUpAll(initializePoseHarness);

  for (final pose in [...poses, innerLandscapeLeft]) {
    for (final scale in [1.0, 1.3]) {
      testWidgets('the + menu fits ${pose.name} at ${scale}x', (tester) async {
        final dispose = await bootPose(
          tester,
          pose,
          '/logging',
          textScale: scale,
        );
        for (final keyboard in [false, true]) {
          var floor = pose.size.height;
          if (keyboard) {
            await tester.tapAt(
              tester.getRect(_plus).centerRight + const Offset(24, 0),
            );
            floor -= _raiseKeyboard(tester, pose);
            await tester.pumpAndSettle();
          }
          await tester.tap(_plus);
          await tester.pumpAndSettle();
          expect(tester.takeException(), isNull);

          final card = tester.getRect(find.byType(ComposerCardSurface));
          final menu = tester.getRect(_menu);
          final pane = menuPane(
            WindowLayout.resolve(pose.size, pose.padding),
            card.center,
          );
          expect(menu.left, card.left - 4);
          expect(menu.bottom, card.bottom + 4);
          expect(menu.bottom, lessThanOrEqualTo(floor));
          expect(menu.top, greaterThanOrEqualTo(pose.padding.top + 11.99));
          expect(menu.right, lessThanOrEqualTo(pane.right));

          final last = find.text(tr('logging.modeSelector.barcode'));
          await tester.ensureVisible(last);
          await tester.pumpAndSettle();
          expect(last.hitTestable(), findsOneWidget);

          for (final again in [true, false]) {
            await tester.tapAt(Offset(menu.right + 4, card.top - 2));
            await tester.pumpAndSettle();
            expect(_menu, findsNothing);
            if (!again) break;
            await tester.tap(_mode);
            await tester.pumpAndSettle();
            expect(tester.getRect(_menu), menu);
          }
        }
        await dispose();
      });
    }
  }

  testWidgets('tapping send with nothing typed leaves the keyboard up', (
    tester,
  ) async {
    final dispose = await bootPose(tester, phone, '/logging');
    await tester.tap(find.byType(TextField));
    await tester.pumpAndSettle();
    await tester.tap(find.byType(ComposerActionButton));
    await tester.pumpAndSettle();
    final field = tester.widget<TextField>(find.byType(TextField));
    expect(field.focusNode!.hasFocus, isTrue);
    await dispose();
  });

  testWidgets('a small phone at large text still shows the whole line', (
    tester,
  ) async {
    const small = Pose(
      'small-android',
      Size(360, 640),
      EdgeInsets.only(top: 24, bottom: 48),
    );
    final dispose = await bootPose(tester, small, '/logging', textScale: 1.3);
    await tester.tap(find.byType(TextField));
    tester.view.viewInsets = const FakeViewPadding(bottom: 300 * 2);
    tester.view.padding = const FakeViewPadding(top: 24 * 2);
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(TextField), 'g');
    await tester.pumpAndSettle();
    final card = tester.getRect(find.byType(ComposerCardSurface));
    final line = tester.getRect(find.byType(EditableText));
    expect(line.height, greaterThan(29));
    expect(line.top - card.top, greaterThanOrEqualTo(13));
    expect(card.bottom, 640 - 300 - 8);
    await dispose();
  });

  testWidgets("the header's line steps aside while the menu is open", (
    tester,
  ) async {
    final dispose = await bootPose(tester, phone, '/logging');
    await tester.dragFrom(const Offset(200, 500), const Offset(0, -120));
    await tester.pumpAndSettle();
    final line = find.descendant(
      of: find.byType(ScrollSeparator).last,
      matching: find.byWidgetPredicate(
        (w) => w is AnimatedOpacity && w.child is SizedBox,
      ),
    );
    double shown() => tester.widget<AnimatedOpacity>(line.first).opacity;
    expect(shown(), 1);
    final card = tester.getRect(find.byType(ComposerCardSurface));
    final rule = tester.getRect(line.first);

    await tester.tap(_plus);
    await tester.pumpAndSettle();
    expect(shown(), 0);
    expect(tester.getRect(line.first), rule);
    expect(tester.getRect(find.byType(ComposerCardSurface)), card);

    await tester.tapAt(const Offset(390, 300));
    await tester.pumpAndSettle();
    expect(shown(), 1);
    await dispose();
  });

  testWidgets('the menu opens over the quick-log sheet unclipped', (
    tester,
  ) async {
    final dispose = await bootPose(tester, phone, '/dashboard');
    await tester.tap(find.bySemanticsLabel(tr('app.nav.add')));
    await tester.pumpAndSettle();
    await tester.tap(find.text(tr('app.addSheet.logMeal')));
    await tester.pumpAndSettle();
    _raiseKeyboard(tester, phone);
    await tester.pumpAndSettle();
    expect(
      find.descendant(
        of: _mode,
        matching: find.text(tr('logging.modeSelector.normal')),
      ),
      findsOneWidget,
    );
    await tester.tap(_mode);
    await tester.pumpAndSettle();
    final menu = tester.getRect(_menu);
    final card = tester.getRect(find.byType(ComposerCardSurface));
    expect(menu.height, 272);
    expect(menu.bottom, card.bottom + 4);
    for (final mode in ['normal', 'cheat', 'manual', 'barcode']) {
      expect(
        find.text(tr('logging.modeSelector.$mode')).hitTestable(),
        findsOneWidget,
      );
    }
    await dispose();
  });
}
