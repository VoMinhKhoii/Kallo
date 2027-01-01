import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/features/logging/data/logging_models.dart';
import 'package:kallo_mobile/features/logging/widgets/persisted/persisted_meal_card.dart';
import 'package:kallo_mobile/features/logging/widgets/persisted/persisted_meal_card_content.dart';
import 'package:kallo_mobile/features/logging/widgets/persisted/persisted_meal_share_to_circle_button.dart';
import 'package:kallo_mobile/models/logging/cheat.dart';
import 'package:kallo_icons/kallo_icons.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../../app_fonts.dart';
import '../../../l10n_test_loader.dart';
import '../actions/hold_to_open_menu.dart';

// Cheat meals had no action row at all, which quietly meant two things: no way
// to offer one to a friend, and — because every cheat meal is auto-shared to
// the circle on save — no way to see or undo that share either.

const _sliders = CheatSlidersPersisted(
  spec: CheatSliderSpec(
    sliders: [
      CheatSlider(
        key: CheatSliderKey.protein,
        label: 'Thịt nướng và hải sản các loại',
        defaultLevel: 2,
        anchors: [
          CheatSliderAnchor(level: 2, label: 'Một ít'),
          CheatSliderAnchor(
            level: 8,
            label: 'Hai đĩa thịt nướng và một phần hải sản',
          ),
        ],
      ),
    ],
    mealSlot: 'dinner',
    confidence: 'medium',
  ),
  levels: {CheatSliderKey.protein: 8},
);

PersistedMeal _cheatMeal({
  CheatSlidersPersisted? sliders = _sliders,
  double? alcohol = 28,
}) => PersistedMeal(
  id: 'm1',
  rawInput:
      'Buffet nướng hải sản cùng gia đình và bạn bè ở Đà Nẵng vào cuối tuần',
  loggedAt: '2026-08-11T12:15:00.000Z',
  alcoholG: alcohol,
  entryMode: 'cheat',
  nutrition: const MealNutrition(
    caloriesKcal: 1400,
    proteinG: 81,
    carbohydrateG: 112,
    fatG: 48,
  ),
  mealItemGroups: const [],
  cheatSliders: sliders,
);

