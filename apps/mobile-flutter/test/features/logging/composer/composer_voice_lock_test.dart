import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:kallo_mobile/features/logging/logic/composer/composer_modes.dart';
import 'package:kallo_mobile/features/logging/widgets/composer/meal_input.dart';
import 'package:kallo_mobile/services/analytics/analytics.dart';
import 'package:kallo_mobile/services/billing/feature_lock.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../../app_fonts.dart';
import '../../../l10n_test_loader.dart';
import 'composer_modes_fixture.dart';

class _Events extends Fake implements Analytics {
  final sent = <Map<String, Object>?>[];

  @override
  Future<void> capture(String event, {Map<String, Object>? properties}) async {
    sent.add(properties);
  }
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(() async {
    await initComposerTests();
    await loadAppFonts();
  });

  for (final locked in [true, false]) {
    testWidgets('the microphone ${locked ? 'sells' : 'records'}', (
      tester,
    ) async {
      final events = _Events();
      var recorded = 0;
      final router = GoRouter(
        routes: [
          GoRoute(
            path: '/',
            builder:
                (_, _) => Material(
                  child: Align(
                    alignment: Alignment.bottomCenter,
                    child: Consumer(
                      builder:
                          (_, ref, _) => MealInput(
                            controller: MealInputController(),
                            onSubmit: (_) {},
                            modes: watchComposerModes(
                              ref,
                              onManual: () {},
                              onScan: () {},
                              onVoice: () => recorded++,
                            ),
                          ),
                    ),
                  ),
                ),
          ),
          GoRoute(
            path: '/paywall',
            builder: (_, _) => const Material(child: Text('paywall')),
          ),
        ],
      );
      addTearDown(router.dispose);
      await tester.pumpWidget(
        ProviderScope(
          overrides: [
            analyticsProvider.overrideWithValue(events),
            voicePaywallProvider.overrideWithValue(locked),
            premiumLockProvider.overrideWith((_, _) => locked),
          ],
          child: EasyLocalization(
            supportedLocales: const [Locale('en')],
            path: 'assets/l10n',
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
      await tester.tap(find.byIcon(LucideIcons.mic300));
      await tester.pumpAndSettle();
      expect(find.text('paywall'), locked ? findsOneWidget : findsNothing);
      expect(recorded, locked ? 0 : 1);
      expect(
        events.sent,
        locked
            ? [
              {'stage': 'opened'},
              {'stage': 'failed', 'reason': 'paid'},
            ]
            : isEmpty,
      );
    });
  }
}
