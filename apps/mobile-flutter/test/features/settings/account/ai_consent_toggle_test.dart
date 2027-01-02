import 'dart:async';

import 'package:flutter/cupertino.dart' show CupertinoActivityIndicator;
import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:kallo_mobile/features/onboarding/data/profile_row.dart';
import 'package:kallo_mobile/features/onboarding/providers/onboarding_providers.dart';
import 'package:kallo_mobile/features/privacy/data/ai_consent_providers.dart';
import 'package:kallo_mobile/features/privacy/widgets/ai_consent_dialog.dart';
import 'package:kallo_mobile/features/settings/widgets/account/ai_consent_toggle.dart';
import 'package:kallo_mobile/services/auth/session_provider.dart';
import 'package:kallo_mobile/services/http/api_client.dart';
import 'package:kallo_mobile/shared/widgets/feedback/adjacent_retry.dart';
import 'package:kallo_mobile/shared/widgets/form/kallo_switch.dart';
import 'package:kallo_mobile/shared/widgets/list/list_row.dart';
import 'package:kallo_mobile/shared/widgets/toast/top_toast_pill.dart';
import 'package:kallo_mobile/theme/kallo_colors.dart';

import '../../../app_fonts.dart';
import '../../../l10n_test_loader.dart';
import '../../privacy/ai_consent_test_support.dart';
import '../settings_test_support.dart';

Future<void> _pumpToggle(
  WidgetTester tester, {
  required FakeApiClient api,
  Locale locale = const Locale('en'),
  bool consented = true,
}) => pumpSettingsPage(
  tester,
  const Scaffold(
    body: Padding(padding: EdgeInsets.all(16), child: AiConsentToggle()),
  ),
  locale: locale,
  overrides: [
    apiClientProvider.overrideWithValue(api),
    currentSessionProvider.overrideWith((ref) => null),
    profileProvider.overrideWith(
      (ref) async => ProfileRow({
        'onboardingStep': 3,
        if (consented) 'aiProcessingConsentedAt': '2026-09-25T12:10:00.000Z',
      }),
    ),
  ],
);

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

  testWidgets('AI meal analysis carries the brain circuit icon', (
    tester,
  ) async {
    await _pumpToggle(tester, api: FakeApiClient());

    expect(
      tester.widget<ListRow>(find.byType(ListRow)).icon,
      LucideIcons.brainCircuit300,
    );
  });

  for (final code in ['en', 'vi']) {
    testWidgets('the $code line names both AIs without being cut off', (
      tester,
    ) async {
      await _pumpToggle(tester, api: FakeApiClient(), locale: Locale(code));

      final line = find.textContaining('Claude');
      final copy = tester.widget<Text>(line).data;
      expect(copy, contains('Google Gemini'));
      expect(
        copy,
        contains(
          code == 'en' ? 'deletes any shared voice sample' : 'xóa mẫu ghi âm',
        ),
      );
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

  testWidgets(
    'turning it on opens the full notice and Not now writes nothing',
    (tester) async {
      final api = FakeApiClient();
      await _pumpToggle(tester, api: api, consented: false);
      KalloSwitch toggle() => tester.widget(find.byType(KalloSwitch));
      expect(toggle().value, isFalse);

      toggle().onChanged!(true);
      toggle().onChanged!(true);
      await tester.pumpAndSettle();
      expect(find.byType(AiConsentDialog), findsOneWidget);
      expect(find.text('Learn more'), findsOneWidget);
      await tester.tap(find.text('Not now'));
      await tester.pumpAndSettle();

      expect(api.puts, isEmpty);
      expect(toggle().value, isFalse);
    },
  );

  testWidgets('only Allow turns it on', (tester) async {
    final api =
        FakeApiClient()
          ..reply =
              (_) => {
                'aiProcessingConsentedAt': kAiConsentTextDate.toIso8601String(),
              };
    await _pumpToggle(tester, api: api, consented: false);
    KalloSwitch toggle() => tester.widget(find.byType(KalloSwitch));

    toggle().onChanged!(true);
    await tester.pumpAndSettle();
    await tester.tap(find.text('Allow'));
    await tester.pumpAndSettle();

    expect(api.puts.single.$2, {'consented': true});
    expect(toggle().value, isTrue);
  });

  testWidgets('turning off shows progress in the row', (tester) async {
    final pending = Completer<Object?>();
    final api = FakeApiClient()..reply = (_) => pending.future;
    await _pumpToggle(tester, api: api);

    tester.widget<KalloSwitch>(find.byType(KalloSwitch)).onChanged!(false);
    await tester.pump();

    expect(find.text('Turning off…'), findsOneWidget);
    expect(find.byType(CupertinoActivityIndicator), findsOneWidget);
    expect(find.byType(KalloSwitch), findsNothing);

    pending.complete({'aiProcessingConsentedAt': null});
    await tester.pumpAndSettle();
    expect(find.text('Turning off…'), findsNothing);
  });

  testWidgets(
    'a refused turn-off says it is still on, in red, without a toast',
    (tester) async {
      final api =
          FakeApiClient()
            ..reply = _down
            ..getReply =
                (_) => {'aiProcessingConsentedAt': '2026-09-25T12:10:00.000Z'};
      await _pumpToggle(tester, api: api);

      tester.widget<KalloSwitch>(find.byType(KalloSwitch)).onChanged!(false);
      await tester.pumpAndSettle();

      const stillOn = 'Couldn’t turn it off. AI meal analysis is still on.';
      expect(find.text(stillOn), findsOneWidget);
      expect(
        tester.widget<Text>(find.text(stillOn)).style?.color,
        KalloColors.danger,
      );
      expect(find.byType(TopToastPill), findsNothing);
      final toggle = tester.widget<KalloSwitch>(find.byType(KalloSwitch));
      expect(toggle.value, isTrue);
      expect(toggle.onChanged, isNotNull, reason: 'still there to retry');
      expect(api.gets, ['/api/v1/onboarding/profile']);
    },
  );

  testWidgets(
    'an unverifiable turn-off claims neither state and can re-check',
    (tester) async {
      var reachable = false;
      Completer<void>? gate;
      final api =
          FakeApiClient()
            ..reply = _down
            ..getReply = (_) async {
              await gate?.future;
              return reachable
                  ? {'aiProcessingConsentedAt': null}
                  : _down(null);
            };
      await _pumpToggle(tester, api: api);

      tester.widget<KalloSwitch>(find.byType(KalloSwitch)).onChanged!(false);
      await tester.pumpAndSettle();

      expect(find.byType(KalloSwitch), findsNothing);
      expect(
        find.textContaining(
          'Couldn’t check this setting.\nAI analysis is paused.',
        ),
        findsOneWidget,
      );
      final reads = api.gets.length;

      gate = Completer<void>();
      await tester.tap(find.text('Check again'));
      await tester.pump();
      expect(find.textContaining('AI analysis is paused.'), findsOneWidget);
      expect(find.byType(CupertinoActivityIndicator), findsOneWidget);
      await tester.tap(find.byType(AdjacentRetry));
      await tester.pump();
      expect(api.gets, hasLength(reads + 1));
      gate.complete();
      await tester.pumpAndSettle();
      expect(find.byType(AdjacentRetry), findsOneWidget);
      expect(find.byType(KalloSwitch), findsNothing);

      reachable = true;
      await tester.tap(find.text('Check again'));
      await tester.pumpAndSettle();
      expect(
        tester.widget<KalloSwitch>(find.byType(KalloSwitch)).value,
        isFalse,
      );
      expect(api.puts, hasLength(1));
    },
  );
}

Never _down(Object? _) => throw Exception('down');
