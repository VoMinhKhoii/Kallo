import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/features/logging/widgets/sheets/scan/camera/mode_chip.dart';
import 'package:kallo_mobile/services/billing/entitlement_state.dart';
import 'package:kallo_mobile/services/billing/feature_lock.dart';
import 'package:kallo_mobile/shared/widgets/badges/premium_chip.dart';

import '../../../app_fonts.dart';
import '../../../l10n_test_loader.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpL10nBinding();
  setUpAll(loadAppFonts);

  Future<void> pumpChip(
    WidgetTester tester, {
    required Locale locale,
    required double screenWidth,
    required bool locked,
  }) async {
    tester.view.physicalSize = Size(screenWidth * 2, 1136);
    tester.view.devicePixelRatio = 2;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          premiumLockProvider(
            PremiumFeature.labelScan,
          ).overrideWithValue(locked),
        ],
        child: EasyLocalization(
          supportedLocales: const [Locale('en'), Locale('vi')],
          path: 'assets/l10n',
          startLocale: locale,
          fallbackLocale: const Locale('en'),
          assetLoader: const FsL10nLoader(),
          child: Builder(
            builder:
                (context) => MaterialApp(
                  localizationsDelegates: context.localizationDelegates,
                  supportedLocales: context.supportedLocales,
                  locale: context.locale,
                  home: Scaffold(
                    backgroundColor: Colors.black,
                    body: Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 16),
                      child: Center(
                        child: Column(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            ScanModeChip(
                              value: ScanType.barcode,
                              onChange: (_) {},
                            ),
                          ],
                        ),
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

  double drawnScale(WidgetTester tester, String label) {
    final text = find.text(label);
    return tester.getRect(text).height / tester.getSize(text).height;
  }

  for (final (locale, label) in [
    (const Locale('vi'), 'Dinh dưỡng'),
    (const Locale('en'), 'Nutrition'),
  ]) {
    testWidgets(
      'a free plan fits the switch and the Premium chip on a 320pt screen '
      '(${locale.languageCode})',
      (tester) async {
        await pumpChip(tester, locale: locale, screenWidth: 320, locked: true);
        expect(tester.takeException(), isNull);
        expect(find.byType(PremiumChip), findsOneWidget);
        final chip = tester.getRect(find.byType(ScanModeChip));
        expect(chip.left, greaterThanOrEqualTo(16));
        expect(chip.right, lessThanOrEqualTo(304));
        expect(
          tester.getRect(find.byType(PremiumChip)).right,
          lessThanOrEqualTo(chip.right),
        );
        expect(drawnScale(tester, label), greaterThanOrEqualTo(0.85));
      },
    );
  }

  testWidgets('a phone-width screen draws the labels at full size', (
    tester,
  ) async {
    await pumpChip(
      tester,
      locale: const Locale('vi'),
      screenWidth: 390,
      locked: true,
    );
    expect(tester.takeException(), isNull);
    expect(drawnScale(tester, 'Dinh dưỡng'), closeTo(1, 0.001));
    expect(drawnScale(tester, 'Mã vạch'), closeTo(1, 0.001));
  });
}
