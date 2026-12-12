import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/features/logging/logic/feed/analysis/analysis_actions.dart';
import 'package:kallo_mobile/models/logging/streaming.dart';

import '../../../../l10n_test_loader.dart';
import 'analysis_host.dart';

const _monday = '2026-08-10';
const _tuesday = '2026-08-11';
const _failure = StreamErrorEvent(
  code: 'timeout',
  message: '',
  retryable: true,
);
const _answer = AnalysisCompleteEvent(analysisId: 'staged');

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpL10nBinding();

  testWidgets('only a visible answer buzzes, even after cancellation', (
    tester,
  ) async {
    final h = await pumpAnalysis(tester);
    h.date = _monday;
    var buzzed = 0;
    tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(
      SystemChannels.platform,
      (call) async {
        if (call.method == 'HapticFeedback.vibrate') buzzed++;
        return null;
      },
    );
    addTearDown(
      () => tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(
        SystemChannels.platform,
        null,
      ),
    );

    h.send('phở bò');
    expect(h.pins, 1);
    h.api.events.add(_answer);
    await tester.pump();
    expect(buzzed, 1);
    expect(h.pins, 1);

    h.send('bún chả');
    h.date = _tuesday;
    h.api.events.add(_answer);
    await tester.pump();
    expect(buzzed, 1);
    expect(h.stream.revealed?.shownLabel, 'bún chả');
    expect(h.api.days, isNotEmpty);
    expect(h.api.days, everyElement(_monday));

    h.send('bánh mì');
    h.run.cancel(h.stream.inFlight);
    h.api.events.add(_answer);
    await tester.pump();
    expect(buzzed, 1);
    expect(h.stream.revealed, isNull);
    expect(h.stream.failed, isNull);
  });

  testWidgets('a failed card and its retry stay on the original day', (
    tester,
  ) async {
    final h = await pumpAnalysis(tester);
    h.date = _monday;
    h.send('phở bò');
    h.date = _tuesday;
    h.api.events.add(_failure);
    await tester.pump();

    expect(h.composer.text, isEmpty);
    expect(h.stream.failedTextOn(_monday), 'phở bò');
    expect(h.stream.failedTextOn(_tuesday), isNull);
    h.composer.text = 'bún chả';
    h.run.retry();
    expect(h.api.sent, hasLength(2));
    expect(h.api.sent.last.toJson(), h.api.sent.first.toJson());
    expect(h.api.sent.last.loggedDate, _monday);
    expect(h.pins, 1);
    expect(h.composer.text, 'bún chả');

    h.run.cancel(h.stream.inFlight);
    h.run.retry();
    expect(h.api.sent, hasLength(2));
    expect(h.composer.text, 'bún chả');
    expect(h.stream.failed, isNull);
  });

  testWidgets('a fresh send on another day replaces the failed card', (
    tester,
  ) async {
    final h = await pumpAnalysis(tester);
    h.date = _monday;
    h.send('phở bò');
    h.api.events.add(_failure);
    await tester.pump();
    expect(h.stream.failedTextOn(_monday), 'phở bò');

    h.date = _tuesday;
    h.send('bún chả');
    expect(h.api.sent.last.loggedDate, _tuesday);
    expect(h.stream.failed, isNull);

    h.api.events.add(_failure);
    await tester.pump();
    expect(h.stream.failedTextOn(_tuesday), 'bún chả');
    expect(h.stream.failedTextOn(_monday), isNull);
  });

  testWidgets('a cancelled timer cannot fail the next analysis', (
    tester,
  ) async {
    final h = await pumpAnalysis(tester);
    h.send('phở bò');
    await tester.pump(const Duration(seconds: 40));
    h.run.cancel(h.stream.inFlight);
    h.send('bún chả');
    await tester.pump(const Duration(seconds: 6));
    expect(h.stream.inFlight?.shownLabel, 'bún chả');
    await tester.pump(const Duration(seconds: 39));
    expect(h.stream.failedTextOn(h.date), 'bún chả');
    expect(h.composer.text, 'bún chả');
    expect(h.stream.retryable, isTrue);
  });

  testWidgets(
    'a transport close returns the draft without waiting for the timeout',
    (tester) async {
      final h = await pumpAnalysis(tester);
      h.send('bánh mì');
      h.api.events.close();
      await tester.pump();
      expect(h.stream.failedTextOn(h.date), 'bánh mì');
      expect(h.composer.text, 'bánh mì');
      expect(h.stream.retryable, isTrue);
    },
  );
}
