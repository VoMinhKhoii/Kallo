import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:kallo_mobile/features/logging/data/stream_analysis_controller.dart';
import 'package:kallo_mobile/features/logging/logic/feed/analysis/analysis_actions.dart';
import 'package:kallo_mobile/features/logging/logic/feed/analysis/analysis_run.dart';
import 'package:kallo_mobile/features/logging/widgets/composer/meal_input.dart';
import 'package:kallo_mobile/features/privacy/data/ai_consent_providers.dart';
import 'package:kallo_mobile/features/logging/widgets/relog/mention_text_controller.dart';
import 'package:kallo_mobile/models/logging/streaming.dart';
import 'package:kallo_mobile/services/http/api_client.dart';
import 'package:kallo_mobile/models/http/stream_analyze_input.dart';

/// An analysis that goes out and never answers on its own, so the test decides
/// when — and on which day — the answer lands.
class _HangingApi extends ApiClient {
  final StreamController<StreamEvent> _events =
      StreamController<StreamEvent>.broadcast();
  final List<StreamAnalyzeInput> sent = [];

  @override
  Stream<StreamEvent> analyzeMeal(StreamAnalyzeInput input) {
    sent.add(input);
    return _events.stream;
  }
}

const _monday = '2026-08-10';
const _tuesday = '2026-08-11';
const AnalysisFailure _serverError = (
  retryable: true,
  paymentRequired: false,
  consentRequired: false,
);

Future<
  ({
    _HangingApi api,
    BuildContext context,
    WidgetRef ref,
    FeedAnalysisRun run,
    ProviderContainer container,
  })
>
_pumpRun(WidgetTester tester) async {
  final api = _HangingApi();
  final container = ProviderContainer(
    overrides: [
      apiClientProvider.overrideWithValue(api),
      aiConsentProvider.overrideWithValue(true),
    ],
  );
  addTearDown(container.dispose);
  late BuildContext context;
  late WidgetRef ref;
  await tester.pumpWidget(
    UncontrolledProviderScope(
      container: container,
      child: Consumer(
        builder: (c, r, _) {
          context = c;
          ref = r;
          return const SizedBox();
        },
      ),
    ),
  );
  final composer = MentionTextEditingController();
  addTearDown(composer.dispose);
  final run = FeedAnalysisRun(
    composer: composer,
    input: MealInputController(),
    onChanged: () {},
    onScrollToAnswer: () {},
  );
  return (api: api, context: context, ref: ref, run: run, container: container);
}

