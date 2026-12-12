import 'dart:math';

import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/features/logging/data/logging_models.dart';
import 'package:kallo_mobile/features/logging/logic/rounding/rounded_rows.dart';
import 'package:kallo_mobile/features/logging/widgets/entry/meal_entry_body.dart';
import 'package:kallo_mobile/features/logging/widgets/persisted/persisted_meal_expanded_details.dart';
import 'package:kallo_mobile/models/logging/meal.dart';

import '../../../l10n_test_loader.dart';

double _sum(List<double?> values) => values.fold(0, (acc, v) => acc + (v ?? 0));

const _tc7Items = [
  MealItem(
    id: 'i1',
    name: 'Rice',
    quantity: 200,
    unit: 'g',
    macros: MacroBreakdown(
      calories: 121.4,
      protein: 10.5,
      carbs: 3.3,
      fat: 8.4,
    ),
  ),
  MealItem(
    id: 'i2',
    name: 'Pork',
    quantity: 150,
    unit: 'g',
    macros: MacroBreakdown(
      calories: 291.3,
      protein: 20.5,
      carbs: 30.3,
      fat: 8.3,
    ),
  ),
  MealItem(
    id: 'i3',
    name: 'Soup',
    quantity: 250,
    unit: 'g',
    macros: MacroBreakdown(calories: 46.4, protein: 1.2, carbs: 5.4, fat: 7.8),
  ),
];

const _tc7Total = MacroBreakdown(
  calories: 459.1,
  protein: 32.2,
  carbs: 39,
  fat: 24.5,
);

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
          home: Scaffold(
            body: SizedBox(
              width: 366,
              child: SingleChildScrollView(child: child),
            ),
          ),
        ),
  ),
);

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

  group('roundToTotal', () {
    test('fixes the TC7 card: rows read 458 under a 459 total', () {
      const kcal = [121.4, 291.3, 46.4];
      expect(kcal.map((v) => v.round()), [121, 291, 46]);
      expect(roundToTotal(kcal, _sum(kcal)), [122, 291, 46]);
    });

    test('gives the fat remainder to the largest fractions', () {
      expect(roundToTotal([8.4, 8.3, 7.8], 24.5), [9, 8, 8]);
    });

    test('breaks equal fractions by row order', () {
      expect(roundToTotal([1.5, 1.5, 1.5], 4.5), [2, 2, 1]);
      expect(roundToTotal([46.4, 121.4], 167.8), [47, 121]);
    });

    test('ignores float noise on a .5 boundary', () {
      expect(roundToTotal([0.1 + 0.2 + 2.2, 2.5], 5), [3, 2]);
      expect(roundToTotal([2.5, 0.1 + 0.2 + 2.2], 5), [3, 2]);
    });

    test('keeps unknown rows unknown and allocates across the rest', () {
      expect(roundToTotal([null, 1.6, 1.6], 3.2), [null, 2, 1]);
    });

    test('rounds each row alone when the total is unknown or not the sum', () {
      expect(roundToTotal([1.6, 1.6], null), [2, 2]);
      expect(roundToTotal([10.2, 20.2], 50), [10, 20]);
      expect(roundToTotal([10.2, 20.2], 10), [10, 20]);
    });

    test('property: rows sum to the shown total and move by under 1', () {
      final random = Random(20261213);
      for (var run = 0; run < 5000; run++) {
        final count = 1 + random.nextInt(12);
        final scale = random.nextBool() ? 60 : 900;
        final values = [
          for (var i = 0; i < count; i++)
            random.nextDouble() < 0.1
                ? (random.nextDouble() * scale * 2).round() / 2
                : (random.nextDouble() * scale * 10).round() / 10,
        ];
        final total = _sum(values);
        final rounded = roundToTotal(values, total);
        expect(_sum(rounded), total.round());
        for (var i = 0; i < count; i++) {
          expect(rounded[i]! % 1, 0);
          expect((rounded[i]! - values[i]).abs(), lessThan(1));
        }
        expect(roundToTotal(values, total), rounded);
      }
    });

    test('matches the web allocator on the shared cases', () {
      final shown = roundMacroRows([
        for (final i in _tc7Items) i.macros,
      ], _tc7Total);
      expect([for (final r in shown) r.calories], [122, 291, 46]);
      expect([for (final r in shown) r.fat], [9, 8, 8]);
      expect(_sum([for (final r in shown) r.protein]), 32);
      expect(_sum([for (final r in shown) r.carbs]), 39);
    });
  });

  testWidgets('the draft card rows add up to its Total', (tester) async {
    await tester.pumpWidget(
      _wrap(
        MealEntryBody(
          rawInput: 'rice, pork, soup',
          items: _tc7Items,
          totals: _tc7Total,
          revealing: false,
          animateIn: false,
          countUp: false,
          onOpen: (_) {},
        ),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('122 kcal'), findsOneWidget);
    expect(find.text('291 kcal'), findsOneWidget);
    expect(find.text('46 kcal'), findsOneWidget);
    expect(find.text('459 kcal'), findsOneWidget);
    expect(find.text('121 kcal'), findsNothing);
  });

  testWidgets('the saved card rows add up to the meal total', (tester) async {
    const meal = PersistedMeal(
      id: 'm1',
      rawInput: 'rice, pork, soup',
      loggedAt: '2026-12-13T12:00:00.000Z',
      nutrition: MealNutrition(
        caloriesKcal: 459.1,
        proteinG: 32.2,
        carbohydrateG: 39,
        fatG: 24.5,
      ),
      mealItemGroups: [
        PersistedMealItemGroup(
          name: 'Rice',
          order: 0,
          nutrition: MealNutrition(
            caloriesKcal: 121.4,
            proteinG: 10.5,
            carbohydrateG: 3.3,
            fatG: 8.4,
          ),
          ingredients: [],
        ),
        PersistedMealItemGroup(
          name: 'Pork',
          order: 1,
          nutrition: MealNutrition(
            caloriesKcal: 291.3,
            proteinG: 20.5,
            carbohydrateG: 30.3,
            fatG: 8.3,
          ),
          ingredients: [],
        ),
        PersistedMealItemGroup(
          name: 'Soup',
          order: 2,
          nutrition: MealNutrition(
            caloriesKcal: 46.4,
            proteinG: 1.2,
            carbohydrateG: 5.4,
            fatG: 7.8,
          ),
          ingredients: [],
        ),
      ],
    );
    await tester.pumpWidget(
      _wrap(const PersistedMealExpandedDetails(meal: meal)),
    );
    await tester.pumpAndSettle();
    expect(find.text('122 kcal'), findsOneWidget);
    expect(find.text('291 kcal'), findsOneWidget);
    expect(find.text('46 kcal'), findsOneWidget);
    expect(find.text('9g'), findsOneWidget);
  });

  test('sumRounded adds the figure each meal shows', () {
    expect((300.4 * 3).round(), 901);
    expect(sumRounded([300.4, 300.4, 300.4]), 900);
    expect(sumRounded([2.6, null, 1.5]), 5);
    expect(sumRounded(const []), 0);
  });
}
