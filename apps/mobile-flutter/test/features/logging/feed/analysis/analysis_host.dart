import 'dart:async';

import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:kallo_mobile/features/logging/data/stream_analysis_controller.dart';
import 'package:kallo_mobile/features/logging/logic/feed/analysis/analysis_run.dart';
import 'package:kallo_mobile/features/logging/data/logging_providers.dart';
import 'package:kallo_mobile/features/logging/data/logging_ui_state.dart';
import 'package:kallo_mobile/features/logging/widgets/relog/mention_text_controller.dart';
import 'package:kallo_mobile/features/onboarding/data/profile_row.dart';
import 'package:kallo_mobile/features/onboarding/providers/onboarding_providers.dart';
import 'package:kallo_mobile/features/privacy/data/ai_consent_providers.dart';
import 'package:kallo_mobile/models/http/stream_analyze_input.dart';
import 'package:kallo_mobile/models/logging/streaming.dart';
import 'package:kallo_mobile/services/auth/session_provider.dart';
import 'package:kallo_mobile/services/http/api_client.dart';
import 'package:kallo_mobile/shell/kallo_app_theme.dart';

import '../../../../l10n_test_loader.dart';

class AnalysisApi extends ApiClient {
  final List<StreamAnalyzeInput> sent = [];
  final List<Object?> puts = [];
  final days = <String>[];

  @override
  Future<T> get<T>(String path) async {
    days.add(Uri.parse(path).queryParameters['date']!);
    return <String, dynamic>{'persistedMeals': [], 'pendingConfirmations': []}
        as T;
  }

  final events = StreamController<StreamEvent>.broadcast();

  @override
  Stream<StreamEvent> analyzeMeal(StreamAnalyzeInput input) {
    sent.add(input);
    return events.stream;
  }

  @override
  Future<T> put<T>(String path, [Object? body]) async {
    puts.add(body);
    return {'aiProcessingConsentedAt': kAiConsentTextDate.toIso8601String()}
        as T;
  }
}

class AnalysisHost {
  final api = AnalysisApi();
  final composer = MentionTextEditingController();
  final owner = StateProvider<String?>((ref) => 'u1');
  String date = '2026-09-25';
  int pins = 0;
  late WidgetRef ref;
  late final run = FeedAnalysisRun(
    ref: ref,
    day: () => LoggingDayArgs('u1', date),
    composer: composer,
    onScrollToAnswer: () => pins++,
  );

  StreamAnalysisState get stream => ref.read(streamAnalysisProvider);

  void send(String text) {
    composer.text = text;
    run.submit(text);
  }

  void refuse() => api.events.add(
    const StreamErrorEvent(
      code: 'ai_consent_required',
      message: '',
      retryable: false,
      status: 403,
    ),
  );
}

Future<AnalysisHost> pumpAnalysis(
  WidgetTester tester, {
  bool consented = true,
}) async {
  tester.view.physicalSize = const Size(390, 844);
  tester.view.devicePixelRatio = 1.0;
  addTearDown(tester.view.reset);
  final h = AnalysisHost();
  addTearDown(h.composer.dispose);
  addTearDown(() async {
    if (!h.api.events.isClosed) await h.api.events.close();
  });
  await tester.pumpWidget(
    ProviderScope(
      overrides: [
        apiClientProvider.overrideWithValue(h.api),
        currentSessionProvider.overrideWith((ref) => null),
        signedInUserIdProvider.overrideWith((ref) => ref.watch(h.owner)),
        loggingUiOwnerProvider.overrideWith((ref) => ref.watch(h.owner)),
        profileProvider.overrideWith(
          (ref) async => ProfileRow({
            'onboardingStep': 3,
            if (consented)
              'aiProcessingConsentedAt': kAiConsentTextDate.toIso8601String(),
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
                    builder: (c, r, _) {
                      h.ref = r;
                      r.watch(profileProvider);
                      h.run.listen();
                      return const SizedBox();
                    },
                  ),
                ),
              ),
        ),
      ),
    ),
  );
  await tester.pumpAndSettle();
  expect(h.ref.read(aiConsentProvider), consented);
  return h;
}
