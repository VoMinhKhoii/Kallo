import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:kallo_mobile/features/logging/widgets/composer/composer_card_surface.dart';
import 'package:kallo_mobile/features/logging/widgets/composer/composer_dock.dart';
import 'package:kallo_mobile/features/logging/widgets/composer/meal_input.dart';
import 'package:kallo_mobile/shared/widgets/surface/kallo_screen.dart';

import 'composer_modes_fixture.dart';

const _screen = Size(390, 844);
const _indicator = 34.0;
const _keyboard = 300.0;

void _setInset(WidgetTester tester, double inset) {
  tester.view.physicalSize = _screen;
  tester.view.devicePixelRatio = 1;
  tester.view.viewInsets = FakeViewPadding(bottom: inset);
  tester.view.viewPadding = const FakeViewPadding(bottom: _indicator);
  tester.view.padding = FakeViewPadding(
    bottom: inset >= _indicator ? 0 : _indicator - inset,
  );
}

Widget _host(MealInputController controller) => composerApp(
  Screen(
    bottom: false,
    child: Stack(
      children: [
        Positioned(
          left: 0,
          right: 0,
          bottom: 0,
          child: ComposerDock(
            onHeightChanged: (_) {},
            child: MealInput(
              controller: controller,
              modes: testModes(),
              onSubmit: (_) {},
              onBarcodePressed: () {},
            ),
          ),
        ),
      ],
    ),
  ),
);

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(initComposerTests);

  for (final arriving in [true, false]) {
    testWidgets('the card travels one way while the keyboard '
        '${arriving ? 'arrives' : 'leaves'}', (tester) async {
      addTearDown(tester.view.reset);
      _setInset(tester, 0);
      final controller = MealInputController();
      await tester.pumpWidget(_host(controller));
      await tester.pumpAndSettle();
      if (!arriving) {
        controller.focus();
        _setInset(tester, _keyboard);
        await tester.pumpAndSettle();
      }

      final card = find.byType(ComposerCardSurface);
      final tops = [tester.getRect(card).top];
      final heights = [tester.getRect(card).height];
      arriving
          ? controller.focus()
          : FocusManager.instance.primaryFocus?.unfocus();
      for (var i = 1; i <= 16; i++) {
        final moved = (i / 10).clamp(0.0, 1.0) * _keyboard;
        _setInset(tester, arriving ? moved : _keyboard - moved);
        await tester.pump(const Duration(milliseconds: 25));
        tops.add(tester.getRect(card).top);
        heights.add(tester.getRect(card).height);
      }
      await tester.pumpAndSettle();
      tops.add(tester.getRect(card).top);
      heights.add(tester.getRect(card).height);

      final way = arriving ? 1 : -1;
      for (var i = 1; i < tops.length; i++) {
        expect(
          (tops[i - 1] - tops[i]) * way,
          greaterThanOrEqualTo(-1e-6),
          reason: 'the card doubled back at frame $i: $tops',
        );
        expect(
          (heights[i] - heights[i - 1]) * way,
          greaterThanOrEqualTo(-1e-6),
          reason: 'the card overshot its height at frame $i: $heights',
        );
        expect(
          (heights[i] - heights[i - 1]).abs(),
          lessThan(16),
          reason: 'the card jumped at frame $i: $heights',
        );
      }
      expect(heights.last, arriving ? 96 : 52);
    });
  }
}
