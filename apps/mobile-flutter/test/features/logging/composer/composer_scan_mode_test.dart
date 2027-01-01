import 'dart:async';

import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mobile_scanner/mobile_scanner.dart';

import 'package:kallo_mobile/features/logging/logic/meal_log_mode.dart';
import 'package:kallo_mobile/features/logging/logic/scan/camera/teardown.dart';
import 'package:kallo_mobile/features/logging/widgets/relog/mention_text_controller.dart';
import 'package:kallo_mobile/features/logging/widgets/sheets/scan/screen.dart';
import 'package:kallo_mobile/features/logging/logic/composer/feed_sheets.dart';

import '../../../l10n_test_loader.dart';
import '../scan/fake_scanner_platform.dart';
import 'package:kallo_mobile/features/logging/logic/relog/scan_purpose.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  late FakeScannerPlatform scanner;
  late MentionTextEditingController composer;

  setUpAll(() async {
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(
          const MethodChannel('plugins.flutter.io/shared_preferences'),
          (call) async => call.method == 'getAll' ? <String, Object>{} : null,
        );
    await EasyLocalization.ensureInitialized();
  });

  setUp(() {
    ScanCameraReleases.reset();
    scanner = FakeScannerPlatform();
    MobileScannerPlatform.instance = scanner;
    composer = MentionTextEditingController();
    addTearDown(scanner.barcodes.close);
    addTearDown(composer.dispose);
  });

  Future<ScanScreen> openScan(WidgetTester tester, MealLogMode mode) async {
    late BuildContext hostContext;
    await tester.pumpWidget(
      ProviderScope(
        child: EasyLocalization(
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
                  home: Builder(
                    builder: (context) {
                      hostContext = context;
                      return const Scaffold(body: SizedBox.expand());
                    },
                  ),
                ),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();

    final sheets = FeedSheets(
      context: hostContext,
      userId: 'user-1',
      date: '2026-09-09',
      mode: mode,
      focusComposer: () {},
      composer: composer,
      onLogged: () {},
    );
    unawaited(sheets.openBarcode());
    await tester.pumpAndSettle();

    return tester.widget<ScanScreen>(find.byType(ScanScreen));
  }

  for (final empty in ['', '   ']) {
    testWidgets(
      'an Instant draft of length ${empty.length} with no words logs separately',
      (tester) async {
        composer.text = empty;
        final branch = await openScan(tester, MealLogMode.normal);
        expect(branch.purpose, ScanPurpose.log);
      },
    );
  }

  testWidgets('Scan product adds a pick to an unfinished Instant meal', (
    tester,
  ) async {
    composer.text = 'coffee with ';
    final branch = await openScan(tester, MealLogMode.normal);
    expect(branch.purpose, ScanPurpose.pick);
  });

  testWidgets('cheat mode logs the product on the spot instead', (
    tester,
  ) async {
    composer.text = 'buffet';
    final branch = await openScan(tester, MealLogMode.cheat);
    expect(
      branch.purpose,
      ScanPurpose.log,
      reason: 'a pick cannot ride a cheat submit — it would arrive as prose',
    );
  });
}
