import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/shared/widgets/badges/premium_chip.dart';
import 'package:kallo_mobile/theme/kallo_colors.dart';

import '../../../l10n_test_loader.dart';

/// The approved round-6 spec for the soft-blue Premium chip.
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

  Future<void> pump(WidgetTester tester, Widget child) async {
    await tester.pumpWidget(
      EasyLocalization(
        supportedLocales: const [Locale('en')],
        path: 'assets/l10n',
        fallbackLocale: const Locale('en'),
        assetLoader: const FsL10nLoader(),
        child: Builder(
          builder:
              (context) => MaterialApp(
                localizationsDelegates: context.localizationDelegates,
                supportedLocales: context.supportedLocales,
                locale: context.locale,
                home: Scaffold(body: Center(child: child)),
              ),
        ),
      ),
    );
    await tester.pumpAndSettle();
  }

  testWidgets('chip: 18pt soft-blue pill reading "Premium" at 11/600', (
    tester,
  ) async {
    await pump(tester, const PremiumChip());

    final label = tester.widget<Text>(find.text('Premium'));
    expect(label.style!.fontSize, 11);
    expect(label.style!.fontWeight, FontWeight.w600);
    expect(label.style!.color, KalloColors.premiumChipText);
    expect(label.style!.color, const Color(0xFF2F5FD0));

    expect(tester.getSize(find.byType(PremiumChip)).height, 18);
    final box =
        tester
                .widget<Container>(
                  find.descendant(
                    of: find.byType(PremiumChip),
                    matching: find.byType(Container),
                  ),
                )
                .decoration!
            as BoxDecoration;
    expect(box.color, const Color(0xFFF5F8FE));
    expect((box.border! as Border).top.color, const Color(0xFFA9C1F0));
    expect((box.border! as Border).top.width, 1);
  });
}
