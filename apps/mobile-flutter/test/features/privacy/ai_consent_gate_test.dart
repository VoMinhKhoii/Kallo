import 'dart:async';

import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/features/onboarding/data/profile_row.dart';
import 'package:kallo_mobile/features/onboarding/providers/onboarding_providers.dart';
import 'package:kallo_mobile/features/privacy/data/ai_consent_providers.dart';
import 'package:kallo_mobile/features/privacy/logic/ai_consent_gate.dart';
import 'package:kallo_mobile/features/privacy/widgets/ai_consent_dialog.dart';
import 'package:kallo_mobile/features/privacy/widgets/choice_dialog.dart';
import 'package:kallo_mobile/services/auth/session_provider.dart';
import 'package:kallo_mobile/services/http/api_client.dart';
import 'package:kallo_mobile/shell/kallo_app_theme.dart';

import '../../l10n_test_loader.dart';
import 'ai_consent_test_support.dart';

/// Mounts a button that asks the gate, in English, and records each answer.
Future<List<bool>> _pumpGate(
  WidgetTester tester, {
  required FakeApiClient api,
  required bool consented,
  DateTime? consentedAt,
}) async {
  final answers = <bool>[];
  tester.view.physicalSize = const Size(390, 844);
  tester.view.devicePixelRatio = 1.0;
  addTearDown(tester.view.reset);
  await tester.pumpWidget(
    ProviderScope(
      overrides: [
        apiClientProvider.overrideWithValue(api),
        currentSessionProvider.overrideWith((ref) => null),
        profileProvider.overrideWith(
          (ref) async => ProfileRow({
            'onboardingStep': 3,
            if (consented)
              'aiProcessingConsentedAt':
                  (consentedAt ?? kAiConsentTextDate).toIso8601String(),
          }),
        ),
      ],
      child: EasyLocalization(
        supportedLocales: const [Locale('en'), Locale('vi')],
        startLocale: const Locale('en'),
        path: 'assets/l10n',
        fallbackLocale: const Locale('en'),
        assetLoader: const FsL10nLoader(),
        child: Builder(
          builder:
              (context) => MaterialApp(
                theme: kalloAppTheme(),
                localizationsDelegates: context.localizationDelegates,
                supportedLocales: context.supportedLocales,
                locale: context.locale,
                home: Scaffold(
                  body: Consumer(
                    builder:
                        (context, ref, _) => TextButton(
                          onPressed: () async {
                            answers.add(await ensureAiConsent(context, ref));
                          },
                          child: const Text('log meal'),
                        ),
                  ),
                ),
              ),
        ),
      ),
    ),
  );
  await tester.pumpAndSettle();
  return answers;
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpL10nBinding();

  late FakeApiClient api;
  setUp(() => api = FakeApiClient());

  testWidgets('a consented user goes straight through — no sheet', (
    tester,
  ) async {
    final answers = await _pumpGate(tester, api: api, consented: true);

    await tester.tap(find.text('log meal'));
    await tester.pumpAndSettle();

    expect(answers, [true]);
    expect(find.byType(AiConsentDialog), findsNothing);
    expect(api.puts, isEmpty);
  });

  testWidgets('Not now sends nothing and answers false', (tester) async {
    final answers = await _pumpGate(tester, api: api, consented: false);

    await tester.tap(find.text('log meal'));
    await tester.pumpAndSettle();
    expect(find.byType(AiConsentDialog), findsOneWidget);
    expect(find.textContaining('Claude and Google Gemini'), findsOneWidget);
    // The disclosure names every kind of text that reaches the AI.
    expect(
      find.textContaining('meal descriptions, label photos and food searches'),
      findsOneWidget,
    );
    expect(find.text('Learn more'), findsOneWidget);
    expect(
      ModalRoute.of(tester.element(find.byType(AiConsentDialog))),
      isA<RawDialogRoute<bool>>(),
    );
    expect(find.byType(BottomSheet), findsNothing);
    final card = tester.getRect(find.byKey(kChoiceDialogSurface));
    expect(card.center.dx, closeTo(195, 0.5));
    expect(card.center.dy, closeTo(422, 0.5));

    await tester.tap(find.text('Not now'));
    await tester.pumpAndSettle();

    expect(answers, [false]);
    expect(api.puts, isEmpty);
  });

  testWidgets('a tap on the barrier answers false and sends nothing', (
    tester,
  ) async {
    final answers = await _pumpGate(tester, api: api, consented: false);

    await tester.tap(find.text('log meal'));
    await tester.pumpAndSettle();
    await tester.tapAt(const Offset(195, 40)); // above the sheet
    await tester.pumpAndSettle();

    expect(answers, [false]);
    expect(find.byType(AiConsentDialog), findsNothing);
    expect(api.puts, isEmpty);
  });

  testWidgets('Allow records consent, answers true, and never asks again', (
    tester,
  ) async {
    api.reply =
        (_) => {
          'aiProcessingConsentedAt': kAiConsentTextDate.toIso8601String(),
        };
    final answers = await _pumpGate(tester, api: api, consented: false);

    await tester.tap(find.text('log meal'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Allow'));
    await tester.pumpAndSettle();

    expect(answers, [true]);
    expect(api.puts.single.$2, {'consented': true});
    expect(find.byType(AiConsentDialog), findsNothing);

    // The second AI action goes through without the sheet.
    await tester.tap(find.text('log meal'));
    await tester.pumpAndSettle();
    expect(answers, [true, true]);
    expect(api.puts, hasLength(1));
  });

  testWidgets('someone who agreed to the older text is asked exactly once', (
    tester,
  ) async {
    api.reply =
        (_) => {
          'aiProcessingConsentedAt': kAiConsentTextDate.toIso8601String(),
        };
    final answers = await _pumpGate(
      tester,
      api: api,
      consented: true,
      consentedAt: DateTime.utc(2026, 9, 25),
    );

    await tester.tap(find.text('log meal'));
    await tester.pumpAndSettle();
    expect(find.byType(AiConsentDialog), findsOneWidget);
    expect(answers, isEmpty);

    await tester.tap(find.text('Allow'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('log meal'));
    await tester.pumpAndSettle();

    expect(answers, [true, true]);
    expect(find.byType(AiConsentDialog), findsNothing);
    expect(api.puts, hasLength(1));
  });

  testWidgets(
    'waits for profile reload after sign-in instead of treating stale signed-out null as unconsented',
    (tester) async {
      final userIdProvider = StateProvider<String?>((ref) => null);
      final fetchGate = Completer<Map<String, dynamic>?>();
      final answers = <bool>[];
      tester.view.physicalSize = const Size(390, 844);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.reset);

      late WidgetRef capturedRef;
      await tester.pumpWidget(
        ProviderScope(
          overrides: [
            // Drive the real `profileProvider` through the API boundary.
            apiClientProvider.overrideWithValue(_DelayedProfileApi(fetchGate)),
            signedInUserIdProvider.overrideWith(
              (ref) => ref.watch(userIdProvider),
            ),
          ],
          child: EasyLocalization(
            supportedLocales: const [Locale('en'), Locale('vi')],
            startLocale: const Locale('en'),
            path: 'assets/l10n',
            fallbackLocale: const Locale('en'),
            assetLoader: const FsL10nLoader(),
            child: Builder(
              builder:
                  (context) => MaterialApp(
                    theme: kalloAppTheme(),
                    localizationsDelegates: context.localizationDelegates,
                    supportedLocales: context.supportedLocales,
                    locale: context.locale,
                    home: Scaffold(
                      body: Consumer(
                        builder: (context, ref, _) {
                          capturedRef = ref;
                          // Keep profileProvider active so sign-in reloads it.
                          ref.watch(profileProvider);
                          return TextButton(
                            onPressed: () async {
                              answers.add(await ensureAiConsent(context, ref));
                            },
                            child: const Text('log meal'),
                          );
                        },
                      ),
                    ),
                  ),
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();

      // Sign in: profileProvider transitions AsyncData(null) -> AsyncLoading(hasValue: true, isReloading: true).
      capturedRef.read(userIdProvider.notifier).state = 'u-consented';
      await tester.pump();
      final reloading = capturedRef.read(profileProvider);
      expect(reloading.hasValue, isTrue);
      expect(reloading.isReloading, isTrue);

      await tester.tap(find.text('log meal'));
      await tester.pump();
      expect(find.byType(AiConsentDialog), findsNothing);
      expect(answers, isEmpty);

      fetchGate.complete({
        'onboardingStep': 6,
        'aiProcessingConsentedAt': kAiConsentTextDate.toIso8601String(),
      });
      await tester.pumpAndSettle();

      expect(answers, [true]);
      expect(find.byType(AiConsentDialog), findsNothing);
    },
  );

  testWidgets('a withdrawal in flight pauses AI without asking', (
    tester,
  ) async {
    final pending = Completer<Object?>();
    final api = FakeApiClient()..reply = (_) => pending.future;
    final answers = await _pumpGate(tester, api: api, consented: true);
    final container = ProviderScope.containerOf(
      tester.element(find.text('log meal')),
    );
    unawaited(container.read(aiConsentWithdrawalProvider.notifier).withdraw());
    await tester.pump();

    await tester.tap(find.text('log meal'));
    await tester.pumpAndSettle();

    expect(find.byType(AiConsentDialog), findsNothing);
    expect(answers, [false]);
    pending.complete({'aiProcessingConsentedAt': null});
    await tester.pumpAndSettle();
  });

  testWidgets('an unknown withdrawal is checked before anything is sent', (
    tester,
  ) async {
    var reachable = false;
    final api =
        FakeApiClient()
          ..reply = _down
          ..getReply =
              (_) =>
                  reachable ? {'aiProcessingConsentedAt': null} : _down(null);
    final answers = await _pumpGate(tester, api: api, consented: true);
    final container = ProviderScope.containerOf(
      tester.element(find.text('log meal')),
    );
    await container.read(aiConsentWithdrawalProvider.notifier).withdraw();
    expect(
      container.read(aiConsentWithdrawalProvider),
      AiConsentWithdrawal.unknown,
    );

    await tester.tap(find.text('log meal'));
    await tester.pumpAndSettle();
    expect(find.byType(AiConsentDialog), findsNothing);
    expect(answers, [false]);

    reachable = true;
    await tester.tap(find.text('log meal'));
    await tester.pumpAndSettle();
    expect(find.byType(AiConsentDialog), findsOneWidget);
    await tester.tap(find.text('Not now'));
    await tester.pumpAndSettle();
    expect(answers, [false, false]);
    expect(api.gets, hasLength(3));
  });
}

class _DelayedProfileApi extends ApiClient {
  _DelayedProfileApi(this._gate);

  final Completer<Map<String, dynamic>?> _gate;

  @override
  Future<T> get<T>(String path) async => (await _gate.future) as T;
}

Never _down(Object? _) => throw Exception('down');
