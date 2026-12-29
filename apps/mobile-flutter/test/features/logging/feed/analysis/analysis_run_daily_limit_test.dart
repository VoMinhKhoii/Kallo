import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/features/logging/logic/feed/analysis/analysis_actions.dart';
import 'package:kallo_mobile/features/logging/widgets/sheets/manual/manual_log_sheet.dart';
import 'package:kallo_mobile/models/logging/streaming.dart';
import 'package:kallo_mobile/shared/widgets/dialog/kallo_confirm_dialog.dart';

import '../../../../l10n_test_loader.dart';
import 'analysis_host.dart';

const _dailyLimit = StreamErrorEvent(
  code: 'RATE_LIMITED',
  message: 'You have used today’s 30 AI meal logs.',
  retryable: true,
  status: 429,
  reason: 'daily_limit',
);

const _inFlight = StreamErrorEvent(
  code: 'RATE_LIMITED',
  message: 'Your last meal is still analyzing',
  retryable: true,
  status: 429,
);

const _dropped = StreamErrorEvent(
  code: 'CONNECTION_ERROR',
  message: 'Connection lost',
  retryable: true,
);

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpL10nBinding();

  testWidgets(
    'the daily limit asks once and keeps the note in a free composer',
    (tester) async {
      final h = await pumpAnalysis(tester);
      h.send('chicken and rice with a fried egg');
      await tester.pump();
      expect(h.composer.text, isEmpty);

      h.api.events.add(_dailyLimit);
      await tester.pumpAndSettle();

      expect(find.byType(KalloConfirmDialog), findsOneWidget);
      expect(find.text('Daily AI limit reached'), findsOneWidget);
      expect(h.composer.text, 'chicken and rice with a fried egg');
      expect(h.stream.failed, isNull, reason: 'no failed card beside the note');

      await tester.tap(find.text('Keep note'));
      await tester.pumpAndSettle();

      expect(find.byType(KalloConfirmDialog), findsNothing);
      expect(h.composer.text, 'chicken and rice with a fried egg');
      expect(h.api.sent, hasLength(1), reason: 'nothing is resent');
    },
  );

  testWidgets('Enter manually opens the manual log sheet for that day', (
    tester,
  ) async {
    final h = await pumpAnalysis(tester);
    h.send('bún chả, 2 nem');
    await tester.pump();
    h.api.events.add(_dailyLimit);
    await tester.pumpAndSettle();

    await tester.tap(find.text('Enter manually'));
    await tester.pumpAndSettle();

    final sheet = tester.widget<ManualLogSheet>(find.byType(ManualLogSheet));
    expect(sheet.date, '2026-09-25');
    expect(h.composer.text, 'bún chả, 2 nem');
    expect(h.api.sent, hasLength(1));
  });

  testWidgets('newer typing is never overwritten; the note stays on its card', (
    tester,
  ) async {
    final h = await pumpAnalysis(tester);
    h.send('phở bò tái');
    await tester.pump();
    h.composer.text = 'cơm tấm';

    h.api.events.add(_dailyLimit);
    await tester.pumpAndSettle();

    expect(find.byType(KalloConfirmDialog), findsOneWidget);
    expect(h.composer.text, 'cơm tấm');
    expect(h.stream.failed?.shownLabel, 'phở bò tái');
    expect(h.stream.retryable, isFalse);

    await tester.tap(find.text('Keep note'));
    await tester.pumpAndSettle();
    h.run.retry();
    expect(h.api.sent, hasLength(1), reason: 'no retry against the limit');
  });

  testWidgets('other limits stay an ordinary retryable failure with a toast', (
    tester,
  ) async {
    final h = await pumpAnalysis(tester);
    h.send('bánh mì');
    await tester.pump();

    h.api.events.add(_inFlight);
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 400));

    expect(find.byType(KalloConfirmDialog), findsNothing);
    expect(find.text(_inFlight.message), findsOneWidget);
    expect(h.stream.failed?.shownLabel, 'bánh mì');
    expect(h.stream.retryable, isTrue);
    await tester.pump(const Duration(seconds: 3));
    await tester.pumpAndSettle();
  });

  testWidgets('a retry re-sends the same request and recovers', (tester) async {
    final h = await pumpAnalysis(tester);
    h.send('cơm gà');
    await tester.pump();
    h.api.events.add(_dropped);
    await tester.pump();
    await tester.pump(const Duration(seconds: 3));
    await tester.pumpAndSettle();
    h.composer.text = 'trà đá';

    h.run.retry();
    await tester.pump();

    expect(h.api.sent, hasLength(2));
    expect(identical(h.api.sent[0], h.api.sent[1]), isTrue);
    expect(h.composer.text, 'trà đá', reason: 'newer typing is left alone');
    expect(h.stream.inFlight?.shownLabel, 'cơm gà');

    h.api.events.add(const AnalysisCompleteEvent(analysisId: 'a-1'));
    await tester.pumpAndSettle();
    expect(h.stream.status, StreamStatus.done);
    expect(h.stream.failed, isNull);
  });
}
