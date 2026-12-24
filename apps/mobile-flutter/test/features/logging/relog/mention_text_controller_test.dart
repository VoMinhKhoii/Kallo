import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:kallo_mobile/features/logging/logic/relog/mentions.dart';
import 'package:kallo_mobile/features/logging/widgets/relog/mention_text_controller.dart';
import 'package:kallo_mobile/models/logging/relog.dart';
import 'package:kallo_mobile/theme/kallo_colors.dart';

RelogDishCandidate _dish(String name, {int order = 0}) => RelogDishCandidate(
  sourceMealId: 'meal-1',
  name: name,
  occurrenceCount: 2,
  lastLoggedAt: '2026-07-01T00:00:00.000Z',
  summary: const RelogMacroSummary(caloriesKcal: 410, proteinG: 20),
  mealItemOrder: order,
  ingredientCount: 3,
);

/// Type [value] into the controller and let it re-locate its mentions, the way
/// the composer's onChanged does.
void _type(MentionTextEditingController c, String value) {
  c.value = TextEditingValue(
    text: value,
    selection: TextSelection.collapsed(offset: value.length),
  );
  c.syncMentions();
}

/// Pick a candidate at whatever `/` token is currently open.
bool _pick(
  MentionTextEditingController c,
  RelogCandidate candidate,
  String stageId,
) {
  final token = c.activeToken;
  expect(token, isNotNull, reason: 'no `/` token open to pick into');
  return c.addMention(candidate, token!, stageId);
}

