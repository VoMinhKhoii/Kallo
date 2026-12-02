import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:kallo_mobile/features/logging/data/stream_analysis_controller.dart';
import 'package:kallo_mobile/features/logging/logic/feed/analysis/analysis_run.dart';
import 'package:kallo_mobile/features/logging/logic/relog/slash_token.dart';
import 'package:kallo_mobile/features/logging/widgets/composer/meal_input.dart';
import 'package:kallo_mobile/features/privacy/data/ai_consent_providers.dart';
import 'package:kallo_mobile/features/logging/widgets/relog/mention_text_controller.dart';
import 'package:kallo_mobile/models/logging/relog.dart';
import 'package:kallo_mobile/models/logging/streaming.dart';
import 'package:kallo_mobile/services/http/api_client.dart';
import 'package:kallo_mobile/models/http/stream_analyze_input.dart';

class _CapturingApi extends ApiClient {
  StreamAnalyzeInput? sent;

  @override
  Stream<StreamEvent> analyzeMeal(StreamAnalyzeInput input) {
    sent = input;
    return const Stream<StreamEvent>.empty();
  }
}

void _pick(MentionTextEditingController controller, String text, String name) {
  controller.value = TextEditingValue(
    text: text,
    selection: TextSelection.collapsed(offset: text.length),
  );
  controller.addMention(
    RelogDishCandidate(
      sourceMealId: 'meal-1',
      name: name,
      occurrenceCount: 1,
      lastLoggedAt: '2026-07-01T00:00:00.000Z',
      summary: const RelogMacroSummary(caloriesKcal: 410),
      mealItemOrder: 0,
      ingredientCount: 3,
    ),
    parseSlashToken(text, text.length)!,
    'stage-1',
  );
}

Future<(BuildContext, WidgetRef, ProviderContainer, _CapturingApi)> _host(
  WidgetTester tester,
) async {
  final api = _CapturingApi();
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
  return (context, ref, container, api);
}

void main() {
  testWidgets('blank lines around a plain submit never reach the bubble', (
    tester,
  ) async {
    final (context, ref, container, api) = await _host(tester);
    final composer = MentionTextEditingController();
    addTearDown(composer.dispose);
    final run = FeedAnalysisRun(
      composer: composer,
      input: MealInputController(),
      onChanged: () {},
      onScrollToAnswer: () {},
    );

    run.startPlain(
      context,
      ref,
      userId: 'u1',
      date: '2026-12-02',
      text: '\n\n\n\n\nsushi\n ',
    );
    await tester.pump();

    expect(run.inFlightLabel, 'sushi');
    expect(api.sent!.message, 'sushi');

    container.read(streamAnalysisProvider.notifier).cancel();
    await tester.pump();
  });

  testWidgets('blank lines around a combined submit leave its label too', (
    tester,
  ) async {
    final (context, ref, container, api) = await _host(tester);
    final composer = MentionTextEditingController();
    addTearDown(composer.dispose);
    _pick(composer, '\n\n/', 'Cơm tấm');
    composer.setTextAndSync('${composer.text}và phở bò\n\n');
    final run = FeedAnalysisRun(
      composer: composer,
      input: MealInputController(),
      onChanged: () {},
      onScrollToAnswer: () {},
    );

    run.startCombined(
      context,
      ref,
      userId: 'u1',
      date: '2026-12-02',
      freeText: composer.freeText,
      refs: [for (final entry in composer.entries) entry.ref],
      pickNames: const ['Cơm tấm'],
    );
    await tester.pump();

    expect(run.inFlightLabel, 'Cơm tấm và phở bò');
    expect(api.sent!.message, 'và phở bò');
    expect(api.sent!.displayText, 'Cơm tấm và phở bò');

    container.read(streamAnalysisProvider.notifier).cancel();
    await tester.pump();
  });
}
