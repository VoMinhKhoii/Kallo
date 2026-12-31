import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart' show RenderParagraph;
import 'package:flutter_test/flutter_test.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import 'package:kallo_mobile/features/logging/logic/meal_log_mode.dart';
import 'package:kallo_mobile/features/logging/widgets/composer/composer_card_surface.dart';
import 'package:kallo_mobile/features/logging/widgets/composer/bar/action_button.dart';
import 'package:kallo_mobile/features/logging/widgets/composer/bar/mode_label.dart';
import 'package:kallo_mobile/features/logging/widgets/composer/bar/mode_split.dart';
import 'package:kallo_mobile/features/logging/widgets/composer/bar/round_button.dart';
import 'package:kallo_mobile/features/logging/widgets/composer/bar/send_fill.dart';
import 'package:kallo_mobile/features/logging/widgets/composer/meal_input.dart';
import 'package:kallo_mobile/shared/widgets/menu/kallo_menu_surface.dart';
import 'package:kallo_mobile/theme/kallo_colors.dart';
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

double _faded(WidgetTester tester, Finder of) =>
    tester
        .widget<Opacity>(
          find.ancestor(of: of, matching: find.byType(Opacity)).first,
        )
        .opacity;

Finder _modeIcon(IconData icon) => find.descendant(
  of: find.byType(ComposerModeIcon),
  matching: find.byIcon(icon),
);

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
          modes: testModes(mode: mode, onVoice: () {}),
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
    expect(find.byIcon(LucideIcons.camera300), findsNothing);
    final mic = _round(LucideIcons.mic300);
    expect(tester.getRect(mic).right, rest.right - 4);
    expect(_shown(tester, mic), 1);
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
    expect(find.byIcon(LucideIcons.camera300), findsNothing);
    expect(tester.getRect(mic).right, rest.right - 48);
    final send = find.byType(ComposerActionButton);
    expect(_shown(tester, send), 1);
    expect(tester.getRect(send).right, rest.right - 4);
    expect(tester.widget<ComposerActionButton>(send).enabled, isFalse);
  });

  testWidgets('the mic keeps a full target with a press-only fill', (
    tester,
  ) async {
    await tester.pumpWidget(
      composerApp(
        MealInput(
          controller: MealInputController(),
          modes: testModes(onVoice: () {}),
          onSubmit: (_) {},
        ),
      ),
    );
    await tester.pumpAndSettle();

    Color? fill(Finder button) {
      final surface = find.descendant(
        of: button,
        matching: find.byType(DecoratedBox),
      );
      return (tester.widget<DecoratedBox>(surface).decoration as BoxDecoration)
          .color;
    }

    final button = _round(LucideIcons.mic300);
    expect(tester.getSize(button), const Size.square(44));
    expect(fill(button), isNull);
    final touch = await tester.startGesture(tester.getCenter(button));
    await tester.pumpAndSettle();
    expect(fill(button), KalloColors.hover);
    expect(tester.getSize(button), const Size.square(44));
    await touch.cancel();
    await tester.pumpAndSettle();
    expect(fill(button), isNull);
    expect(fill(_round(LucideIcons.plus300)), KalloColors.track);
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
    expect(_faded(tester, find.byType(ComposerModeLabel)), 1);
    expect(_faded(tester, find.byIcon(LucideIcons.plus300)), 1);
    expect(
      tester.getCenter(_modeIcon(LucideIcons.zap300)).dx -
          tester.getCenter(_round(LucideIcons.plus300)).dx,
      38,
    );
  });

  testWidgets('the mode is named beside the + only while the field is grown', (
    tester,
  ) async {
    for (final (mode, name, spoken, icon) in [
      (MealLogMode.normal, 'Instant', 'Instant', LucideIcons.zap300),
      (
        MealLogMode.cheat,
        'Cheat meal Medium',
        'Cheat meal Medium',
        LucideIcons.pizza300,
      ),
    ]) {
      final controller = await pump(tester, mode: mode);
      FocusManager.instance.primaryFocus?.unfocus();
      await tester.pumpAndSettle();
      final label = find.byType(ComposerModeLabel);
      final said = find.semantics.byLabel(spoken);
      final glyph = _modeIcon(icon);
      final plus = _round(LucideIcons.plus300);
      expect(_faded(tester, label), 0);
      expect(said, findsNothing);
      expect(_shown(tester, glyph), 1);
      expect(tester.getCenter(glyph), tester.getCenter(plus));
      expect(_faded(tester, find.byIcon(LucideIcons.plus300)), 0);
      expect(
        tester.getSemantics(plusButton),
        isSemantics(
          label: 'How do you want to log?',
          value: spoken,
          isButton: true,
          hasTapAction: true,
          hasExpandedState: true,
        ),
      );

      controller.focus();
      await tester.pumpAndSettle();
      expect(_faded(tester, label), 1);
      expect(find.descendant(of: label, matching: find.text(name)), findsOne);
      expect(_faded(tester, find.byIcon(LucideIcons.plus300)), 1);
      final circle = tester.getRect(plus);
      expect(tester.getRect(label).topLeft, circle.topRight);
      expect(tester.getRect(label).height, circle.height);
      expect(tester.getRect(glyph).left, circle.right + 6);
      expect(
        tester.getRect(find.text(name)).left,
        tester.getRect(glyph).right + 6,
      );
      expect(
        tester.getSemantics(find.bySemanticsLabel(spoken)),
        isSemantics(
          label: spoken,
          isButton: true,
          hasTapAction: true,
          hasExpandedState: true,
          isExpanded: false,
        ),
      );

      FocusManager.instance.primaryFocus?.unfocus();
      await tester.pumpAndSettle();
      expect(_faded(tester, label), 0);
      expect(said, findsNothing);
    }
  });

  testWidgets('the round button splits in two and closes back into one', (
    tester,
  ) async {
    final controller = await pump(tester);
    final icon = _modeIcon(LucideIcons.zap300);
    final plus = find.byIcon(LucideIcons.plus300);
    final label = find.byType(ComposerModeLabel);
    final circle = tester.getCenter(_round(LucideIcons.plus300)).dx;
    double slid() => tester.getCenter(icon).dx - circle;

    controller.focus();
    await tester.pump();
    await tester.pump();
    var clock = 0;
    for (final (at, slide, fade) in [
      (40, 0.0, 0.0),
      (96, 12.0, 0.0),
      (200, 33.0, 0.8),
      (400, 38.0, 0.99),
      (480, 38.0, 1.0),
    ]) {
      await tester.pump(Duration(milliseconds: at - clock));
      clock = at;
      expect(slid(), closeTo(slide, 2.5), reason: 'icon at $at ms');
      expect(_faded(tester, plus), closeTo(fade, 0.05), reason: '+ at $at ms');
      expect(_faded(tester, label), _faded(tester, plus));
      expect(_shown(tester, icon), 1);
    }
    await tester.pumpAndSettle();
    expect(slid(), 38);
    expect(_faded(tester, plus), 1);

    FocusManager.instance.primaryFocus?.unfocus();
    await tester.pump();
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 48));
    expect(slid(), closeTo(27, 3));
    expect(_faded(tester, plus), lessThan(0.4));
    await tester.pump(const Duration(milliseconds: 112));
    expect(_faded(tester, plus), lessThan(0.01));
    expect(_faded(tester, label), lessThan(0.01));
    expect(_shown(tester, icon), 1);
    await tester.pumpAndSettle();
    expect(slid(), 0);
  });

  testWidgets('closing halfway through the split never jumps', (tester) async {
    final controller = await pump(tester);
    final icon = _modeIcon(LucideIcons.zap300);
    final plus = find.byIcon(LucideIcons.plus300);
    var at = tester.getCenter(icon).dx;
    var fade = 0.0;
    Future<void> watch(int frames) async {
      for (var i = 0; i < frames; i++) {
        await tester.pump(const Duration(milliseconds: 8));
        expect(tester.getCenter(icon).dx, closeTo(at, 4));
        expect(_faded(tester, plus), closeTo(fade, 0.2));
        at = tester.getCenter(icon).dx;
        fade = _faded(tester, plus);
      }
    }

    controller.focus();
    await watch(22);
    expect(fade, inExclusiveRange(0.2, 0.9));
    FocusManager.instance.primaryFocus?.unfocus();
    await watch(8);
    controller.focus();
    await watch(80);
    expect(fade, 1);
  });

  testWidgets('another mode picked at rest changes the icon in the circle', (
    tester,
  ) async {
    await pump(tester);
    await pump(tester, mode: MealLogMode.cheat);
    final circle = tester.getCenter(_round(LucideIcons.plus300));
    expect(_shown(tester, _modeIcon(LucideIcons.zap300)), 0);
    expect(_shown(tester, _modeIcon(LucideIcons.pizza300)), 1);
    expect(tester.getCenter(_modeIcon(LucideIcons.pizza300)), circle);
  });

  testWidgets('a tap where the mode was named starts typing at rest', (
    tester,
  ) async {
    await pump(tester);
    await tester.tapAt(tester.getCenter(find.byType(ComposerModeLabel)));
    await tester.pumpAndSettle();
    expect(find.byType(KalloMenuSurface), findsNothing);
    expect(_card(tester).height, 96);
  });

  testWidgets('a name too faint to see never takes a tap', (tester) async {
    final controller = await pump(tester);
    controller.focus();
    await tester.pumpAndSettle();
    FocusManager.instance.primaryFocus?.unfocus();
    await tester.pump();
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 180));
    final label = find.byType(ComposerModeLabel);
    expect(_faded(tester, label), inExclusiveRange(0, 0.01));
    controller.focus();
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 16));
    await tester.tapAt(tester.getCenter(label));
    await tester.pumpAndSettle();
    expect(find.byType(KalloMenuSurface), findsNothing);
  });

  testWidgets('Bold Text makes the name and the level bold', (tester) async {
    tester.platformDispatcher.accessibilityFeaturesTestValue =
        const FakeAccessibilityFeatures(boldText: true);
    addTearDown(tester.platformDispatcher.clearAccessibilityFeaturesTestValue);
    final controller = await pump(tester, mode: MealLogMode.cheat);
    controller.focus();
    await tester.pumpAndSettle();
    final weights = <FontWeight?>[];
    tester
        .renderObject<RenderParagraph>(find.text('Cheat meal Medium'))
        .text
        .visitChildren((span) {
          if (span is TextSpan && span.text != null) {
            weights.add(span.style?.fontWeight);
          }
          return true;
        });
    expect(weights, [FontWeight.bold, FontWeight.bold]);
  });

  testWidgets('the mode hides while a meal is analyzed', (tester) async {
    final controller = await pump(tester, analyzing: true, onCancel: () {});
    controller.setText('a flat white');
    await tester.pumpAndSettle();
    expect(_faded(tester, find.byType(ComposerModeLabel)), 0);
    expect(find.semantics.byLabel('Instant'), findsNothing);
    expect(
      tester.getCenter(_modeIcon(LucideIcons.zap300)),
      tester.getCenter(_round(LucideIcons.plus300)),
    );
    expect(_faded(tester, find.byIcon(LucideIcons.plus300)), 0);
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
        (360.0, 1.3),
        (320.0, 1.0),
        (320.0, 1.3),
      ]) {
        testWidgets('the mode keeps off the hint and the mic: '
            '$locale ${mode.name} ${width}pt ${scale}x', (tester) async {
          final controller = await pump(
            tester,
            mode: mode,
            textScale: scale,
            locale: locale,
            width: width,
          );
          final rest = find.text('logging.composerPlaceholder'.tr());
          final example = find.text('logging.cheatPlaceholder'.tr());
          final label = find.byType(ComposerModeLabel);
          final mic = _round(LucideIcons.mic300);
          expect(rest, findsOne);
          expect(
            tester.renderObject<RenderParagraph>(rest).didExceedMaxLines,
            isFalse,
          );
          expect(
            tester.getRect(rest).right,
            lessThanOrEqualTo(tester.getRect(mic).left),
          );

          Future<void> watch() async {
            await tester.pump();
            for (var i = 0; i < 60; i++) {
              await tester.pump(const Duration(milliseconds: 16));
              if (_faded(tester, label) < 0.2) continue;
              final hint = tester.getRect(
                rest.evaluate().isEmpty ? example : rest,
              );
              final name = tester.getRect(label);
              expect(hint.bottom, lessThanOrEqualTo(name.center.dy - 8));
              expect(
                name.right,
                lessThanOrEqualTo(tester.getRect(mic).left + 0.01),
              );
            }
            await tester.pumpAndSettle();
          }

          controller.focus();
          await watch();
          expect(mode == MealLogMode.cheat ? example : rest, findsOne);
          final name = find.descendant(
            of: label,
            matching: find.byType(RichText),
          );
          for (final text in name.evaluate()) {
            expect(
              (text.renderObject! as RenderParagraph).didExceedMaxLines,
              isFalse,
            );
          }

          FocusManager.instance.primaryFocus?.unfocus();
          await watch();
        });
      }
    }
  }

  testWidgets('the level goes before the name shrinks', (tester) async {
    Future<(String, double)> named(double width, double scale) async {
      final controller = await pump(
        tester,
        mode: MealLogMode.cheat,
        width: width,
        textScale: scale,
      );
      controller.focus();
      await tester.pumpAndSettle();
      final text =
          find
              .descendant(
                of: find.byType(ComposerModeLabel),
                matching: find.textContaining('Cheat meal'),
              )
              .first;
      final paragraph = tester.renderObject<RenderParagraph>(text);
      return (
        paragraph.text.toPlainText(),
        tester.getRect(text).width / paragraph.size.width,
      );
    }

    expect(await named(402, 1.3), ('Cheat meal Medium', 1.0));
    expect(await named(320, 1), ('Cheat meal', 1.0));
    final (name, shrunk) = await named(320, 2);
    expect(name, 'Cheat meal');
    expect(shrunk, lessThan(1));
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
    expect(_shown(tester, _round(LucideIcons.mic300)), 0);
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
