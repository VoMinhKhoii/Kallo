import 'dart:async';

import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/cupertino.dart' show CupertinoActivityIndicator;
import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import 'package:kallo_mobile/features/logging/data/logging_models.dart';
import 'package:kallo_mobile/features/logging/logic/meal_edit/meal_edit_draft.dart';
import 'package:kallo_mobile/features/logging/logic/meal_edit/meal_edit_sources.dart';
import 'package:kallo_mobile/features/logging/widgets/meal_edit/meal_edit_sheet.dart';
import 'package:kallo_mobile/features/logging/widgets/meal_edit/meal_edit_size_row.dart';
import 'package:kallo_mobile/features/logging/widgets/portion/ruler/portion_ruler_control.dart';
import 'package:kallo_mobile/models/logging/meal.dart';
import 'package:kallo_mobile/models/nutrition/vessel.dart';
import 'package:kallo_mobile/shared/logic/macro_composition.dart';
import 'package:kallo_mobile/shared/widgets/nutrition/composition_bar.dart';

import '../../../l10n_test_loader.dart';

// `FsL10nLoader` is mandatory: the default loader isolate-decodes en.json
// (>50 KiB) and the reply never arrives inside a widget test's fake-async zone.
Widget _wrap(Widget child) => EasyLocalization(
  supportedLocales: const [Locale('en'), Locale('vi')],
  path: 'assets/l10n',
  fallbackLocale: const Locale('en'),
  assetLoader: const FsL10nLoader(),
  child: Builder(
    builder:
        (context) => MaterialApp(
          localizationsDelegates: context.localizationDelegates,
          supportedLocales: context.supportedLocales,
          locale: context.locale,
          home: Scaffold(body: child),
        ),
  ),
);

const _fish = PieceVessel(tier: 3, count: 1, kind: PieceKind.fish);
const _bowl = ContainerVessel(
  family: ContainerFamily.bowl,
  tier: 2,
  dishClass: DishClass.soup,
);

List<MealItem> _staged(
  ClientVessel vessel,
  double grams, {
  String name = 'Cá kho',
}) => [
  MealItem(
    id: 'a',
    name: name,
    quantity: grams,
    unit: 'g',
    macros: const MacroBreakdown(calories: 300, protein: 30, carbs: 4, fat: 6),
    vessel: vessel,
  ),
];

