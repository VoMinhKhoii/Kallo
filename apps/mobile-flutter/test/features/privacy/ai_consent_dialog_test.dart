import 'dart:async';

import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/cupertino.dart';
import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/features/onboarding/data/profile_row.dart';
import 'package:kallo_mobile/features/onboarding/providers/onboarding_providers.dart';
import 'package:kallo_mobile/features/privacy/data/ai_consent_providers.dart';
import 'package:kallo_mobile/features/privacy/widgets/ai_consent_dialog.dart';
import 'package:kallo_mobile/features/privacy/widgets/choice_dialog.dart';
import 'package:kallo_mobile/services/auth/session_provider.dart';
import 'package:kallo_mobile/services/http/api_client.dart';
import 'package:kallo_mobile/shared/widgets/dialog/kallo_confirm_actions.dart';
import 'package:kallo_mobile/shared/widgets/toast/top_toast_pill.dart';
import 'package:kallo_mobile/shell/kallo_app_theme.dart';
import 'package:kallo_mobile/theme/kallo_colors.dart';

import '../../app_fonts.dart';
import '../../l10n_test_loader.dart';
import 'ai_consent_test_support.dart';

const _updatedEn = 'Use AI for voice too?';
String get _errorEn => tr('logging.aiConsent.error');

Finder _spinnerIn(String label) => find.descendant(
  of: find.ancestor(
    of: find.text(label),
    matching: find.byType(KalloAlertAction),
  ),
  matching: find.byType(CupertinoActivityIndicator),
);

