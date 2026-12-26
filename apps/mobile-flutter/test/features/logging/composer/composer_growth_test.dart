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
  }) async {
    tester.view.physicalSize = const Size(402, 874);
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

  testWidgets('the mode is named beside the + only in Cheat meal', (
    tester,
  ) async {
    final controller = await pump(tester);
    controller.focus();
    await tester.pumpAndSettle();
    expect(_shown(tester, find.byType(ComposerModeLabel)), 0);
    expect(find.text('Instant'), findsNothing);

    final cheat = await pump(tester, mode: MealLogMode.cheat);
    FocusManager.instance.primaryFocus?.unfocus();
    await tester.pumpAndSettle();
    expect(_shown(tester, find.byIcon(LucideIcons.pizza300).last), 1);
    expect(_shown(tester, find.byIcon(LucideIcons.plus300)), 0);
    expect(_shown(tester, find.byType(ComposerModeLabel)), 0);

    cheat.focus();
    await tester.pumpAndSettle();
    expect(_shown(tester, find.byType(ComposerModeLabel)), 1);
    expect(find.bySemanticsLabel('Cheat meal Medium'), findsOneWidget);
    expect(_shown(tester, find.byIcon(LucideIcons.plus300)), 1);
  });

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
