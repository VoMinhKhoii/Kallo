import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart' show RenderParagraph;
import 'package:flutter_test/flutter_test.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import 'package:kallo_mobile/features/logging/logic/meal_log_mode.dart';
import 'package:kallo_mobile/features/logging/widgets/composer/composer_card_surface.dart';
import 'package:kallo_mobile/features/logging/widgets/composer/bar/action_button.dart';
import 'package:kallo_mobile/features/logging/widgets/composer/bar/mode_label.dart';
import 'package:kallo_mobile/features/logging/widgets/composer/bar/round_button.dart';
import 'package:kallo_mobile/features/logging/widgets/composer/bar/send_fill.dart';
import 'package:kallo_mobile/features/logging/widgets/composer/meal_input.dart';
import 'package:kallo_mobile/shared/widgets/menu/kallo_menu_surface.dart';
import 'package:kallo_mobile/theme/kallo_gradients.dart';
import 'package:kallo_mobile/theme/kallo_palette.dart';
import 'package:kallo_mobile/theme/theme_controller.dart';

import '../../../app_fonts.dart';
import 'composer_modes_fixture.dart';

Finder _round(IconData icon) => find.ancestor(
  of: find.byIcon(icon),
  matching: find.byType(ComposerRoundButton),
);

Rect _card(WidgetTester tester) =>
    tester.getRect(find.byType(ComposerCardSurface));

double _shown(WidgetTester tester, Finder of) =>
    tester
        .widget<AnimatedOpacity>(
          find.ancestor(of: of, matching: find.byType(AnimatedOpacity)).first,
        )
        .opacity;

