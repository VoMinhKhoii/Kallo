import 'dart:async';

import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/cupertino.dart'
    show CupertinoCheckbox, CupertinoTextField;
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';

import 'package:kallo_mobile/features/logging/logic/voice/voice_recorder.dart';
import 'package:kallo_mobile/features/logging/widgets/sheets/quick_log_sheet.dart';
import 'package:kallo_mobile/features/logging/widgets/voice/voice_bar.dart';
import 'package:kallo_mobile/features/logging/widgets/voice/recording_timer.dart';
import 'package:kallo_mobile/features/logging/widgets/composer/composer_card_surface.dart';
import 'package:kallo_mobile/features/onboarding/data/profile_row.dart';
import 'package:kallo_mobile/features/onboarding/providers/onboarding_providers.dart';
import 'package:kallo_mobile/features/privacy/data/ai_consent_providers.dart';
import 'package:kallo_mobile/services/auth/session_provider.dart';
import 'package:kallo_mobile/services/billing/entitlements_provider.dart';
import 'package:kallo_mobile/services/http/api_client.dart';
import 'package:kallo_mobile/services/voice/meal_voice_api.dart';
import 'package:kallo_mobile/shared/widgets/sheet/kallo_sheet.dart';

import '../../../app_fonts.dart';
import '../../../l10n_test_loader.dart';
import 'voice_fakes.dart';

class _AccountApi extends Fake implements ApiClient {
  final snapshot = Completer<Map<String, dynamic>>();
  final consent = Completer<void>();

  @override
  Future<T> get<T>(String path) async {
    expect(path, '/api/v1/account/entitlements');
    return (await snapshot.future) as T;
  }