/// Opens the sheet from a button and records every commit it makes.
Future<List<MealEditDraft>> _open(
  WidgetTester tester,
  MealEditDraft draft, {
  String? openOnDish,
  Future<void> Function(MealEditDraft)? onCommit,
}) async {
  final commits = <MealEditDraft>[];
  await tester.pumpWidget(
    _wrap(
      Builder(
        builder:
            (context) => TextButton(
              onPressed:
                  () => showMealEditSheet(
                    context,
                    draft: draft,
                    commitLabel: 'Done',
                    openOnDish: openOnDish,
                    onCommit:
                        onCommit ??
                        (d) async {
                          commits.add(d);
                        },
                  ),
              child: const Text('open'),
            ),
      ),
    ),
  );
  await tester.pumpAndSettle();
  await tester.tap(find.text('open'));
  await tester.pumpAndSettle();
  return commits;
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUpAll(() async {
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(
          const MethodChannel('plugins.flutter.io/shared_preferences'),
          (call) async => call.method == 'getAll' ? <String, Object>{} : null,
        );
    await EasyLocalization.ensureInitialized();
  });

  testWidgets('shows the whole meal, then each dish with its controls', (
    tester,
  ) async {
    final items = _staged(_fish, 150);
    await _open(tester, draftFromStaged(items, items));
    expect(find.text('Edit meal'), findsOneWidget);
    expect(find.text('300'), findsOneWidget); // the hero kcal
    expect(find.text('Whole meal'), findsOneWidget);
    expect(find.text('Servings'), findsOneWidget);
    expect(find.text('Amount'), findsOneWidget);
    expect(find.text('150 g'), findsWidgets); // Amount, and a tick on the ruler
    expect(find.text('Size'), findsOneWidget);
    expect(find.text('Medium cut'), findsOneWidget);

    // Under the bar: each figure centred in its own third — the space either
    // side of every figure is equal, whatever its width ("P 30g" against
    // "F 6g").
    final bar = tester.getRect(find.byType(CompositionBar));
    double centre(String key, String label) =>
        (tester.getRect(find.byIcon(kMacroIcons[key]!)).left +
            tester.getRect(find.text(label)).right) /
        2;
    final third = bar.width / 3;
    expect(
      centre('protein', 'P 30g'),
      moreOrLessEquals(bar.left + third / 2, epsilon: 0.5),
    );
    expect(
      centre('carbohydrate', 'C 4g'),
      moreOrLessEquals(bar.center.dx, epsilon: 0.5),
    );
    expect(
      centre('fat', 'F 6g'),
      moreOrLessEquals(bar.right - third / 2, epsilon: 0.5),
    );

    // The vessels are out with nothing to tap, and the tier name sits at the
    // row's end, not halfway along it. Measured on the GLYPHS: the Text's own
    // box spans the whole slot however the words inside it are aligned.
    expect(find.byIcon(LucideIcons.chevronDown300), findsNothing);
    expect(find.byType(PortionRulerControl), findsOneWidget);
    final paragraph = tester.renderObject<RenderParagraph>(
      find.text('Medium cut'),
    );
    final glyphs = paragraph.getBoxesForSelection(
      const TextSelection(baseOffset: 0, extentOffset: 'Medium cut'.length),
    );
    final inkRight = paragraph.localToGlobal(Offset(glyphs.last.right, 0)).dx;
    final row = tester.getRect(find.byType(MealEditSizeRow));
    expect(row.right - inkRight, lessThanOrEqualTo(8));
  });

  testWidgets('a missing macro keeps its third empty, never shifts the rest', (
    tester,
  ) async {
    const meal = PersistedMeal(
      id: 'm',
      rawInput: 'x',
      loggedAt: '2026-10-23T12:00:00Z',
      nutrition: MealNutrition(),
      mealItemGroups: [
        PersistedMealItemGroup(
          name: 'Rice',
          order: 0,
          nutrition: MealNutrition(),
          ingredients: [
            PersistedIngredient(
              id: 'rice',
              ingredientName: 'rice',
              estimatedGrams: 200,
              userFacingUnit: 'g',
              // No fat recorded: F has no figure, but its third stays.
              nutrition: MealNutrition(
                caloriesKcal: 260,
                proteinG: 5,
                carbohydrateG: 56,
              ),
            ),
          ],
        ),
      ],
    );
    await _open(tester, draftFromPersisted(meal));
    final bar = tester.getRect(find.byType(CompositionBar));
    final third = bar.width / 3;
    final p = tester.getRect(find.byIcon(kMacroIcons['protein']!)).left;
    final c = tester.getRect(find.byIcon(kMacroIcons['carbohydrate']!)).left;
    expect(p, lessThan(bar.left + third));
    expect(c, greaterThan(bar.left + third));
    expect(c, lessThan(bar.left + 2 * third));
    expect(find.byIcon(kMacroIcons['fat']!), findsNothing);
  });

  testWidgets('Whole meal doubles every dish and the total follows', (
    tester,
  ) async {
    final items = _staged(_fish, 150);
    await _open(tester, draftFromStaged(items, items));
    await tester.tap(find.bySemanticsLabel('More of the whole meal'));
    await tester.pumpAndSettle();
    await tester.tap(find.bySemanticsLabel('More of the whole meal'));
    await tester.pumpAndSettle();
    expect(find.text('2×'), findsNWidgets(2)); // Whole meal and Servings
    expect(find.text('300 g'), findsWidgets); // Amount, and the Size line
    expect(find.text('600'), findsOneWidget);
  });

  testWidgets('the vessels need no tap to reach; one moves the amount', (
    tester,
  ) async {
    final items = _staged(_fish, 150);
    final commits = await _open(tester, draftFromStaged(items, items));
    final fillet = find.bySemanticsLabel('fillet (250 g)');
    await tester.ensureVisible(fillet);
    await tester.pumpAndSettle();
    await tester.tap(fillet);
    await tester.pumpAndSettle();
    expect(find.text('250 g'), findsWidgets); // Amount, and the tick under it
    expect(find.text('Fillet'), findsOneWidget);

    await tester.tap(find.text('Done'));
    await tester.pumpAndSettle();
    expect(commits, hasLength(1));
    final out = stagedItemsFrom(commits.single, items, 'en');
    expect(out.single.quantity, 250);
    // 250 g is tier 4 — the tier the UI actually claimed.
    expect((out.single.vessel! as PieceVessel).tier, 4);
    expect(find.text('Edit meal'), findsNothing);
  });

  testWidgets('VoiceOver can activate the steppers', (tester) async {
    final handle = tester.ensureSemantics();
    final items = _staged(_fish, 150);
    await _open(tester, draftFromStaged(items, items));
    // The screen-reader gesture, not a synthetic tap on the button's rect.
    tester.semantics.tap(find.semantics.byLabel('More of the whole meal'));
    await tester.pumpAndSettle();
    expect(find.text('1.5×'), findsNWidgets(2));
    handle.dispose();
  });

  testWidgets('a container dish names the bowl its grams claim', (
    tester,
  ) async {
    // A 700 ml medium bowl of soup resolves to ~515 g at the tier-2 anchor.
    final items = _staged(_bowl, 515);
    await _open(tester, draftFromStaged(items, items));
    expect(find.text('Medium bowl'), findsOneWidget);
    expect(find.bySemanticsLabel(RegExp('medium bowl')), findsWidgets);
  });

  testWidgets('closing the sheet commits nothing', (tester) async {
    final items = _staged(_fish, 150);
    final commits = await _open(tester, draftFromStaged(items, items));
    await tester.tap(find.bySemanticsLabel('More of the whole meal'));
    await tester.pumpAndSettle();
    await tester.tapAt(const Offset(20, 20)); // the barrier
    await tester.pumpAndSettle();
    expect(find.text('Edit meal'), findsNothing);
    expect(commits, isEmpty);
  });

  for (final pair in [
    ('chicken burrito bowl', 'Chicken burrito bowl'),
    ('đậu hũ', 'Đậu hũ'),
    ('iPro shake', 'iPro shake'),
  ]) {
    testWidgets('displays ${pair.$2} without renaming the dish', (
      tester,
    ) async {
      final items = _staged(_fish, 150, name: pair.$1);
      final commits = await _open(tester, draftFromStaged(items, items));
      expect(find.text(pair.$2), findsOneWidget);
      await tester.tap(find.text('Done'));
      await tester.pumpAndSettle();
      expect(commits.single.dishes.single.name, pair.$1);
    });
  }

  testWidgets('a save in flight cannot be dismissed', (tester) async {
    final items = _staged(_fish, 150);
    final pending = Completer<void>();
    await _open(
      tester,
      draftFromStaged(items, items),
      onCommit: (_) => pending.future,
    );
    final center = tester.getCenter(find.text('Done'));
    await tester.tap(find.text('Done'));
    await tester.pump();
    expect(tester.getCenter(find.byType(CupertinoActivityIndicator)), center);
    await tester.tapAt(const Offset(20, 20)); // the barrier
    await tester.pump(const Duration(milliseconds: 400));
    expect(find.text('Edit meal'), findsOneWidget);
    pending.completeError(Exception('offline'));
    await tester.pumpAndSettle();
    expect(find.byType(CupertinoActivityIndicator), findsNothing);
    expect(find.text('Edit meal'), findsOneWidget, reason: 'kept to retry');
  });

  testWidgets('opening onto a lower dish scrolls its ruler into view', (
    tester,
  ) async {
    tester.view.devicePixelRatio = 1;
    tester.view.physicalSize = const Size(390, 700);
    addTearDown(tester.view.reset);
    final items = [
      for (final id in ['a', 'b', 'c', 'd'])
        MealItem(
          id: id,
          name: 'Dish $id',
          quantity: 150,
          unit: 'g',
          macros: const MacroBreakdown(
            calories: 300,
            protein: 30,
            carbs: 4,
            fat: 6,
          ),
          vessel: _fish,
        ),
    ];
    await _open(tester, draftFromStaged(items, items), openOnDish: 'd');
    final ruler = tester.getRect(find.byType(PortionRulerControl).last);
    expect(ruler.bottom, lessThanOrEqualTo(700));
    expect(ruler.top, greaterThanOrEqualTo(0));
  });

  testWidgets('a failed save keeps the sheet open to retry', (tester) async {
    final items = _staged(_fish, 150);
    var calls = 0;
    await _open(
      tester,
      draftFromStaged(items, items),
      onCommit: (_) async {
        calls++;
        if (calls <= 2) throw Exception('offline');
      },
    );
    await tester.tap(find.text('Done'));
    await tester.pumpAndSettle();
    expect(calls, 1);
    expect(find.text('Edit meal'), findsOneWidget);
    final error = find.text(
      'Couldn’t confirm the changes. Your edits are still here.',
    );
    expect(error, findsOneWidget);
    expect(
      tester.getTopLeft(error).dy,
      greaterThan(tester.getBottomLeft(find.text('Edit meal')).dy),
    );
    await tester.tap(find.bySemanticsLabel('More of the whole meal'));
    await tester.pumpAndSettle();
    expect(error, findsNothing);
    await tester.tap(find.text('Done'));
    await tester.pumpAndSettle();
    expect(error, findsOneWidget);
    expect(find.text('1.5×'), findsWidgets);
    await tester.tap(find.text('Done'));
    await tester.pumpAndSettle();
    expect(calls, 3);
    expect(find.text('Edit meal'), findsNothing);
  });

  testWidgets('on a saved meal, minus at a quarter serving offers to remove', (
    tester,
  ) async {
    const meal = PersistedMeal(
      id: 'm',
      rawInput: 'lunch',
      loggedAt: '2026-10-23T12:00:00Z',
      nutrition: MealNutrition(),
      mealItemGroups: [
        PersistedMealItemGroup(
          name: 'Rice',
          order: 0,
          nutrition: MealNutrition(),
          ingredients: [
            PersistedIngredient(
              id: 'rice',
              ingredientName: 'rice',
              estimatedGrams: 200,
              userFacingUnit: 'g',
              nutrition: MealNutrition(caloriesKcal: 260),
            ),
          ],
        ),
        PersistedMealItemGroup(
          name: 'Latte',
          order: 1,
          nutrition: MealNutrition(),
          ingredients: [
            PersistedIngredient(
              id: 'latte',
              ingredientName: 'latte',
              estimatedGrams: 350,
              userFacingUnit: 'ml',
              nutrition: MealNutrition(caloriesKcal: 190),
            ),
          ],
        ),
      ],
    );
    final commits = await _open(tester, draftFromPersisted(meal));
    expect(find.text('350 ml'), findsOneWidget);
    await tester.ensureVisible(
      find.bySemanticsLabel('One less serving of Latte'),
    );
    await tester.pumpAndSettle();
    for (var i = 0; i < 5; i++) {
      await tester.tap(find.bySemanticsLabel('One less serving of Latte'));
      await tester.pumpAndSettle();
    }
    await tester.tap(find.bySemanticsLabel('Remove Latte'));
    await tester.pumpAndSettle();
    expect(find.text('Latte'), findsNothing);

    await tester.tap(find.text('Done'));
    await tester.pumpAndSettle();
    final out = persistedEditFrom(meal, commits.single);
    expect(out.removeIds, ['latte']);
    expect(out.edits, isEmpty);
  });

  testWidgets(
    'per-serving meal hides Amount and scales down to 0.5× and 1/3×',
    (tester) async {
      const meal = PersistedMeal(
        id: 'm',
        rawInput: 'Mini Wontons (1 serving)',
        loggedAt: '2026-10-23T12:00:00Z',
        nutrition: MealNutrition(caloriesKcal: 210),
        mealItemGroups: [
          PersistedMealItemGroup(
            name: 'Mini Wontons',
            order: 0,
            nutrition: MealNutrition(caloriesKcal: 210),
            ingredients: [
              PersistedIngredient(
                id: 'wontons',
                ingredientName: 'Mini Wontons',
                estimatedGrams: 1,
                userFacingUnit: 'serving',
                nutrition: MealNutrition(
                  caloriesKcal: 210,
                  proteinG: 13,
                  carbohydrateG: 31,
                  fatG: 5,
                ),
              ),
            ],
          ),
        ],
      );
      final commits = await _open(tester, draftFromPersisted(meal));
      expect(find.text('Amount'), findsNothing);
      expect(find.text('1 g'), findsNothing);

      for (var i = 0; i < 3; i++) {
        await tester.tap(find.bySemanticsLabel('Less of the whole meal'));
        await tester.pumpAndSettle();
      }
      expect(find.text('0.5×'), findsNWidgets(2));
      expect(find.text('105'), findsOneWidget);

      await tester.tap(find.bySemanticsLabel('Less of the whole meal'));
      await tester.pumpAndSettle();
      expect(find.text('1/3×'), findsNWidgets(2));
      expect(find.text('70'), findsOneWidget);

      await tester.tap(find.text('Done'));
      await tester.pumpAndSettle();
      final out = persistedEditFrom(meal, commits.single);
      expect(out.edits, [
        {'id': 'wontons', 'newGrams': 0.333},
      ]);
    },
  );

  testWidgets('dish calories add up to the whole meal', (tester) async {
    MealItem dish(String id, double kcal) => MealItem(
      id: id,
      name: 'Dish $id',
      quantity: 100,
      unit: 'g',
      macros: MacroBreakdown(calories: kcal, protein: 1, carbs: 1, fat: 1),
    );
    final items = [dish('a', 121.4), dish('b', 291.3), dish('c', 46.4)];
    await _open(tester, draftFromStaged(items, items));
    expect(find.text('459'), findsOneWidget);
    for (final kcal in ['122 kcal', '291 kcal', '46 kcal']) {
      expect(find.text(kcal, skipOffstage: false), findsOneWidget);
    }
  });
}