Future<List<bool>> _pumpDialog(
  WidgetTester tester, {
  required FakeApiClient api,
  String? consentedAt,
  Locale locale = const Locale('en'),
  Size size = const Size(390, 844),
}) async {
  final answers = <bool>[];
  tester.view.physicalSize = size;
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
            if (consentedAt != null) 'aiProcessingConsentedAt': consentedAt,
          }),
        ),
      ],
      child: EasyLocalization(
        supportedLocales: const [Locale('en'), Locale('vi')],
        startLocale: locale,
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
                      ref.watch(profileProvider);
                      return TextButton(
                        onPressed:
                            () async =>
                                answers.add(await showAiConsentDialog(context)),
                        child: const Text('ask'),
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
  await tester.tap(find.text('ask'));
  await tester.pumpAndSettle();
  return answers;
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpL10nBinding();
  setUpAll(loadAppFonts);

  testWidgets('only a grant to the older notice says what changed', (
    tester,
  ) async {
    await _pumpDialog(
      tester,
      api: FakeApiClient(),
      consentedAt: '2026-09-25T12:10:00.000Z',
    );
    expect(find.textContaining(_updatedEn), findsOneWidget);
    expect(find.textContaining('Learn more'), findsOneWidget);
    expect(find.textContaining('Google Gemini'), findsWidgets);
  });

  testWidgets('a first-time notice has no update line', (tester) async {
    await _pumpDialog(tester, api: FakeApiClient());
    expect(find.textContaining(_updatedEn), findsNothing);
  });

  testWidgets('Vietnamese renewal highlights voice and names both processors', (
    tester,
  ) async {
    await _pumpDialog(
      tester,
      api: FakeApiClient(),
      consentedAt: '2026-09-25T12:10:00.000Z',
      locale: const Locale('vi'),
    );
    expect(find.text('Dùng AI cho cả ghi âm?'), findsOneWidget);
    expect(find.textContaining('Claude và Google Gemini'), findsOneWidget);
    expect(find.textContaining('Chỉ Google nhận'), findsOneWidget);
  });

  testWidgets(
    'a failed save keeps the notice open with a red line and no toast',
    (tester) async {
      var fail = true;
      final api =
          FakeApiClient()
            ..reply = (_) {
              if (fail) throw Exception('down');
              return {
                'aiProcessingConsentedAt': kAiConsentTextDate.toIso8601String(),
              };
            };
      final answers = await _pumpDialog(tester, api: api);
      await tester.tap(find.text('Allow'));
      await tester.pumpAndSettle();

      expect(find.byType(AiConsentDialog), findsOneWidget);
      expect(find.byType(TopToastPill), findsNothing);
      final error = tester.widget<Text>(find.text(_errorEn));
      expect(error.style?.color, KalloColors.danger);
      await tester.pump(const Duration(seconds: 10));
      expect(find.text(_errorEn), findsOneWidget, reason: 'it does not fade');
      expect(api.puts, hasLength(1), reason: 'no automatic retry');
      expect(answers, isEmpty);

      fail = false;
      await tester.tap(find.text('Allow'));
      await tester.pumpAndSettle();
      expect(api.puts, hasLength(2));
      expect(find.byType(AiConsentDialog), findsNothing);
      expect(answers, [true]);
    },
  );

  testWidgets('a save the server did not store is not a grant', (tester) async {
    final api =
        FakeApiClient()..reply = (_) => {'aiProcessingConsentedAt': null};
    final answers = await _pumpDialog(tester, api: api);
    await tester.tap(find.text('Allow'));
    await tester.pumpAndSettle();

    expect(find.byType(AiConsentDialog), findsOneWidget);
    expect(find.text(_errorEn), findsOneWidget);
    expect(answers, isEmpty);
  });

  testWidgets('while saving, nothing else closes the notice or saves twice', (
    tester,
  ) async {
    final pending = Completer<Object?>();
    final api = FakeApiClient()..reply = (_) => pending.future;
    final answers = await _pumpDialog(tester, api: api);
    await tester.tap(find.text('Allow'));
    await tester.pump();
    await tester.tap(find.text('Allow'), warnIfMissed: false);
    await tester.tap(find.text('Not now'), warnIfMissed: false);
    await tester.tapAt(const Offset(20, 20));
    await tester.pump();
    await tester.binding.handlePopRoute();
    await tester.pump(const Duration(milliseconds: 500));

    expect(find.byType(AiConsentDialog), findsOneWidget);
    expect(api.puts, hasLength(1));
    expect(answers, isEmpty);

    pending.complete({
      'aiProcessingConsentedAt': kAiConsentTextDate.toIso8601String(),
    });
    await tester.pumpAndSettle();
    expect(answers, [true]);
  });

  for (final (locale, allow, notNow) in const [
    (Locale('en'), 'Allow', 'Not now'),
    (Locale('vi'), 'Cho phép', 'Để sau'),
  ]) {
    testWidgets('only Allow spins and nothing moves at 320pt ($locale)', (
      tester,
    ) async {
      final pending = Completer<Object?>();
      final api = FakeApiClient()..reply = (_) => pending.future;
      await _pumpDialog(
        tester,
        api: api,
        locale: locale,
        size: const Size(320, 568),
      );
      await tester.ensureVisible(find.text(allow));
      await tester.pumpAndSettle();
      final card = tester.getRect(find.byKey(kChoiceDialogSurface));
      final allowRect = tester.getRect(find.text(allow));
      final notNowRect = tester.getRect(find.text(notNow));

      await tester.tap(find.text(allow));
      await tester.pump(const Duration(milliseconds: 200));

      expect(_spinnerIn(allow), findsOneWidget);
      expect(_spinnerIn(notNow), findsNothing);
      expect(tester.getRect(find.byKey(kChoiceDialogSurface)), card);
      expect(tester.getRect(find.text(allow)), allowRect);
      expect(tester.getRect(find.text(notNow)), notNowRect);
      expect(tester.takeException(), isNull);

      pending.completeError(Exception('down'));
      await tester.pumpAndSettle();
      expect(find.byType(CupertinoActivityIndicator), findsNothing);
      expect(find.text(_errorEn), findsOneWidget);
      expect(api.puts, hasLength(1));
    });
  }

  testWidgets('the Vietnamese title wraps whole on a short narrow phone', (
    tester,
  ) async {
    await _pumpDialog(
      tester,
      api: FakeApiClient(),
      consentedAt: '2026-09-25T12:10:00.000Z',
      locale: const Locale('vi'),
      size: const Size(320, 568),
    );
    final title = find.text('Dùng AI cho cả ghi âm?');
    expect(title, findsOneWidget);
    final paragraph = tester.renderObject<RenderParagraph>(
      find.descendant(of: title, matching: find.byType(RichText)),
    );
    expect(paragraph.didExceedMaxLines, isFalse);
    expect(tester.widget<Text>(title).maxLines, isNull);
    expect(tester.takeException(), isNull);
  });
}
