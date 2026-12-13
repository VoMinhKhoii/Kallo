import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/features/logging/data/logging_providers.dart';
import 'package:kallo_mobile/features/logging/data/stream_analysis_controller.dart';
import 'package:kallo_mobile/features/logging/logic/feed/analysis/analysis_actions.dart';
import 'package:kallo_mobile/features/logging/logic/meal_log_mode.dart';
import 'package:kallo_mobile/features/privacy/data/ai_consent_providers.dart';
import 'package:kallo_mobile/features/privacy/widgets/ai_consent_sheet.dart';
import 'package:kallo_mobile/models/logging/cheat.dart';
import 'package:kallo_mobile/models/logging/streaming.dart';

import '../../../../l10n_test_loader.dart';
import 'analysis_host.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpL10nBinding();

  testWidgets('"Not now" sends nothing and leaves the composer alone', (
    tester,
  ) async {
    final h = await pumpAnalysis(tester, consented: false);
    h.send('phở bò, half eaten');
    await tester.pumpAndSettle();
    expect(find.byType(AiConsentSheet), findsOneWidget);
    await tester.tap(find.text('Not now'));
    await tester.pumpAndSettle();

    expect(h.api.sent, isEmpty);
    expect(h.composer.text, 'phở bò, half eaten');
    expect(h.stream.inFlight, isNull);
  });

  testWidgets('"Not now" hands a quick-log meal to the empty composer', (
    tester,
  ) async {
    final h = await pumpAnalysis(tester, consented: false);
    // Parked by the dashboard's quick-log sheet, which is gone by now: the
    // feed composer below has never held these words.
    expect(h.composer.text, isEmpty);
    h.run.startParked('cơm tấm sườn');
    await tester.pumpAndSettle();
    await tester.tap(find.text('Not now'));
    await tester.pumpAndSettle();

    expect(h.api.sent, isEmpty);
    expect(h.composer.text, 'cơm tấm sườn', reason: 'the typed meal survives');
  });

  testWidgets('a double tap opens one consent sheet and sends once', (
    tester,
  ) async {
    final h = await pumpAnalysis(tester, consented: false);
    h.send('bánh mì');
    h.run.submit('bánh mì');
    await tester.pumpAndSettle();
    expect(find.byType(AiConsentSheet), findsOneWidget);
    await tester.tap(find.text('Continue'));
    await tester.pumpAndSettle();

    expect(find.byType(AiConsentSheet), findsNothing);
    expect(h.api.puts, hasLength(1));
    expect(h.api.sent, hasLength(1));

    h.ref.read(streamAnalysisProvider.notifier).cancel();
    await tester.pump();
  });

  testWidgets(
    'a clarify goes through the same gate and keeps its card on "Not now"',
    (tester) async {
      final h = await pumpAnalysis(tester, consented: false);
      // Agreed for the first run, then withdrawn elsewhere while its question
      // card sat there.
      h.send('buffet');
      await tester.pumpAndSettle();
      await tester.tap(find.text('Continue'));
      await tester.pumpAndSettle();
      h.api.events.add(
        const CheatEstimateEvent(
          spec: CheatSliderSpec(
            sliders: [],
            clarifyingQuestion: CheatClarifyingQuestion(
              prompt: 'Which buffet?',
            ),
          ),
        ),
      );
      h.ref.read(aiConsentRecordProvider.notifier).markMissing();
      await tester.pumpAndSettle();

      h.run.restartClarify('Lẩu');
      await tester.pumpAndSettle();
      expect(find.byType(AiConsentSheet), findsOneWidget);
      await tester.tap(find.text('Not now'));
      await tester.pumpAndSettle();

      expect(h.api.sent, hasLength(1), reason: 'only the first run went out');
      expect(
        h.stream.revealed?.shownLabel,
        'buffet',
        reason: 'the question card stays',
      );
    },
  );

  for (final outcome in ['cancel', 'refused', 'same text']) {
    testWidgets('clarification preserves the editable meal ($outcome)', (
      tester,
    ) async {
      final h = await pumpAnalysis(tester);
      h.send('buffet');
      h.api.events.add(
        const CheatEstimateEvent(
          spec: CheatSliderSpec(
            sliders: [],
            clarifyingQuestion: CheatClarifyingQuestion(
              prompt: 'Which buffet?',
            ),
          ),
        ),
      );
      await tester.pump();
      if (outcome == 'same text') h.composer.text = 'buffet';
      h.run.restartClarify('Lẩu');
      if (outcome == 'same text') expect(h.composer.text, 'buffet');
      expect(h.api.sent.last.clarifyAnswer, 'Lẩu');
      if (outcome == 'refused') {
        h.refuse();
        await tester.pumpAndSettle();
        await tester.tap(find.text('Not now'));
        await tester.pumpAndSettle();
      } else {
        h.run.cancel(h.stream.inFlight);
      }
      expect(h.composer.text, 'buffet');
    });
  }

  testWidgets('"Continue" after a server refusal re-sends the same request', (
    tester,
  ) async {
    final h = await pumpAnalysis(tester);

    h.ref.read(mealLogModeProvider.notifier).state = MealLogMode.cheat;
    h.send('phở bò');
    await tester.pump();
    expect(h.api.sent, hasLength(1));

    // The server answered 403 ai_consent_required.
    h.ref.read(cheatIntensityProvider.notifier).state = CheatIntensity.heavy;
    h.refuse();
    await tester.pumpAndSettle();
    expect(find.byType(AiConsentSheet), findsOneWidget);
    await tester.tap(find.text('Continue'));
    await tester.pumpAndSettle();

    expect(h.api.sent, hasLength(2));
    expect(h.api.sent[1].toJson(), h.api.sent[0].toJson());
    expect(
      h.stream.failedTextOn('2026-09-25'),
      isNull,
      reason: 'no error card for a consent ask',
    );

    h.run.cancel(h.stream.inFlight);
    expect(h.composer.text, 'phở bò');
    h.run.retry();
    expect(h.api.sent, hasLength(2));
    h.send('cơm gà');
    expect(h.api.sent.last.message, 'cơm gà');
    expect(h.api.sent.last.attemptId, isNot(h.api.sent.first.attemptId));
    h.run.cancel(h.stream.inFlight);
  });

  testWidgets('consent after a refusal cannot erase a newer draft', (
    tester,
  ) async {
    final h = await pumpAnalysis(tester);
    h.send('phở bò');
    await tester.pump();
    h.composer.text = 'cơm gà';
    h.refuse();
    await tester.pumpAndSettle();
    expect(h.stream.refusal, PreStreamRefusal.consentRequired);
    await tester.tap(find.text('Continue'));
    await tester.pumpAndSettle();
    expect(h.api.sent, hasLength(2));
    expect(h.api.sent.last.toJson(), h.api.sent.first.toJson());
    expect(h.composer.text, 'cơm gà');
    h.run.cancel(h.stream.inFlight);
    expect(h.composer.text, 'cơm gà');
  });

  testWidgets('a late consent answer cannot send the previous account’s meal', (
    tester,
  ) async {
    final h = await pumpAnalysis(tester);
    h.send('phở bò');
    await tester.pump();
    h.refuse();
    await tester.pumpAndSettle();
    expect(h.stream.refusal, PreStreamRefusal.consentRequired);
    h.ref.read(h.owner.notifier).state = 'u2';
    await tester.pump();
    h.composer.text = 'bún chả';
    await tester.tap(find.text('Continue'));
    await tester.pumpAndSettle();
    expect(h.api.sent, hasLength(1));
    expect(h.composer.text, 'bún chả');
    expect(h.stream.status, StreamStatus.idle);
  });
}
