import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/shared/widgets/mascot/bubble_line.dart';

const _style = TextStyle(fontSize: 10, height: 1);
const _text = 'aaaaa bbbbbbbbbb';
const _caret = ValueKey('caret');

Widget _line(int revealed) => Directionality(
  textDirection: TextDirection.ltr,
  child: Align(
    alignment: Alignment.topLeft,
    child: ConstrainedBox(
      constraints: const BoxConstraints(maxWidth: 120),
      child: BubbleLine(
        text: _text,
        revealed: revealed,
        style: _style,
        caret: const SizedBox(key: _caret, width: 2, height: 10),
      ),
    ),
  ),
);

void main() {
  // The first line is shorter than the second, so the start of the second
  // line's word would fit beside it. The caret must not let it break there:
  // the word would jump up for a few frames and down again.
  testWidgets('the caret never splits a word across lines', (tester) async {
    for (var revealed = 0; revealed <= _text.length; revealed++) {
      await tester.pumpWidget(_line(revealed));
      final typed = tester.renderObject<RenderParagraph>(
        find.byType(RichText).at(1),
      );
      final plain = typed.text.toPlainText();
      final firstB = plain.indexOf('b');
      final box = typed.getBoxesForSelection(
        TextSelection(baseOffset: firstB, extentOffset: firstB + 1),
      );
      expect(box.single.top, 10, reason: 'revealed $revealed of "$plain"');
      expect(typed.size.height, 20, reason: 'revealed $revealed');
    }
  });

  testWidgets('the caret stands where the typed prefix ends', (tester) async {
    // Three letters into the first line, then three into the second.
    for (final (revealed, at) in const [
      (3, Offset(30, 0)),
      (9, Offset(30, 10)),
    ]) {
      await tester.pumpWidget(_line(revealed));
      expect(tester.getTopLeft(find.byKey(_caret)), at);
    }
  });

  // With the system's Bold Text on, a Text paints bold. The line that is
  // painted, its untyped rest and the copy that sizes the bubble all have to
  // be bold together, or the caret is measured in one weight and drawn
  // beside another.
  testWidgets('the whole line takes the Bold Text setting', (tester) async {
    await tester.pumpWidget(
      MediaQuery(data: const MediaQueryData(boldText: true), child: _line(7)),
    );
    final texts = tester.widgetList<RichText>(find.byType(RichText)).toList();
    expect(texts, hasLength(2));
    for (final text in texts) {
      expect(text.text.style?.fontWeight, FontWeight.bold);
    }
    // Neither the typed prefix nor the untyped rest sets a weight of its own.
    for (final span in (texts.last.text as TextSpan).children!) {
      expect(span.style?.fontWeight, isNull);
    }
    expect(tester.getTopLeft(find.byKey(_caret)), const Offset(10, 10));
  });
}
