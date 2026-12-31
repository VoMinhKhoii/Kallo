import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:kallo_mobile/features/logging/data/logging_models.dart';
import 'package:kallo_mobile/features/logging/widgets/persisted/persisted_meal_actions.dart';
import 'package:kallo_mobile/services/billing/entitlement_state.dart';
import 'package:kallo_mobile/services/billing/feature_lock.dart';
import 'package:kallo_mobile/shared/widgets/badges/premium_chip.dart';

import '../../../l10n_test_loader.dart';

const _meal = PersistedMeal(
  id: 'm1',
  rawInput: 'iced latte',
  loggedAt: '2026-10-23T12:40:00Z',
  nutrition: MealNutrition(caloriesKcal: 190),
  mealItemGroups: [
    PersistedMealItemGroup(
      name: 'Iced latte',
      order: 0,
      nutrition: MealNutrition(caloriesKcal: 190),
      ingredients: [],
    ),
  ],
);

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpL10nBinding();

  for (final label in ['Log again', 'Send to friends']) {
    testWidgets('a locked "$label" shows no marker and opens the paywall', (
      tester,
    ) async {
      var logged = false;
      final router = GoRouter(
        routes: [
          GoRoute(
            path: '/',
            builder:
                (_, _) => Scaffold(
                  body: PersistedMealActions(
                    meal: _meal,
                    onLogAgain: () async => logged = true,
                  ),
                ),
          ),
          GoRoute(
            path: '/paywall',
            builder: (_, _) => const Scaffold(body: Text('paywall page')),
          ),
        ],
      );
      addTearDown(router.dispose);
      await tester.pumpWidget(
        ProviderScope(
          overrides: [
            premiumLockProvider(PremiumFeature.relog).overrideWithValue(true),
            premiumLockProvider(
              PremiumFeature.copySplit,
            ).overrideWithValue(true),
          ],
          child: EasyLocalization(
            supportedLocales: const [Locale('en')],
            path: 'assets/l10n',
            fallbackLocale: const Locale('en'),
            assetLoader: const FsL10nLoader(),
            child: Builder(
              builder:
                  (context) => MaterialApp.router(
                    localizationsDelegates: context.localizationDelegates,
                    supportedLocales: context.supportedLocales,
                    locale: context.locale,
                    routerConfig: router,
                  ),
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.byType(PremiumChip), findsNothing);
      await tester.tap(find.bySemanticsLabel(label));
      await tester.pumpAndSettle();
      expect(find.text('paywall page'), findsOneWidget);
      expect(logged, isFalse);
    });
  }
}