void main() {
  testWidgets('an answer outlives the day it was sent on', (tester) async {
    // `FeedArea` is not keyed by date: paging to another day changes the target
    // under a [FeedAnalysisRun] that stays. An analysis is slow enough to
    // outlive that, and the completion used whatever day was on screen when it
    // landed rather than the day it was sent on.
    final container = ProviderContainer(
      overrides: [
        apiClientProvider.overrideWithValue(_HangingApi()),
        // Consent on record: the run starts at once, as before the gate.
        aiConsentProvider.overrideWithValue(true),
      ],
    );
    addTearDown(container.dispose);

    late BuildContext context;
    late WidgetRef ref;
    await tester.pumpWidget(
      UncontrolledProviderScope(
        container: container,
        child: Consumer(
          builder: (c, r, _) {
            context = c;
            ref = r;
            return const SizedBox();
          },
        ),
      ),
    );

    // The answer's only feedback is a haptic — it does not scroll the feed,
    // which by then holds a turn the user is reading. The send's own ride to
    // the top is counted separately.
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

    var pinned = 0;
    final composer = MentionTextEditingController();
    addTearDown(composer.dispose);
    final run = FeedAnalysisRun(
      composer: composer,
      input: MealInputController(),
      onChanged: () {},
      onScrollToAnswer: () => pinned++,
    );

    // Sent on Monday, answered while Monday is still on screen.
    run.startPlain(
      context,
      ref,
      userId: 'u1',
      date: '2026-08-10',
      text: 'phở bò',
    );
    expect(pinned, 1, reason: 'the SEND carries its turn to the top');
    pinned = 0;
    buzzed = 0;
    run.reveal(ref, userId: 'u1', date: '2026-08-10');
    await tester.pump();
    expect(buzzed, 1, reason: 'the answer for the day on screen belongs on it');
    expect(
      pinned,
      0,
      reason: 'and it lands in the room the send left, without scrolling',
    );

    // Sent on Monday, answered after the user paged to Tuesday. The card is
    // pinned to `stream.loggedDate` by [FeedViewState], so Tuesday's feed has
    // nothing new on it — buzzing for it is an answer delivered to the wrong
    // screen.
    run.startPlain(
      context,
      ref,
      userId: 'u1',
      date: '2026-08-10',
      text: 'bún chả',
    );
    buzzed = 0;
    run.reveal(ref, userId: 'u1', date: '2026-08-11');
    await tester.pump();
    expect(
      buzzed,
      0,
      reason: "Monday's answer must not buzz for Tuesday's feed",
    );

    // The reveal is kept, not thrown away — paging back to Monday still finds
    // the answer waiting to be confirmed.
    expect(run.revealRawInput, 'bún chả');

    container.read(streamAnalysisProvider.notifier).cancel();
    await tester.pump();
  });

  testWidgets('a failed card shows only on the day it was sent on', (
    tester,
  ) async {
    final h = await _pumpRun(tester);

    h.run.startPlain(
      h.context,
      h.ref,
      userId: 'u1',
      date: _monday,
      text: 'phở bò',
    );
    await tester.pump();
    h.run.fail(h.context, h.ref, _serverError);
    await tester.pump();

    expect(h.run.failedTextOn(_monday), 'phở bò');
    expect(
      h.run.failedTextOn(_tuesday),
      isNull,
      reason: "Monday's failed card must not follow the user to Tuesday",
    );
    expect(
      h.run.failedTextOn(_monday),
      'phở bò',
      reason: 'paging back to Monday finds the failed card still there',
    );

    h.container.read(streamAnalysisProvider.notifier).cancel();
    await tester.pump();
  });

  testWidgets('a retry logs to the day the meal was sent on', (tester) async {
    final h = await _pumpRun(tester);

    h.run.startPlain(
      h.context,
      h.ref,
      userId: 'u1',
      date: _monday,
      text: 'phở bò',
    );
    await tester.pump();
    h.run.fail(h.context, h.ref, _serverError);
    await tester.pump();

    h.run.retry(h.context, h.ref, userId: 'u1', date: _tuesday);
    await tester.pump();

    expect(h.api.sent, hasLength(2));
    expect(
      h.api.sent.last.loggedDate,
      _monday,
      reason: 'a retry pressed while Tuesday is open still logs to Monday',
    );
    expect(h.api.sent.last.attemptId, h.api.sent.first.attemptId);

    h.container.read(streamAnalysisProvider.notifier).cancel();
    await tester.pump();
  });

  testWidgets('a fresh send on another day replaces the failed card', (
    tester,
  ) async {
    final h = await _pumpRun(tester);

    h.run.startPlain(
      h.context,
      h.ref,
      userId: 'u1',
      date: _monday,
      text: 'phở bò',
    );
    await tester.pump();
    h.run.fail(h.context, h.ref, _serverError);
    await tester.pump();

    h.run.startPlain(
      h.context,
      h.ref,
      userId: 'u1',
      date: _tuesday,
      text: 'bún chả',
    );
    await tester.pump();

    expect(h.api.sent.last.loggedDate, _tuesday);
    expect(
      h.run.failedTextOn(_monday),
      isNull,
      reason: 'a new send drops the old failed card',
    );
    expect(h.run.failedTextOn(_tuesday), isNull);

    h.run.fail(h.context, h.ref, _serverError);
    await tester.pump();
    expect(h.run.failedTextOn(_tuesday), 'bún chả');
    expect(h.run.failedTextOn(_monday), isNull);

    h.container.read(streamAnalysisProvider.notifier).cancel();
    await tester.pump();
  });
}