Rect _caret(WidgetTester tester) {
  final editable =
      tester.state<EditableTextState>(find.byType(EditableText)).renderEditable;
  final local = editable.getLocalRectForCaret(
    editable.selection?.extent ?? const TextPosition(offset: 0),
  );
  return MatrixUtils.transformRect(editable.getTransformTo(null), local);
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(() async {
    await initComposerTests();
    await loadAppFonts();
  });

  Future<MealInputController> pump(
    WidgetTester tester, {
    MealLogMode mode = MealLogMode.normal,
    bool analyzing = false,
    VoidCallback? onCancel,
    double textScale = 1,
    bool reduceMotion = false,
    String locale = 'en',
    double width = 402,
  }) async {
    tester.view.physicalSize = Size(width, 874);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    final controller = MealInputController();
    await tester.pumpWidget(
      composerApp(
        MealInput(
          controller: controller,
          modes: testModes(mode: mode),
          onSubmit: (_) {},
          onCancel: onCancel,
          analyzing: analyzing,
        ),
        locale: locale,
        textScale: textScale,
        reduceMotion: reduceMotion,
      ),
    );
    await tester.pumpAndSettle();
    return controller;
  }

  testWidgets('one 52pt line at rest, two rows on focus, the + never moves', (
    tester,
  ) async {
    final controller = await pump(tester);
    final rest = _card(tester);
    expect(rest.height, 52);
    final plus = tester.getRect(_round(LucideIcons.plus300));
    expect(plus.size, const Size.square(44));
    final camera = _round(LucideIcons.camera300);
    expect(tester.getRect(camera).right, rest.right - 4);
    expect(_shown(tester, camera), 1);
    expect(_shown(tester, find.byType(ComposerActionButton)), 0);

    controller.focus();
    await tester.pump();
    for (var i = 0; i < 40; i++) {
      await tester.pump(const Duration(milliseconds: 16));
      expect(tester.getRect(_round(LucideIcons.plus300)), plus);
    }
    await tester.pumpAndSettle();

    expect(_card(tester).height, 96);
    expect(_card(tester).bottom, rest.bottom);
    expect(tester.getRect(camera).right, rest.right - 48);
    final send = find.byType(ComposerActionButton);
    expect(_shown(tester, send), 1);
    expect(tester.getRect(send).right, rest.right - 4);
    expect(tester.widget<ComposerActionButton>(send).enabled, isFalse);
  });

  testWidgets('text keeps the card grown after the keyboard goes', (
    tester,
  ) async {
    final controller = await pump(tester);
    controller.setText('2 eggs and toast');
    await tester.pumpAndSettle();
    expect(_card(tester).height, 96);

    controller.clear();
    await tester.pumpAndSettle();
    expect(_card(tester).height, 52);
  });

  testWidgets('Reduce Motion grows the card in one step', (tester) async {
    final controller = await pump(tester, reduceMotion: true);
    controller.focus();
    await tester.pump();
    await tester.pump();
    expect(_card(tester).height, 96);
  });

  testWidgets('the mode is always named, and the level once it has room', (
    tester,
  ) async {
    final level = find.textContaining('Medium');
    for (final (mode, name, icon) in [
      (MealLogMode.normal, 'Instant', LucideIcons.zap300),
      (MealLogMode.cheat, 'Cheat meal', LucideIcons.pizza300),
    ]) {
      final controller = await pump(tester, mode: mode);
      FocusManager.instance.primaryFocus?.unfocus();
      await tester.pumpAndSettle();
      final label = find.byType(ComposerModeLabel);
      void named() {
        expect(find.descendant(of: label, matching: find.text(name)), findsOne);
        expect(
          find.descendant(of: label, matching: find.byIcon(icon)),
          findsOne,
        );
        expect(_shown(tester, label), 1);
        expect(tester.getSize(label).height, 44);
        expect(_round(LucideIcons.plus300), findsOne);
      }

      named();
      expect(level, findsNothing);

      controller.focus();
      await tester.pumpAndSettle();
      named();
      expect(level, mode == MealLogMode.cheat ? findsOne : findsNothing);
    }
    expect(
      tester.getSemantics(find.bySemanticsLabel('Cheat meal Medium')),
      isSemantics(
        label: 'Cheat meal Medium',
        isButton: true,
        hasTapAction: true,
        hasExpandedState: true,
        isExpanded: false,
      ),
    );
  });

  testWidgets('the mode slides with the camera on the same spring', (
    tester,
  ) async {
    final controller = await pump(tester);
    final label = find.byType(ComposerModeLabel);
    final camera = _round(LucideIcons.camera300);
    final rest = tester.getRect(camera);
    expect(tester.getRect(label).right, rest.left);

    controller.focus();
    await tester.pump();
    for (var i = 0; i < 40; i++) {
      await tester.pump(const Duration(milliseconds: 16));
      expect(
        tester.getRect(label).right,
        closeTo(tester.getRect(camera).left, 0.01),
      );
    }
    await tester.pumpAndSettle();
    expect(tester.getRect(camera).left, rest.left - 44);
  });

  testWidgets('the mode hides while a meal is analyzed', (tester) async {
    await pump(tester, analyzing: true, onCancel: () {});
    expect(_shown(tester, find.byType(ComposerModeLabel)), 0);
    expect(find.bySemanticsLabel('Instant'), findsNothing);
    await tester.tapAt(tester.getCenter(find.byType(ComposerModeLabel)));
    await tester.pumpAndSettle();
    expect(_card(tester).height, 96);
  });

  testWidgets('the hint stays put while the mode fades for an analysis', (
    tester,
  ) async {
    Future<Rect> hint({required bool analyzing}) async {
      await pump(
        tester,
        analyzing: analyzing,
        onCancel: () {},
        locale: 'vi',
        width: 320,
        textScale: 1.3,
      );
      return tester.getRect(find.text('logging.composerPlaceholder'.tr()));
    }

    final idle = await hint(analyzing: false);
    expect(await hint(analyzing: true), idle);
  });

  testWidgets('text that lands in a resting field never shows the mode on it', (
    tester,
  ) async {
    final controller = await pump(tester);
    controller.setText('two slices of sourdough with butter');
    await tester.pump();
    final label = find.byType(ComposerModeLabel);
    final covered = find.ancestor(of: label, matching: find.byType(Opacity));
    var seen = false;
    for (var i = 0; i < 60; i++) {
      final box =
          tester
              .state<EditableTextState>(find.byType(EditableText))
              .renderEditable;
      final lines = box
          .getBoxesForSelection(
            TextSelection(
              baseOffset: 0,
              extentOffset: box.text!.toPlainText().length,
            ),
          )
          .map((b) => b.toRect().shift(box.localToGlobal(Offset.zero)));
      final name = tester.getRect(find.text('Instant'));
      if (lines.any((line) => line.deflate(3).overlaps(name.deflate(3)))) {
        seen = true;
        expect(tester.widget<Opacity>(covered.first).opacity, 0);
      }
      await tester.pump(const Duration(milliseconds: 16));
    }
    expect(seen, isTrue);
    await tester.pumpAndSettle();
    expect(tester.widget<Opacity>(covered.first).opacity, 1);
  });

  testWidgets('a tap on text over the unseen mode lands in the text', (
    tester,
  ) async {
    final controller = await pump(tester);
    controller.setText('two slices of sourdough with butter');
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 16));
    await tester.tapAt(tester.getCenter(find.text('Instant')));
    await tester.pumpAndSettle();
    expect(find.byType(KalloMenuSurface), findsNothing);
    expect(
      tester.widget<TextField>(find.byType(TextField)).focusNode!.hasFocus,
      isTrue,
    );
  });

  for (final locale in ['en', 'vi']) {
    for (final mode in [MealLogMode.normal, MealLogMode.cheat]) {
      for (final (width, scale) in [
        (402.0, 1.0),
        (402.0, 1.3),
        (360.0, 1.0),
        (320.0, 1.0),
        (320.0, 1.3),
      ]) {
        testWidgets('the hint keeps off the mode: '
            '$locale ${mode.name} ${width}pt ${scale}x', (tester) async {
          final controller = await pump(
            tester,
            mode: mode,
            textScale: scale,
            locale: locale,
            width: width,
          );
          final rest = 'logging.composerPlaceholder'.tr();
          final grown =
              mode == MealLogMode.cheat
                  ? 'logging.cheatPlaceholder'.tr()
                  : rest;
          final label = find.byType(ComposerModeLabel);
          final plus = _round(LucideIcons.plus300);

          void apart(Finder hint) {
            final said = tester.getRect(hint);
            final named = tester.getRect(label);
            expect(
              said.right <= named.left + 0.01 ||
                  said.bottom <= named.center.dy - 8,
              isTrue,
              reason: '$said $named',
            );
          }

          expect(find.text(rest), findsOne);
          apart(find.text(rest));
          expect(
            tester.getRect(label).left - tester.getRect(plus).right,
            greaterThanOrEqualTo(87.99),
          );
          if (width > 320 && scale == 1) {
            expect(
              tester
                  .renderObject<RenderParagraph>(find.text(rest))
                  .didExceedMaxLines,
              isFalse,
            );
          }

          controller.focus();
          await tester.pump();
          for (var i = 0; i < 40; i++) {
            await tester.pump(const Duration(milliseconds: 16));
            apart(
              find.text(rest).evaluate().isEmpty
                  ? find.text(grown)
                  : find.text(rest),
            );
          }
          await tester.pumpAndSettle();
          expect(find.text(grown), findsOne);
          expect(
            tester.getRect(label).left,
            greaterThanOrEqualTo(tester.getRect(plus).right),
          );
        });
      }
    }
  }

  testWidgets(
    'the field ends where the mode begins, so its middle starts typing',
    (tester) async {
      await pump(tester, mode: MealLogMode.cheat, width: 320, textScale: 1.3);
      final field = tester.getRect(find.byType(TextField));
      expect(field.width, greaterThanOrEqualTo(87.99));
      expect(field.right, tester.getRect(find.byType(ComposerModeLabel)).left);
      await tester.tapAt(field.center);
      await tester.pumpAndSettle();
      expect(_card(tester).height, greaterThan(90));
    },
  );

  testWidgets('the level is never cut short on a 320pt phone', (tester) async {
    final controller = await pump(tester, mode: MealLogMode.cheat);
    tester.view.physicalSize = const Size(320, 568);
    controller.focus();
    await tester.pumpAndSettle();
    final label = find.textContaining('Medium', findRichText: true);
    expect(
      tester.getRect(label).right,
      lessThanOrEqualTo(tester.getRect(_round(LucideIcons.camera300)).left),
    );
    expect(
      tester.renderObject<RenderParagraph>(label).didExceedMaxLines,
      isFalse,
    );
  });

  testWidgets('stop takes the end of the line until the next meal is typed', (
    tester,
  ) async {
    var cancelled = 0;
    final controller = await pump(
      tester,
      analyzing: true,
      onCancel: () => cancelled++,
    );
    expect(_card(tester).height, 52);
    expect(_shown(tester, _round(LucideIcons.camera300)), 0);
    await tester.tap(find.bySemanticsLabel('Cancel'));
    expect(cancelled, 1);

    controller.setText('a flat white');
    await tester.pumpAndSettle();
    expect(find.bySemanticsLabel('Cancel'), findsNothing);
    expect(find.bySemanticsLabel('Analyze'), findsOneWidget);
  });

  testWidgets('send wears its own fill in each theme', (tester) async {
    addTearDown(() => applyPalette(KalloPaletteId.light));
    applyPalette(KalloPaletteId.light);
    expect(SendFill.disc.color, const Color(0xFF695E4E));
    expect(SendFill.glyph, const Color(0xFFFFFFFF));
    applyPalette(KalloPaletteId.dark);
    expect(SendFill.disc.color, const Color(0xFFC9A87C));
    expect(SendFill.glyph, const Color(0xFF141413));
    applyPalette(KalloPaletteId.aurora);
    expect(SendFill.disc.gradient, KalloGradients.brandSweep);
    expect(SendFill.glyph, const Color(0xFF141413));
  });

  for (final platform in [TargetPlatform.iOS, TargetPlatform.android]) {
    for (final scale in [1.0, 1.3]) {
      testWidgets(
        'the cursor clears the top edge on ${platform.name} at ${scale}x',
        (tester) async {
          final controller = await pump(tester, textScale: scale);
          controller.focus();
          await tester.pumpAndSettle();
          final empty = _caret(tester);
          final gap = empty.top - _card(tester).top;
          expect(gap, greaterThanOrEqualTo(14));
          expect(gap, lessThanOrEqualTo(18));
          expect(empty.height, closeTo(20 * scale, 0.01));
          final hint = tester.getRect(find.text('Add a meal…'));
          expect(empty.center.dy, closeTo(hint.center.dy, 1));

          await tester.enterText(find.byType(TextField), 'g');
          await tester.pumpAndSettle();
          final typed = _caret(tester);
          expect(typed.top, closeTo(empty.top, 0.01));
          expect(typed.height, closeTo(empty.height, 0.01));

          await tester.enterText(find.byType(TextField), 'g\ng\ng');
          await tester.pumpAndSettle();
          tester
              .state<EditableTextState>(find.byType(EditableText))
              .updateEditingValue(
                const TextEditingValue(
                  text: 'g\ng\ng',
                  selection: TextSelection.collapsed(offset: 0),
                ),
              );
          await tester.pumpAndSettle();
          expect(_caret(tester).top - _card(tester).top, closeTo(gap, 0.01));
        },
        variant: TargetPlatformVariant.only(platform),
      );
    }
  }
}