  @override
  Future<T> put<T>(String path, [Object? body]) async {
    expect(path, '/api/v1/profile/ai-consent');
    expect(body, {'consented': true});
    await consent.future;
    return {'aiProcessingConsentedAt': kAiConsentTextDate.toIso8601String()}
        as T;
  }
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  late FakeVoiceApi api;
  late FakeMic mic;
  late _AccountApi account;
  late TextEditingController composer;
  late GoRouter router;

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
    bool ask = false,
    bool pending = false,
    bool fresh = false,
    Size size = const Size(375, 812),
  }) async {
    tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.resumed);
    api = FakeVoiceApi()..paid = paid;
    account = _AccountApi();
    if (paid) account.snapshot.complete({'purchasesEnabled': false});
    mic = FakeMic();
    if (!pending) mic.permission.complete(true);
    final locale = Locale(language);
    tester.view.devicePixelRatio = 1;
    tester.view.physicalSize = size;
    addTearDown(tester.view.reset);
    router = GoRouter(
      routes: [
        GoRoute(
          path: '/',
          builder:
              (_, _) => const Scaffold(
                body: Align(
                  alignment: Alignment.bottomCenter,
                  child: QuickLogSheet(),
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
          signedInUserIdProvider.overrideWithValue('sample'),
          entitlementsUserIdProvider.overrideWithValue('sample'),
          apiClientProvider.overrideWithValue(account),
          if (ask) ...[
            currentSessionProvider.overrideWith((ref) => null),
            profileProvider.overrideWith(
              (ref) async => ProfileRow({
                if (!fresh) 'aiProcessingConsentedAt': '2026-09-25T12:10:00Z',
              }),
            ),
          ] else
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
    composer = tester.widget<TextField>(find.byType(TextField)).controller!;
    await tester.enterText(find.byType(TextField), 'Coffee');
    await tester.pumpAndSettle();
    await tester.tap(find.bySemanticsLabel('logging.voice.open'.tr()));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 400));
    if (!pending) await tester.pumpAndSettle();
    if (!ask && paid) {
      expect(
        find.descendant(
          of: find.byType(ComposerCardSurface),
          matching: find.byType(VoiceBar),
        ),
        findsOneWidget,
      );
    }
  }

  Future<void> press(WidgetTester tester, String action) async {
    final label = 'logging.voice.$action'.tr();
    final button = find.descendant(
      of: find.byType(VoiceBar),
      matching:
          action == 'use' ? find.text(label) : find.bySemanticsLabel(label),
    );
    await tester.ensureVisible(button);
    await tester.tap(button);
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 350));
  }

  for (final locale in ['vi', 'en']) {
    testWidgets('mic and check fill an editable meal inline in $locale', (
      tester,
    ) async {
      await launch(tester, language: locale, size: const Size(320, 600));
      expect(mic.requests, 1);
      expect(mic.config, isNotNull);
      expect(find.byType(RecordingTimer), findsOneWidget);
      expect(find.byType(CupertinoCheckbox), findsNothing);
      mic.audio.add(Uint8List(32000));
      await tester.pump();
      expect(api.calls, isEmpty);
      if (locale == 'vi') {
        await press(tester, 'info');
        final checkbox = find.byType(CupertinoCheckbox);
        expect(tester.widget<CupertinoCheckbox>(checkbox).value, isFalse);
        await tester.tap(checkbox);
        await tester.pump();
        await press(tester, 'info');
        expect(find.text('logging.voice.sharing'.tr()), findsOneWidget);
      }
      api.response.complete((text: 'bún bò', shared: locale == 'vi'));
      await press(tester, 'send');
      expect(mic.disposed, isTrue);
      expect(api.calls.single.share, locale == 'vi');
      expect(
        find.text('logging.voice.shared'.tr()),
        locale == 'vi' ? findsOneWidget : findsNothing,
      );
      expect(find.text('logging.voice.notShared'.tr()), findsNothing);
      expect(find.byType(CupertinoTextField), findsNothing);
      expect(find.byType(VoiceBar), findsNothing);
      expect(composer.text, 'Coffee bún bò');
      await tester.enterText(
        find.byType(TextField),
        'Coffee bún bò không hành',
      );
      await tester.pumpAndSettle();
      expect(composer.text, 'Coffee bún bò không hành');
      await tester.pump(const Duration(seconds: 3));
      await tester.pumpAndSettle();
    });
  }

  testWidgets('an unsaved review sample leaves the transcript editable', (
    tester,
  ) async {
    await launch(tester, language: 'en', size: const Size(320, 600));
    mic.audio.add(Uint8List(32000));
    await tester.pump();
    await press(tester, 'info');
    await tester.tap(find.byType(CupertinoCheckbox));
    await tester.pump();
    api.response.complete((text: 'bún bò', shared: false));
    await press(tester, 'send');
    expect(api.calls.single.share, isTrue);
    expect(find.text('logging.voice.notShared'.tr()), findsOneWidget);
    expect(find.text('logging.voice.shared'.tr()), findsNothing);
    expect(composer.text, 'Coffee bún bò');
    await tester.enterText(find.byType(TextField), 'Coffee bún bò Huế');
    expect(composer.text, 'Coffee bún bò Huế');
    await tester.pump(const Duration(seconds: 3));
    await tester.pumpAndSettle();
  });

  testWidgets('an oversized result can be shortened without losing the draft', (
    tester,
  ) async {
    await launch(tester);
    mic.audio.add(Uint8List(32000));
    api.response.complete((text: 'x' * 500, shared: false));
    await press(tester, 'send');
    expect(find.text('logging.voice.over'.tr()), findsOneWidget);
    expect(composer.text, 'Coffee');
    await tester.enterText(
      find.byType(CupertinoTextField),
      'bún bò không hành',
    );
    await tester.pumpAndSettle();
    await press(tester, 'use');
    expect(composer.text, 'Coffee bún bò không hành');
  });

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

  Future<void> showConsent(WidgetTester tester) async {
    await launch(tester, ask: true);
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 400));
    expect(
      find.textContaining('logging.aiConsent.privacyLink'.tr()),
      findsOneWidget,
    );
    expect(mic.requests, 0);
  }

  testWidgets(
    'reading the privacy policy keeps a single consent dialog until Allow',
    (tester) async {
      await showConsent(tester);
      await switchApps(tester);
      expect(mic.requests, 0);
      account.consent.complete();
      await tester.tap(find.text('logging.aiConsent.continue'.tr()));
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 400));
      expect(find.byType(VoiceBar), findsOneWidget);
      expect(find.byType(RecordingTimer), findsOneWidget);
      expect(mic.requests, 1);
      await press(tester, 'cancel');
      expect(find.text('Coffee'), findsOneWidget);
      expect(api.calls, isEmpty);
    },
  );

  testWidgets('a first use decline returns to the untouched field', (
    tester,
  ) async {
    await launch(tester, ask: true, fresh: true);
    expect(mic.requests, 0);
    expect(find.text('logging.aiConsent.title'.tr()), findsOneWidget);
    await tester.tap(find.text('logging.aiConsent.notNow'.tr()));
    await tester.pumpAndSettle();
    expect(find.byType(VoiceBar), findsNothing);
    expect(composer.text, 'Coffee');
    expect(mic.requests, 0);
    expect(api.calls, isEmpty);
  });

  testWidgets('saving consent while away never starts recording', (
    tester,
  ) async {
    await showConsent(tester);
    await tester.tap(find.text('logging.aiConsent.continue'.tr()));
    await tester.pump();
    await switchApps(tester, onPaused: () => account.consent.complete());
    await tester.pumpAndSettle();
    expect(mic.requests, 0);
    expect(find.byType(VoiceBar), findsNothing);
    expect(api.calls, isEmpty);
  });

  testWidgets('leaving during microphone permission cancels startup', (
    tester,
  ) async {
    await launch(tester, pending: true);
    expect(mic.requests, 1);
    await switchApps(tester);
    mic.permission.complete(true);
    await tester.pumpAndSettle();
    expect(mic.disposed, isTrue);
    expect(mic.config, isNull);
    expect(find.byType(VoiceBar), findsNothing);
    expect(api.calls, isEmpty);
  });

  testWidgets('switching apps while finishing a clip keeps it unsent', (
    tester,
  ) async {
    await launch(tester);
    mic.audio.add(Uint8List(32000));
    final stopped = Completer<void>();
    mic.finishStop = stopped.future;
    await tester.pump(const Duration(seconds: 20));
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
    mic.audio.add(Uint8List(32000));
    await tester.tap(find.bySemanticsLabel('logging.voice.send'.tr()));
    await tester.pump();
    expect(find.text('logging.voice.sending'.tr()), findsOneWidget);
  }

  Future<NavigatorState> coverComposer(WidgetTester tester) async {
    final context = tester.element(find.byType(VoiceBar));
    final navigator = Navigator.of(context, rootNavigator: true);
    unawaited(
      showNhamSheet<void>(
        context,
        builder:
            (_) => const SizedBox(height: 200, child: Text('Meal details')),
      ),
    );
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 400));
    expect(find.text('Meal details'), findsOneWidget);
    return navigator;
  }

  testWidgets('a sheet stops a live microphone without uploading', (
    tester,
  ) async {
    await launch(tester);
    final navigator = await coverComposer(tester);
    navigator.pop();
    await tester.pumpAndSettle();
    expect(mic.disposed, isTrue);
    expect(find.byType(VoiceBar), findsNothing);
    expect(api.calls, isEmpty);
    expect(composer.text, 'Coffee');
  });

  testWidgets(
    'a sheet preserves an unsent clip through preparation and ready',
    (tester) async {
      await launch(tester);
      mic.audio.add(Uint8List(32000));
      final stopped = Completer<void>();
      mic.finishStop = stopped.future;
      await tester.pump(const Duration(seconds: 20));
      await tester.pump();
      expect(find.text('logging.voice.preparing'.tr()), findsOneWidget);
      final navigator = await coverComposer(tester);
      stopped.complete();
      await tester.pumpAndSettle();
      navigator.pop();
      await tester.pumpAndSettle();
      expect(find.text('logging.voice.ready'.tr()), findsOneWidget);
      expect(mic.disposed, isTrue);
      expect(api.calls, isEmpty);
      api.response.complete((text: 'trứng', shared: false));
      await press(tester, 'send');
      expect(api.calls, hasLength(1));
      expect(composer.text, 'Coffee trứng');
    },
  );

  testWidgets('a transcript arriving under a sheet fills the same draft once', (
    tester,
  ) async {
    await startSending(tester);
    final navigator = await coverComposer(tester);
    api.response.complete((text: 'trứng', shared: false));
    await tester.pumpAndSettle();
    expect(find.text('Meal details'), findsOneWidget);
    navigator.pop();
    await tester.pumpAndSettle();
    expect(composer.text, 'Coffee trứng');
    expect(api.calls, hasLength(1));
    expect(find.byType(VoiceBar), findsNothing);
  });

  for (final changed in [false, true]) {
    testWidgets('a sheet keeps corrections when draft changed is $changed', (
      tester,
    ) async {
      await startSending(tester);
      api.response.complete((text: 'x' * 500, shared: false));
      await tester.pumpAndSettle();
      await tester.enterText(find.byType(CupertinoTextField), 'bún bò Huế');
      final navigator = await coverComposer(tester);
      if (changed) composer.text = 'Tea';
      await tester.pumpAndSettle();
      navigator.pop();
      await tester.pumpAndSettle();
      expect(find.text('bún bò Huế'), findsOneWidget);
      if (changed) {
        expect(find.text('logging.voice.error.changed'.tr()), findsOneWidget);
        expect(find.text('logging.voice.use'.tr()), findsNothing);
        expect(composer.text, 'Tea');
      } else {
        await press(tester, 'use');
        expect(composer.text, 'Coffee bún bò Huế');
      }
      expect(api.calls, hasLength(1));
    });
  }

  testWidgets('switching apps during transcription keeps one pending request', (
    tester,
  ) async {
    await startSending(tester);
    await switchApps(tester);
    api.response.complete((text: 'trứng', shared: false));
    await tester.pumpAndSettle();
    expect(api.calls, hasLength(1));
    expect(find.byType(VoiceBar), findsNothing);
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
    expect(find.byType(VoiceBar), findsNothing);
  });

  testWidgets('a stopped clip and transcript edits survive an app switch', (
    tester,
  ) async {
    await launch(tester);
    mic.audio.add(Uint8List(32000));
    await tester.pump(const Duration(seconds: 20));
    await tester.pumpAndSettle();
    await switchApps(tester);
    expect(mic.disposed, isTrue);
    expect(api.calls, isEmpty);
    api.response.complete((text: 'trứng', shared: false));
    await press(tester, 'send');
    await tester.enterText(find.byType(TextField), 'Coffee hai quả trứng');
    await switchApps(tester);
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
    mic.audio.add(Uint8List(32000));
    api.response.complete((text: 'x' * 500, shared: false));
    await press(tester, 'send');
    await tester.enterText(find.byType(CupertinoTextField), 'hai quả trứng');
    composer.text = 'Tea';
    await tester.pumpAndSettle();
    expect(find.text('logging.voice.error.changed'.tr()), findsOneWidget);
    await switchApps(tester);
    expect(find.text('hai quả trứng'), findsOneWidget);
    expect(find.text('logging.voice.use'.tr()), findsNothing);
    expect(composer.text, 'Tea');
    expect(api.calls, hasLength(1));
    await press(tester, 'close');
    expect(find.byType(VoiceBar), findsNothing);
  });

  testWidgets('a refusal before recording opens the paywall over the draft', (
    tester,
  ) async {
    await launch(tester, paid: false);
    expect(find.text('paywall'), findsOneWidget);
    router.pop();
    await tester.pumpAndSettle();
    expect(find.byType(VoiceBar), findsNothing);
    expect(composer.text, 'Coffee');
    expect(mic.requests, 0);
    expect(api.calls, isEmpty);
    account.snapshot.complete({'tier': 'free'});
    await tester.pumpAndSettle();
  });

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

  testWidgets('a denied microphone returns to the existing draft', (
    tester,
  ) async {
    await launch(tester, pending: true);
    mic.permission.complete(false);
    await tester.pumpAndSettle();
    expect(find.text('logging.voice.error.permission'.tr()), findsOneWidget);
    expect(mic.config, isNull);
    await press(tester, 'cancel');
    expect(composer.text, 'Coffee');
    expect(api.calls, isEmpty);
  });

  testWidgets(
    'cancelling after the check during capture finalization blocks upload',
    (tester) async {
      await launch(tester);
      mic.audio.add(Uint8List(32000));
      final stopped = Completer<void>();
      mic.finishStop = stopped.future;
      await press(tester, 'send');
      expect(find.text('logging.voice.preparing'.tr()), findsOneWidget);
      await press(tester, 'cancel');
      stopped.complete();
      await tester.pumpAndSettle();
      expect(mic.disposed, isTrue);
      expect(api.calls, isEmpty);
      expect(composer.text, 'Coffee');
    },
  );

  testWidgets(
    'changing the meal releases a live mic and never appends stale text',
    (tester) async {
      await launch(tester);
      mic.audio.add(Uint8List(32000));
      composer.text = 'Tea';
      await tester.pumpAndSettle();
      expect(find.text('logging.voice.error.changed'.tr()), findsOneWidget);
      expect(mic.disposed, isTrue);
      expect(api.calls, isEmpty);
      await press(tester, 'close');
      expect(composer.text, 'Tea');
    },
  );

  testWidgets('backgrounding stops the microphone without sending audio', (
    tester,
  ) async {
    await launch(tester);
    tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.inactive);
    await tester.pumpAndSettle();
    tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.resumed);
    await tester.pumpAndSettle();
    expect(mic.disposed, isTrue);
    expect(api.calls, isEmpty);
    expect(find.byType(VoiceBar), findsNothing);
  });
}