void main() {
  late MentionTextEditingController c;

  setUp(() => c = MentionTextEditingController());
  tearDown(() => c.dispose());

  group('scanned picks', () {
    const milk = BarcodeRef(barcode: '8935001234567', grams: 180);

    test('splices in at the caret, mid-sentence', () {
      _type(c, '2 shot cafe +  đá');
      // Caret between the '+' and 'đá' — where the user left it.
      c.value = c.value.copyWith(
        selection: const TextSelection.collapsed(offset: 14),
      );

      expect(c.insertPick('Sữa tươi TH (180g)', milk, 'stage-1'), isTrue);

      expect(c.text, '2 shot cafe + Sữa tươi TH (180g) đá');
      expect(c.entries.single.ref, milk);
      expect(
        c.freeText,
        '2 shot cafe + đá',
        reason: 'the AI sees the sentence WITHOUT the scanned product',
      );
    });

    test('appends when nothing has been typed yet', () {
      expect(c.insertPick('Sữa tươi TH (180g)', milk, 'stage-1'), isTrue);
      expect(c.text, 'Sữa tươi TH (180g) ');
      expect(c.entries, hasLength(1));
    });

    test('drops its reference when the label is broken, like a relog pick', () {
      c.insertPick('Sữa tươi TH (180g)', milk, 'stage-1');
      _type(c, 'Sữa tươi TH');

      expect(
        c.entries,
        isEmpty,
        reason: 'a half-deleted label must not still log the product',
      );
    });

    // Same hazard with prose in front of the pick, and there the separator
    // space made it worse: the newcomer started one PAST the cut, so the
    // ordered walk claimed nothing at the label's old offset, dropped the
    // relog reference, and left `/Ph Sữa TH (180g) ở bò` in the sentence.
    test('… and keeps both when the label does not start the sentence', () {
      _type(c, 'cafe /pho');
      _pick(c, _dish('Phở bò'), 'stage-1');
      c.value = c.value.copyWith(
        selection: const TextSelection.collapsed(offset: 7),
      );

      expect(c.insertPick('Sữa TH (180g)', milk, 'stage-2'), isTrue);

      expect(c.text, 'cafe /Phở bò Sữa TH (180g) ');
      expect(c.entries.map((e) => e.label), ['/Phở bò', 'Sữa TH (180g)']);
    });

    // The boundary the "caret inside a label" rule must NOT swallow: a caret
    // resting exactly ON a pick's first character is in front of it, not in it.
    // Treating it as inside jumped the newcomer to the far side of the pick,
    // dropping it where the user was not looking.
    test('a caret at a pick\'s first character splices BEFORE it', () {
      _type(c, '/pho');
      _pick(c, _dish('Phở bò'), 'stage-1');
      c.value = c.value.copyWith(
        selection: const TextSelection.collapsed(offset: 0),
      );

      expect(c.insertPick('Sữa TH (180g)', milk, 'stage-2'), isTrue);

      expect(c.text, 'Sữa TH (180g) /Phở bò ');
      expect(c.entries.map((e) => e.label), ['Sữa TH (180g)', '/Phở bò']);
    });

    test('replaces a selection RANGE, as typing a character would', () {
      _type(c, '2 shot cafe + sua');
      c.value = c.value.copyWith(
        selection: const TextSelection(baseOffset: 14, extentOffset: 17),
      );

      expect(c.insertPick('Sữa TH (180g)', milk, 'stage-1'), isTrue);

      expect(c.text, '2 shot cafe + Sữa TH (180g) ');
      expect(c.entries.single.ref, milk);
    });

    test('gets no leading space when it starts a fresh line', () {
      _type(c, 'cafe\n');

      expect(c.insertPick('Sữa TH (180g)', milk, 'stage-1'), isTrue);

      expect(c.text, 'cafe\nSữa TH (180g) ');
      expect(c.entries.single.ref, milk);
    });

    // The exact-offset preference above only held while the offset was
    // BYTE-EXACT. One character typed anywhere before the pick and it fell back
    // to `indexOf` from the start of the string, rebinding to the prose copy:
    // `stripMentions` then cut the words the user typed and left the pick's own
    // label standing, so the product went out TWICE — once as prose for the AI
    // to estimate, once by reference.
    test('… and stays bound when a character is typed in front of it', () {
      _type(c, 'Sữa TH (180g) roi ');
      c.insertPick('Sữa TH (180g)', milk, 'stage-1');

      _type(c, 'x${c.text}');

      expect(
        c.mentions.single.start,
        19,
        reason: 'the pick moved one right; it did not jump to the prose copy',
      );
      expect(
        c.freeText,
        contains('Sữa TH (180g) roi'),
        reason: 'the words the user typed are theirs and must survive',
      );
    });

    test('stands beside a relog pick in one sentence', () {
      _type(c, '/');
      _pick(c, _dish('Phở bò'), 'stage-1');
      c.insertPick('Sữa tươi TH (180g)', milk, 'stage-2');

      expect(c.entries.map((e) => e.ref), [
        const RelogDishRef(sourceMealId: 'meal-1', mealItemOrder: 0),
        milk,
      ], reason: 'staged order is composer order, which the submit sends');
    });
  });

  group('picking', () {
    test('keeps the text the user typed around the token', () {
      _type(c, 'sáng /pho rồi');
      // Caret sits after "/pho", not at the end.
      c.selection = const TextSelection.collapsed(offset: 9);
      final token = c.activeToken!;
      c.addMention(_dish('Phở bò'), token, 'a');

      expect(c.text, 'sáng /Phở bò rồi');
    });

    test('the caret lands after the inserted label, ready to keep typing', () {
      _type(c, '/pho');
      _pick(c, _dish('Phở bò'), 'a');
      expect(c.selection.baseOffset, '/Phở bò '.length);
    });

    test('duplicate picks of the same dish stay distinct', () {
      _type(c, '/ca');
      _pick(c, _dish('Cà phê'), 'a');
      _type(c, '${c.text}/ca');
      _pick(c, _dish('Cà phê'), 'b');

      expect(c.entries.length, 2);
      expect(c.entries.map((e) => e.stageId), ['a', 'b']);

      // Deleting ONE copy's text drops exactly one reference: two coffees is a
      // real meal, so the second must survive its twin being removed.
      _type(c, '/Cà phê ');
      expect(c.entries.length, 1);
    });

    test('a pick made BEFORE an existing one keeps both references', () {
      _type(c, '/pho');
      _pick(c, _dish('Phở bò'), 'a');

      // Back to the very start of the line and pick again — the composer is
      // ordinary text, so this is just as reachable as appending.
      final next = '/ca ${c.text}';
      c.value = TextEditingValue(
        text: next,
        selection: const TextSelection.collapsed(offset: 3),
      );
      c.syncMentions();
      c.addMention(_dish('Cà phê', order: 1), c.activeToken!, 'b');

      expect(c.entries.map((e) => e.stageId), [
        'b',
        'a',
      ], reason: 'the earlier pick must survive AND read in composer order');
      expect(
        c.freeText,
        isEmpty,
        reason: 'a dropped pick leaks its /label to the AI as prose',
      );
    });
  });

  group('the token behind a committed pick', () {
    test('a committed label does not read as an open token', () {
      _type(c, '/pho');
      _pick(c, _dish('Phở bò'), 'a');

      // The caret sits after `/Phở bò `. `parseSlashToken` claims the last `/`
      // left of it — which is the PICK'S OWN slash, since a pick keeps the
      // slash it was summoned with. Without a guard the picker re-opens on the
      // dish just chosen.
      expect(c.activeToken, isNull);
    });

    test('a SECOND pick cannot eat the first one', () {
      _type(c, '/pho');
      _pick(c, _dish('Phở bò'), 'a');

      // What the composer would do if it acted on that phantom token: the
      // insertion spans the committed label, so the first mention's text is
      // overwritten and `reconcileMentions` drops its reference — a dish the
      // user picked silently stops being logged.
      expect(
        c.activeToken,
        isNull,
        reason: 'no token means the picker never offers the second pick',
      );
      expect(c.entries.single.stageId, 'a');
    });
  });

  group('editing', () {
    test('drops a mention whose label the user broke', () {
      _type(c, '/pho');
      _pick(c, _dish('Phở bò'), 'a');
      _type(c, '/Phở gà ');

      expect(
        c.entries,
        isEmpty,
        reason: 'a half-deleted name must not still log a dish',
      );
    });

    test('survives text inserted before it', () {
      _type(c, '/pho');
      _pick(c, _dish('Phở bò'), 'a');
      _type(c, 'sáng nay /Phở bò ');

      expect(c.entries.single.label, '/Phở bò');
      expect(c.mentions.single.start, 9);
    });

    test('freeText is empty for a pure relog', () {
      _type(c, '/pho');
      _pick(c, _dish('Phở bò'), 'a');
      expect(c.freeText, isEmpty);
    });
  });

  group('consume, clear and snapshot', () {
    test('consumeMentions strips the picks but keeps free text', () {
      _type(c, '/pho');
      _pick(c, _dish('Phở bò'), 'a');
      _type(c, '${c.text}và trứng');

      c.consumeMentions({'a'});
      expect(c.text, 'và trứng');
      expect(c.entries, isEmpty);
    });

    test('consumes ONLY what was submitted, not what arrived after', () {
      // The field stays editable while a stage request is in flight. A pick
      // made after the POST went out was never sent, so clearing it would drop
      // a reference the server has never heard of — unrecoverable.
      _type(c, '/pho');
      _pick(c, _dish('Phở bò'), 'submitted');
      _type(c, '${c.text}/ca');
      _pick(c, _dish('Cà phê', order: 1), 'arrived-later');

      c.consumeMentions({'submitted'});

      expect(c.entries.map((e) => e.stageId), ['arrived-later']);
      expect(c.text.contains('Cà phê'), isTrue);
      expect(c.text.contains('Phở bò'), isFalse);
    });

    test('restore re-locates rather than trusting the snapshot offsets', () {
      _type(c, '/pho');
      _pick(c, _dish('Phở bò'), 'a');
      final snap = c.snapshot();
      c.clear();

      // A snapshot whose label is no longer present must not resurrect a
      // reference pointing at text that isn't there.
      c.restore(MentionSnapshot(text: 'chỉ là chữ', mentions: snap.mentions));
      expect(c.entries, isEmpty);
    });
  });

  group('tinting', () {
    testWidgets(
      'paints mention runs in the mention colour, prose in the base',
      (tester) async {
        _type(c, '/pho');
        _pick(c, _dish('Phở bò'), 'a');
        _type(c, '${c.text}và trứng');

        late TextSpan span;
        await tester.pumpWidget(
          Builder(
            builder: (context) {
              span = c.buildTextSpan(
                context: context,
                style: TextStyle(color: KalloColors.text),
                withComposing: false,
              );
              return const SizedBox();
            },
          ),
        );

        final children = span.children!.cast<TextSpan>();
        expect(
          children.map((s) => s.text).join(),
          c.text,
          reason: 'the painted spans must reproduce the value exactly',
        );

        // Blue ink and NOTHING else — no band, no fill. The slash is inside the
        // tinted run, so the whole token reads as one reference.
        final tinted = children.where(
          (s) => s.style?.color == KalloColors.mention,
        );
        expect(tinted.map((s) => s.text), ['/Phở bò']);
        for (final segment in tinted) {
          expect(
            segment.style?.backgroundColor,
            isNull,
            reason: 'a pick is tinted text, not a chip',
          );
        }

        // Everything around it keeps the field's ordinary ink.
        final plain = children.where((s) => s.text != '/Phở bò');
        expect(plain, isNotEmpty);
        for (final segment in plain) {
          expect(segment.style?.color, isNot(KalloColors.mention));
          expect(segment.style?.backgroundColor, isNull);
        }
      },
    );

    testWidgets('leaves plain prose to the default span', (tester) async {
      _type(c, 'phở bò một tô');

      late TextSpan span;
      await tester.pumpWidget(
        Builder(
          builder: (context) {
            span = c.buildTextSpan(
              context: context,
              style: TextStyle(color: KalloColors.text),
              withComposing: false,
            );
            return const SizedBox();
          },
        ),
      );
      expect(span.toPlainText(), 'phở bò một tô');
    });
  });
}