Future<void> _pump(
  WidgetTester tester,
  PersistedMeal meal, {
  VoidCallback? onRemove,
}) async {
  await tester.pumpWidget(
    ProviderScope(
      child: EasyLocalization(
        supportedLocales: const [Locale('en'), Locale('vi')],
        path: 'assets/l10n',
        assetLoader: const FsL10nLoader(),
        fallbackLocale: const Locale('en'),
        child: Builder(
          builder:
              (context) => MaterialApp(
                localizationsDelegates: context.localizationDelegates,
                supportedLocales: context.supportedLocales,
                locale: context.locale,
                home: Scaffold(
                  body: SingleChildScrollView(
                    child: Padding(
                      padding: const EdgeInsets.all(16),
                      child: PersistedMealCard(meal: meal, onRemove: onRemove),
                    ),
                  ),
                ),
              ),
        ),
      ),
    ),
  );
  await tester.pumpAndSettle();
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUpAll(() async {
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(
          const MethodChannel('plugins.flutter.io/shared_preferences'),
          (call) async => call.method == 'getAll' ? <String, Object>{} : null,
        );
    await loadAppFonts();
    await EasyLocalization.ensureInitialized();
  });

  testWidgets('offers the circle toggle the cheat card never had', (
    tester,
  ) async {
    await _pump(tester, _cheatMeal());

    expect(find.byType(PersistedMealShareToCircleButton), findsOneWidget);
  });

  testWidgets('offers the friend share when the sliders are there', (
    tester,
  ) async {
    await _pump(tester, _cheatMeal());

    // By icon, not by widget type: the circle toggle builds its own
    // MealActionIconButton, so a type count cannot tell the two apart.
    expect(find.byIcon(LucideIcons.userPlus300), findsOneWidget);
  });

  testWidgets('hides the friend share when the slider data is gone', (
    tester,
  ) async {
    // Reopening those sliders IS the mechanism — the server refuses without
    // them, so do not offer an action that can only fail.
    await _pump(tester, _cheatMeal(sliders: null));

    expect(find.byIcon(LucideIcons.userPlus300), findsNothing);
    // The circle toggle is unrelated to the sliders and must survive.
    expect(find.byType(PersistedMealShareToCircleButton), findsOneWidget);
  });

  testWidgets('hold offers only removal and waits for confirmation', (
    tester,
  ) async {
    var removed = 0;
    await _pump(tester, _cheatMeal(), onRemove: () => removed++);
    expect(find.byIcon(LucideIcons.trash2300), findsNothing);
    expect(find.byIcon(LucideIcons.rotateCcw300), findsNothing);
    final card = find.byType(PersistedMealCardContent);
    for (final choice in ['Keep', 'Remove']) {
      await holdToOpenMenu(tester, card);
      expect(find.text('Edit'), findsNothing);
      await tester.tap(find.text('Remove'));
      await tester.pumpAndSettle();
      expect(removed, 0);
      await tester.tap(find.text(choice));
      await tester.pumpAndSettle();
    }
    expect(removed, 1);
  });

  testWidgets('keyboard deletion also confirms on meals without sliders', (
    tester,
  ) async {
    var removed = 0;
    await _pump(
      tester,
      _cheatMeal(sliders: null, alcohol: null),
      onRemove: () => removed++,
    );
    expect(find.byIcon(LucideIcons.chevronDown300), findsNothing);
    Focus.of(
      tester.element(find.byType(PersistedMealCardContent)),
    ).requestFocus();
    await tester.pumpAndSettle();
    await tester.sendKeyEvent(LogicalKeyboardKey.delete);
    await tester.pumpAndSettle();
    expect(removed, 0);
    await tester.tap(find.text('Remove'));
    await tester.pumpAndSettle();
    expect(removed, 1);
  });

  testWidgets('alcohol remains available when the saved sliders are missing', (
    tester,
  ) async {
    await _pump(tester, _cheatMeal(sliders: null));
    expect(find.text('Alcohol').hitTestable(), findsNothing);
    await tester.tap(find.byIcon(LucideIcons.chevronDown300));
    await tester.pumpAndSettle();
    expect(find.text('Alcohol').hitTestable(), findsOneWidget);
  });

  testWidgets('a narrow card keeps totals and wraps the chosen portion', (
    tester,
  ) async {
    await tester.binding.setSurfaceSize(const Size(320, 800));
    addTearDown(() => tester.binding.setSurfaceSize(null));
    await _pump(tester, _cheatMeal());
    final card = find.byType(PersistedMealCardContent);
    final closed = tester.getSize(card).height;
    await tester.tapAt(tester.getTopLeft(card) + const Offset(16, 8));
    await tester.pumpAndSettle();
    expect(tester.getSize(card).height, greaterThan(closed));
    final divider = find.descendant(of: card, matching: find.byType(Divider));
    expect(tester.getSize(divider).width, tester.getSize(card).width - 32);
    expect(find.text('Hai đĩa thịt nướng và một phần hải sản'), findsOneWidget);
    expect(find.text('Cheat meal'), findsNothing);
    expect(find.bySemanticsLabel(RegExp('Cheat meal')), findsOneWidget);
    expect(find.byIcon(LucideIcons.pizza300), findsNothing);
    expect(find.text('Alcohol'), findsOneWidget);
    expect(find.text('28g'), findsOneWidget);
    expect(find.textContaining('≈'), findsOneWidget);
    await tester.tap(find.textContaining('≈'));
    await tester.pumpAndSettle();
    expect(tester.getSize(card).height, closed);
    expect(tester.takeException(), isNull);
  });

  testWidgets(
    'keeps the estimate inline and restores all icons when they fit',
    (tester) async {
      addTearDown(() => tester.binding.setSurfaceSize(null));
      await tester.binding.setSurfaceSize(const Size(320, 800));
      await _pump(tester, _cheatMeal());
      for (final width in [320.0, 375.0, 320.0]) {
        await tester.binding.setSurfaceSize(Size(width, 800));
        await tester.pumpAndSettle();
        final kcal = tester.getCenter(find.textContaining('≈'));
        for (final label in ['P 81g', 'C 112g', 'F 48g']) {
          expect(tester.getCenter(find.text(label)).dy, closeTo(kcal.dy, 1));
        }
        for (final icon in [
          FilledIcons.beef,
          FilledIcons.wheat,
          FilledIcons.droplet,
        ]) {
          expect(
            find.byIcon(icon),
            width == 320 ? findsNothing : findsOneWidget,
          );
        }
        expect(tester.takeException(), isNull);
      }
    },
  );
}
