import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/shell/window/column_slack.dart';

class _Counter extends StatefulWidget {
  const _Counter();

  @override
  State<_Counter> createState() => _CounterState();
}

class _CounterState extends State<_Counter> {
  @override
  Widget build(BuildContext context) => const SizedBox.shrink();
}

Widget _app(EdgeInsets insets) => MediaQuery(
  data: MediaQueryData(
    size: const Size(669, 951),
    padding: insets,
    viewPadding: insets,
  ),
  child: const ColumnSlack(child: _Counter()),
);

void main() {
  testWidgets('hands back 8pt of the column, on its side only', (tester) async {
    for (final (insets, seen) in [
      (
        const EdgeInsets.only(right: 84, bottom: 34),
        const EdgeInsets.only(right: 76, bottom: 34),
      ),
      (
        const EdgeInsets.only(left: 84, bottom: 34),
        const EdgeInsets.only(left: 76, bottom: 34),
      ),
      // A classic phone on its side: equal insets, no column.
      (
        const EdgeInsets.fromLTRB(62, 0, 62, 21),
        const EdgeInsets.fromLTRB(62, 0, 62, 21),
      ),
    ]) {
      await tester.pumpWidget(_app(insets));
      final context = tester.element(find.byType(_Counter));
      expect(MediaQuery.paddingOf(context), seen);
      expect(MediaQuery.viewPaddingOf(context), seen);
    }
  });
}
