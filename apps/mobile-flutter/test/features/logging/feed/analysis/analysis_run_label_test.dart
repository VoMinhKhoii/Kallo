import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/features/logging/logic/feed/analysis/analysis_actions.dart';
import 'package:kallo_mobile/features/logging/logic/relog/slash_token.dart';
import 'package:kallo_mobile/features/logging/widgets/relog/mention_text_controller.dart';
import 'package:kallo_mobile/models/logging/relog.dart';

import '../../../../l10n_test_loader.dart';
import 'analysis_host.dart';

/// Stage a pick into [controller] the way the picker does, over a `/` token
/// the caller has already typed at the end of [text].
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

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpL10nBinding();

  testWidgets(
    'a combined submit keeps the sentence order, trims the label and hands back the exact draft',
    (tester) async {
      final h = await pumpAnalysis(tester);
      final composer = h.composer;
      _pick(composer, '\n\n/', 'Cơm tấm');
      composer.setTextAndSync('${composer.text}và phở bò\n\n');
      final draft = composer.snapshot();
      h.run.submit(composer.freeText, refs: [composer.entries.single.ref]);

      final sent = h.api.sent.single;
      expect(sent.message, 'và phở bò');
      expect(sent.toJson()['displayText'], 'Cơm tấm và phở bò');
      expect(h.stream.inFlight?.shownLabel, 'Cơm tấm và phở bò');
      expect(composer.text, isEmpty);
      expect(composer.entries, isEmpty);
      h.run.cancel(h.stream.inFlight);
      expect(composer.text, draft.text);
      expect(composer.entries.single.ref, draft.mentions.single.ref);
    },
  );

  testWidgets(
    'blank lines around a plain meal stay out of its request and bubble',
    (tester) async {
      final h = await pumpAnalysis(tester);
      const text = '\n\n\n\n\nsushi\n ';
      h.send(text);
      expect(h.stream.inFlight?.shownLabel, 'sushi');
      expect(h.api.sent.single.message, 'sushi');
      expect(h.api.sent.single.toJson().containsKey('displayText'), isFalse);
      h.run.cancel(h.stream.inFlight);
      expect(h.composer.text, text);
    },
  );
}
