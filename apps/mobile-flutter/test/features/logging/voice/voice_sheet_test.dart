import 'dart:async';

import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/cupertino.dart'
    show CupertinoCheckbox, CupertinoTextField;
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:kallo_mobile/features/logging/logic/voice/voice_recorder.dart';
import 'package:kallo_mobile/features/logging/widgets/sheets/quick_log_sheet.dart';
import 'package:kallo_mobile/features/logging/widgets/voice/voice_sheet.dart';
import 'package:kallo_mobile/features/privacy/data/ai_consent_providers.dart';
import 'package:kallo_mobile/services/auth/session_provider.dart';
import 'package:kallo_mobile/services/billing/entitlements_provider.dart';
import 'package:kallo_mobile/services/http/api_client.dart';
import 'package:kallo_mobile/services/voice/meal_voice_api.dart';

import '../../../app_fonts.dart';
import '../../../l10n_test_loader.dart';
import 'voice_fakes.dart';

class _BillingApi extends Fake implements ApiClient {
  final snapshot = Completer<Map<String, dynamic>>();

  @override
  Future<T> get<T>(String path) async {
    expect(path, '/api/v1/account/entitlements');
    return (await snapshot.future) as T;
  }
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  late FakeVoiceApi api;
  late FakeMic mic;
  late _BillingApi billing;

  setUpAll(() async {
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(
          const MethodChannel('plugins.flutter.io/shared_preferences'),
          (call) async => call.method == 'getAll' ? <String, Object>{} : null,
        );
    await EasyLocalization.ensureInitialized();
    await loadAppFonts();
    await loadIconFonts();
  });

  Future<void> launch(
    WidgetTester tester, {
    String language = 'en',
    bool paid = true,
  }) async {
    api = FakeVoiceApi()..paid = paid;
    billing = _BillingApi();
    if (paid) billing.snapshot.complete({'purchasesEnabled': false});
    mic = FakeMic();
    final locale = Locale(language);
    tester.view.devicePixelRatio = 1;
    tester.view.physicalSize = const Size(375, 812);
    addTearDown(tester.view.reset);
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          signedInUserIdProvider.overrideWithValue('sample'),
          entitlementsUserIdProvider.overrideWithValue('sample'),
          apiClientProvider.overrideWithValue(billing),
          aiConsentProvider.overrideWithValue(true),
          mealVoiceApiProvider.overrideWithValue(api),
          voiceRecorderFactoryProvider.overrideWithValue(
            () => VoiceRecorder(mic),
          ),
        ],
        child: EasyLocalization(
          supportedLocales: [locale],
          fallbackLocale: locale,
          startLocale: locale,
          saveLocale: false,
          path: 'assets/l10n',
          assetLoader: const FsL10nLoader(),
          child: Builder(
            builder:
                (context) => MaterialApp(
                  localizationsDelegates: context.localizationDelegates,
                  supportedLocales: context.supportedLocales,
                  locale: context.locale,
                  home: const Scaffold(
                    body: Align(
                      alignment: Alignment.bottomCenter,
                      child: QuickLogSheet(),
                    ),
                  ),
                ),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(TextField), 'Coffee');
    await tester.pumpAndSettle();
    await tester.tap(find.bySemanticsLabel('logging.voice.open'.tr()));
    await tester.pumpAndSettle();
    expect(find.byType(VoiceSheet), findsOneWidget);
  }

