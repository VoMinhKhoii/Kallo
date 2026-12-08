import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/features/onboarding/data/profile_row.dart';
import 'package:kallo_mobile/features/onboarding/providers/onboarding_providers.dart';
import 'package:kallo_mobile/features/settings/widgets/account/ai_consent_toggle.dart';
import 'package:kallo_mobile/services/auth/session_provider.dart';
import 'package:kallo_mobile/services/http/api_client.dart';
import 'package:kallo_mobile/shared/widgets/form/kallo_switch.dart';
import 'package:kallo_mobile/shell/kallo_app_theme.dart';

import '../../../app_fonts.dart';
import '../../../l10n_test_loader.dart';
import '../../privacy/ai_consent_providers_test.dart' show FakeApiClient;

Future<void> _pumpToggle(
  WidgetTester tester, {
  required FakeApiClient api,
  Locale locale = const Locale('en'),
}) async {
  tester.view.physicalSize = const Size(390, 844);
  tester.view.devicePixelRatio = 1.0;
  addTearDown(tester.view.reset);
  await tester.pumpWidget(
    ProviderScope(
      overrides: [
        apiClientProvider.overrideWithValue(api),
        currentSessionProvider.overrideWith((ref) => null),
        profileProvider.overrideWith(
          (ref) async => const ProfileRow({
            'onboardingStep': 3,
            'aiProcessingConsentedAt': '2026-09-25T12:10:00.000Z',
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
                home: const Scaffold(
                  body: Padding(
                    padding: EdgeInsets.all(16),
                    child: AiConsentToggle(),
                  ),
                ),
              ),
        ),
      ),
    ),
  );
  await tester.pumpAndSettle();
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpL10nBinding();
  setUpAll(loadAppFonts);

  testWidgets('a consent to the older text reads as on and can be withdrawn', (
    tester,
  ) async {
    final api =
        FakeApiClient()..reply = (_) => {'aiProcessingConsentedAt': null};
    await _pumpToggle(tester, api: api);
    KalloSwitch toggle() => tester.widget(find.byType(KalloSwitch));
    expect(toggle().value, isTrue);

    toggle().onChanged!(false);
    await tester.pumpAndSettle();

    expect(api.puts.single.$2, {'consented': false});
    expect(toggle().value, isFalse);
  });

  for (final code in ['en', 'vi']) {
    testWidgets('the $code line names both companies without being cut off', (
      tester,
    ) async {
      await _pumpToggle(tester, api: FakeApiClient(), locale: Locale(code));

      final line = find.textContaining('Anthropic');
      expect(tester.widget<Text>(line).data, endsWith('Google'));
      expect(
        tester
            .renderObject<RenderParagraph>(
              find.descendant(of: line, matching: find.byType(RichText)),
            )
            .didExceedMaxLines,
        isFalse,
      );
    });
  }
}
