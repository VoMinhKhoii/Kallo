import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/features/logging/data/logging_ui_state.dart';
import 'package:kallo_mobile/features/logging/data/stream_analysis_controller.dart';
import 'package:kallo_mobile/features/logging/logic/feed/analysis/analysis_actions.dart';
import 'package:kallo_mobile/features/privacy/data/ai_consent_providers.dart';
import 'package:kallo_mobile/features/privacy/widgets/ai_consent_dialog.dart';
import 'package:kallo_mobile/models/logging/streaming.dart';
import 'package:kallo_mobile/shared/widgets/toast/top_toast_pill.dart';

import '../../../../l10n_test_loader.dart';
import 'analysis_host.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpL10nBinding();

  testWidgets(
    'a refusal after Allow stops with the note kept and no second ask',
    (tester) async {
      final h = await pumpAnalysis(tester);
      h.send('phở bò');
      await tester.pump();
      h.refuse();
      await tester.pumpAndSettle();
      expect(find.byType(AiConsentDialog), findsOneWidget);
      await tester.tap(find.text('Allow'));
      await tester.pumpAndSettle();
      expect(h.api.sent, hasLength(2));

      h.refuse();
      await tester.pumpAndSettle();

      expect(find.byType(AiConsentDialog), findsNothing);
      expect(find.byType(TopToastPill), findsNothing);
      expect(h.api.sent, hasLength(2), reason: 'no third attempt');
      expect(h.api.puts, hasLength(1));
      expect(h.composer.text, 'phở bò');
      expect(h.stream.status, StreamStatus.idle);
      expect(h.stream.failedTextOn('2026-09-25'), isNull);
      final kept = h.ref.read(consentKeptNoteProvider);
      expect(kept?.owns(h.composer.snapshot()), isTrue);
      expect(h.ref.read(aiConsentProvider), isFalse);
    },
  );

  testWidgets('a refusal right after the upfront ask stops at once', (
    tester,
  ) async {
    final h = await pumpAnalysis(tester, consented: false);
    h.send('bún chả');
    await tester.pumpAndSettle();
    await tester.tap(find.text('Allow'));
    await tester.pumpAndSettle();
    expect(h.api.sent, hasLength(1));

    h.refuse();
    await tester.pumpAndSettle();

    expect(find.byType(AiConsentDialog), findsNothing);
    expect(h.api.sent, hasLength(1));
    expect(h.composer.text, 'bún chả');
    expect(h.ref.read(consentKeptNoteProvider), isNotNull);

    h.run.submit('bún chả');
    await tester.pumpAndSettle();
    expect(
      find.byType(AiConsentDialog),
      findsOneWidget,
      reason: 'the next Send asks first',
    );
    await tester.tap(find.text('Not now'));
    await tester.pumpAndSettle();
    expect(h.api.sent, hasLength(1));
    expect(h.composer.text, 'bún chả');
  });

  testWidgets('Review asks for permission only and never sends', (
    tester,
  ) async {
    final h = await pumpAnalysis(tester, consented: false);
    h.send('cơm tấm');
    await tester.pumpAndSettle();
    await tester.tap(find.text('Allow'));
    await tester.pumpAndSettle();
    h.refuse();
    await tester.pumpAndSettle();

    final review = h.run.reviewConsent();
    await tester.pumpAndSettle();
    await tester.tap(find.text('Not now'));
    await tester.pumpAndSettle();
    await review;
    expect(h.ref.read(consentKeptNoteProvider), isNotNull);

    final again = h.run.reviewConsent();
    await tester.pumpAndSettle();
    await tester.tap(find.text('Allow'));
    await tester.pumpAndSettle();
    await again;

    expect(h.ref.read(consentKeptNoteProvider), isNull);
    expect(h.api.sent, hasLength(1), reason: 'no automatic send');
    expect(h.composer.text, 'cơm tấm');
    expect(h.ref.read(aiConsentProvider), isTrue);

    h.run.submit('cơm tấm');
    await tester.pump();
    expect(find.byType(AiConsentDialog), findsNothing);
    expect(h.api.sent, hasLength(2));
    h.run.cancel(h.stream.inFlight);
  });

  testWidgets('a stop never replaces newer typing', (tester) async {
    final h = await pumpAnalysis(tester, consented: false);
    h.send('phở');
    await tester.pumpAndSettle();
    await tester.tap(find.text('Allow'));
    await tester.pumpAndSettle();
    h.composer.text = 'bánh xèo';

    h.refuse();
    await tester.pumpAndSettle();

    expect(h.composer.text, 'bánh xèo');
    expect(
      h.ref.read(consentKeptNoteProvider)?.owns(h.composer.snapshot()),
      isFalse,
    );
  });

  testWidgets('an unrelated 403 is not read as a consent refusal', (
    tester,
  ) async {
    final h = await pumpAnalysis(tester);
    h.send('gỏi cuốn');
    await tester.pump();
    h.api.events.add(
      const StreamErrorEvent(
        code: 'forbidden',
        message: '',
        retryable: false,
        status: 403,
      ),
    );
    await tester.pumpAndSettle();

    expect(find.byType(AiConsentDialog), findsNothing);
    expect(h.ref.read(consentKeptNoteProvider), isNull);
    expect(h.ref.read(aiConsentProvider), isTrue);
    expect(h.ref.read(streamAnalysisProvider).inFlight, isNull);
  });
}
