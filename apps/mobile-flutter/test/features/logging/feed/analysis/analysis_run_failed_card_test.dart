import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/features/logging/logic/feed/analysis/analysis_actions.dart';
import 'package:kallo_mobile/models/logging/relog.dart';
import 'package:kallo_mobile/models/logging/streaming.dart';

import '../../../../l10n_test_loader.dart';
import 'analysis_host.dart';

const _monday = '2026-08-10';
const _tuesday = '2026-08-11';
const _dropped = StreamErrorEvent(
  code: 'CONNECTION_ERROR',
  message: 'Connection lost',
  retryable: true,
);
const _rejected = StreamErrorEvent(
  code: 'INVALID_INPUT',
  message: 'Not a meal',
  retryable: false,
);

Future<void> _openDay(WidgetTester tester, AnalysisHost h, String date) async {
  h.date = date;
  tester.element(find.byType(Consumer)).markNeedsBuild();
  await tester.pump();
}

Future<void> _settleToast(WidgetTester tester) async {
  await tester.pump(const Duration(seconds: 3));
  await tester.pumpAndSettle();
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpL10nBinding();

  testWidgets(
    'an ordinary failure stays on its card and the composer stays clear',
    (tester) async {
      final h = await pumpAnalysis(tester);
      h.send('chicken and rice with a fried egg');
      await tester.pump();
      h.api.events.add(_dropped);
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 400));

      expect(find.text('Couldn’t analyze this meal.'), findsOneWidget);
      expect(
        h.stream.failedTextOn(h.date),
        'chicken and rice with a fried egg',
      );
      expect(h.composer.text, isEmpty);
      await _openDay(tester, h, h.date);
      expect(h.composer.text, isEmpty, reason: 'the card holds the note');

      h.run.retry();
      expect(h.api.sent, hasLength(2));
      expect(identical(h.api.sent[0], h.api.sent[1]), isTrue);
      expect(h.composer.text, isEmpty);
      await _settleToast(tester);
    },
  );

  testWidgets('a retry with picks re-sends them and keeps the composer clear', (
    tester,
  ) async {
    final h = await pumpAnalysis(tester);
    const pick = RelogMealRef(sourceMealId: 'meal-1');
    h.composer.insertPick('/Cơm tấm', pick, 'pick-1');
    h.composer.setTextAndSync('${h.composer.text}và trứng');
    h.run.submit('và trứng', refs: const [pick]);
    await tester.pump();
    h.api.events.add(_dropped);
    await tester.pump();

    expect(h.composer.text, isEmpty);
    expect(h.composer.entries, isEmpty);
    h.run.retry();
    expect(h.api.sent, hasLength(2));
    expect(h.api.sent.last.refs, [pick]);
    await _settleToast(tester);
  });

  testWidgets('a card replaced from another day returns its note on that day', (
    tester,
  ) async {
    final h = await pumpAnalysis(tester);
    await _openDay(tester, h, _monday);
    h.send('phở bò');
    h.api.events.add(_dropped);
    await tester.pump();
    expect(h.composer.text, isEmpty);

    await _openDay(tester, h, _tuesday);
    expect(h.composer.text, isEmpty);
    h.send('bún chả');
    expect(h.stream.failedTextOn(_monday), isNull);
    h.api.events.add(const AnalysisCompleteEvent(analysisId: 'staged'));
    await tester.pump();
    expect(h.composer.text, isEmpty);

    await _openDay(tester, h, _monday);
    expect(h.composer.text, 'phở bò');
    await _settleToast(tester);
  });

  testWidgets('an off-day failure shows on its card, not in the composer', (
    tester,
  ) async {
    final h = await pumpAnalysis(tester);
    await _openDay(tester, h, _monday);
    h.send('phở bò');
    await _openDay(tester, h, _tuesday);
    h.api.events.add(_dropped);
    await tester.pump();

    await _openDay(tester, h, _monday);
    expect(h.stream.failedTextOn(_monday), 'phở bò');
    expect(h.composer.text, isEmpty);
    await _settleToast(tester);
  });

  testWidgets('a returned note never overwrites newer typing', (tester) async {
    final h = await pumpAnalysis(tester);
    await _openDay(tester, h, _monday);
    h.send('phở bò');
    h.api.events.add(_dropped);
    await tester.pump();

    await _openDay(tester, h, _tuesday);
    h.send('bún chả');
    h.api.events.add(const AnalysisCompleteEvent(analysisId: 'staged'));
    await tester.pump();
    h.composer.text = 'trà đá';

    await _openDay(tester, h, _monday);
    expect(h.composer.text, 'trà đá');
    await _settleToast(tester);
  });

  testWidgets('Discard drops the note for good and leaves typing alone', (
    tester,
  ) async {
    final h = await pumpAnalysis(tester);
    await _openDay(tester, h, _monday);
    h.send('phở bò');
    h.api.events.add(_dropped);
    await tester.pump();
    h.composer.text = 'trà đá';

    h.run.clear(h.stream.failed);
    expect(h.stream.failed, isNull);
    expect(h.composer.text, 'trà đá');
    h.composer.clear();

    await _openDay(tester, h, _tuesday);
    await _openDay(tester, h, _monday);
    expect(h.composer.text, isEmpty);
    await _settleToast(tester);
  });

  testWidgets('a non-retryable failure still hands the note back to edit', (
    tester,
  ) async {
    final h = await pumpAnalysis(tester);
    h.send('xyz');
    await tester.pump();
    h.api.events.add(_rejected);
    await tester.pump();

    expect(h.stream.retryable, isFalse);
    expect(h.stream.failedTextOn(h.date), 'xyz');
    expect(h.composer.text, 'xyz');
    await _settleToast(tester);
  });

  testWidgets('an account switch forgets a held note', (tester) async {
    final h = await pumpAnalysis(tester);
    await _openDay(tester, h, _monday);
    h.send('phở bò');
    h.api.events.add(_dropped);
    await tester.pump();

    h.ref.read(h.owner.notifier).state = 'u2';
    await tester.pump();
    h.ref.read(h.owner.notifier).state = 'u1';
    await tester.pump();
    await _openDay(tester, h, _monday);
    expect(h.composer.text, isEmpty);
    await _settleToast(tester);
  });
}