  Future<void> press(WidgetTester tester, String action) async {
    final button = find.text('logging.voice.$action'.tr());
    await tester.ensureVisible(button);
    await tester.tap(button);
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 350));
    if (action == 'start') {
      expect(mic.requests, 1);
      expect(mic.config, isNotNull);
      expect(find.text('logging.voice.stop'.tr()), findsOneWidget);
    }
    await tester.pumpAndSettle();
  }

  for (final locale in ['vi', 'en']) {
    testWidgets('review first and append a corrected meal in $locale', (
      tester,
    ) async {
      await launch(tester, language: locale);
      expect(mic.requests, 0);
      mic.permission.complete(true);
      await press(tester, 'start');
      mic.audio.add(Uint8List(32000));
      await press(tester, 'stop');
      expect(mic.disposed, isTrue);
      expect(api.calls, isEmpty);
      final checkbox = find.byType(CupertinoCheckbox);
      expect(tester.widget<CupertinoCheckbox>(checkbox).value, isFalse);
      if (locale == 'vi') {
        await tester.tap(checkbox);
        await tester.pumpAndSettle();
      }
      api.response.complete((text: 'bún bò', shared: locale == 'vi'));
      await press(tester, 'send');
      expect(api.calls.single.share, locale == 'vi');
      expect(find.byType(CupertinoTextField), findsOneWidget);
      await tester.enterText(find.byType(CupertinoTextField), 'x' * 500);
      await tester.pumpAndSettle();
      expect(find.text('logging.voice.over'.tr()), findsOneWidget);
      await tester.enterText(
        find.byType(CupertinoTextField),
        'bún bò không hành',
      );
      await tester.pumpAndSettle();
      await press(tester, 'use');
      expect(find.byType(VoiceSheet), findsNothing);
      expect(
        tester.widget<TextField>(find.byType(TextField)).controller?.text,
        'Coffee bún bò không hành',
      );
    });
  }

  Future<void> switchApps(WidgetTester tester, {VoidCallback? onPaused}) async {
    for (final state in [
      AppLifecycleState.inactive,
      AppLifecycleState.hidden,
      AppLifecycleState.paused,
      AppLifecycleState.hidden,
      AppLifecycleState.inactive,
      AppLifecycleState.resumed,
    ]) {
      tester.binding.handleAppLifecycleStateChanged(state);
      if (state == AppLifecycleState.paused && onPaused != null) {
        onPaused();
        await tester.pump();
      }
    }
    await tester.pump();
  }

  testWidgets('switching apps while finishing a clip keeps it unsent', (
    tester,
  ) async {
    await launch(tester);
    mic.permission.complete(true);
    await press(tester, 'start');
    mic.audio.add(Uint8List(32000));
    final stopped = Completer<void>();
    mic.finishStop = stopped.future;
    await tester.tap(find.text('logging.voice.stop'.tr()));
    await tester.pump();
    expect(find.text('logging.voice.preparing'.tr()), findsOneWidget);
    await switchApps(tester);
    stopped.complete();
    await tester.pumpAndSettle();
    expect(mic.disposed, isTrue);
    expect(api.calls, isEmpty);
    expect(find.text('logging.voice.ready'.tr()), findsOneWidget);
  });

  Future<void> startSending(WidgetTester tester) async {
    await launch(tester);
    mic.permission.complete(true);
    await press(tester, 'start');
    mic.audio.add(Uint8List(32000));
    await press(tester, 'stop');
    await tester.tap(find.text('logging.voice.send'.tr()));
    await tester.pump();
    expect(find.text('logging.voice.sending'.tr()), findsOneWidget);
  }

  testWidgets('switching apps during transcription keeps one pending request', (
    tester,
  ) async {
    await startSending(tester);
    await switchApps(tester);
    api.response.complete((text: 'trứng', shared: false));
    await tester.pumpAndSettle();
    expect(api.calls, hasLength(1));
    expect(find.text('trứng'), findsOneWidget);
    final composer =
        tester.widget<TextField>(find.byType(TextField)).controller!;
    expect(composer.text, 'Coffee');
    await press(tester, 'use');
    expect(composer.text, 'Coffee trứng');
  });

  testWidgets('a transcription failure while away stays visible on return', (
    tester,
  ) async {
    await startSending(tester);
    await switchApps(
      tester,
      onPaused: () => api.response.completeError(VoiceProblem.network),
    );
    await tester.pumpAndSettle();
    expect(find.text('logging.voice.error.network'.tr()), findsOneWidget);
    expect(api.calls, hasLength(1));
    await press(tester, 'cancel');
    expect(find.byType(VoiceSheet), findsNothing);
  });

  testWidgets('a stopped clip and transcript edits survive an app switch', (
    tester,
  ) async {
    await launch(tester);
    mic.permission.complete(true);
    await press(tester, 'start');
    mic.audio.add(Uint8List(32000));
    await press(tester, 'stop');
    await switchApps(tester);
    expect(mic.disposed, isTrue);
    expect(api.calls, isEmpty);
    api.response.complete((text: 'trứng', shared: false));
    await press(tester, 'send');
    await tester.enterText(find.byType(CupertinoTextField), 'hai quả trứng');
    await switchApps(tester);
    await press(tester, 'use');
    expect(
      tester.widget<TextField>(find.byType(TextField)).controller?.text,
      'Coffee hai quả trứng',
    );
    expect(api.calls, hasLength(1));
  });

  testWidgets('a changed draft keeps the corrected text available to copy', (
    tester,
  ) async {
    await launch(tester);
    mic.permission.complete(true);
    await press(tester, 'start');
    mic.audio.add(Uint8List(32000));
    await press(tester, 'stop');
    api.response.complete((text: 'trứng', shared: false));
    await press(tester, 'send');
    await tester.enterText(find.byType(CupertinoTextField), 'hai quả trứng');
    final composer =
        tester.widget<TextField>(find.byType(TextField)).controller!;
    composer.text = 'Tea';
    await tester.pumpAndSettle();
    await press(tester, 'use');
    expect(find.text('logging.voice.error.changed'.tr()), findsOneWidget);
    await switchApps(tester);
    expect(find.text('hai quả trứng'), findsOneWidget);
    expect(find.text('logging.voice.use'.tr()), findsNothing);
    expect(composer.text, 'Tea');
    expect(api.calls, hasLength(1));
    await press(tester, 'close');
    expect(find.byType(VoiceSheet), findsNothing);
  });

  for (final enabled in [false, true]) {
    testWidgets('offers plans on voice denial only with purchases $enabled', (
      tester,
    ) async {
      await launch(tester, paid: false);
      final plans = find.text('logging.voice.plans'.tr());
      expect(find.text('logging.voice.error.paid'.tr()), findsOneWidget);
      expect(plans, findsNothing);
      billing.snapshot.complete({
        'tier': 'premium',
        'complimentary': true,
        'purchasesEnabled': enabled,
      });
      await tester.pumpAndSettle();
      expect(plans, enabled ? findsOneWidget : findsNothing);
      expect(mic.requests, 0);
      await press(tester, 'cancel');
      expect(api.calls, isEmpty);
    });
  }

  testWidgets('a downgrade during upload respects disabled purchases', (
    tester,
  ) async {
    await startSending(tester);
    api.response.completeError(VoiceProblem.paid);
    await tester.pumpAndSettle();
    expect(find.text('logging.voice.error.paid'.tr()), findsOneWidget);
    expect(find.text('logging.voice.plans'.tr()), findsNothing);
    await press(tester, 'cancel');
    expect(find.text('Coffee'), findsOneWidget);
    expect(api.calls, hasLength(1));
  });

  testWidgets('backgrounding stops the microphone without sending audio', (
    tester,
  ) async {
    await launch(tester);
    mic.permission.complete(true);
    await press(tester, 'start');
    tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.inactive);
    await tester.pumpAndSettle();
    tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.resumed);
    await tester.pumpAndSettle();
    expect(mic.disposed, isTrue);
    expect(api.calls, isEmpty);
    expect(find.byType(VoiceSheet), findsNothing);
  });
}
