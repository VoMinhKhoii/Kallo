import 'package:flutter/cupertino.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/shared/widgets/dialog/kallo_confirm_actions.dart';

import '../../../app_fonts.dart';

Finder _pill(String label) => find.byWidgetPredicate(
  (widget) => widget is KalloAlertAction && widget.label == label,
);

Finder _spinnerIn(String label) => find.descendant(
  of: _pill(label),
  matching: find.byType(CupertinoActivityIndicator),
);

double _opacityOf(WidgetTester tester, String label) =>
    tester
        .widget<AnimatedOpacity>(
          find.descendant(
            of: _pill(label),
            matching: find.byType(AnimatedOpacity),
          ),
        )
        .opacity;

Future<void> _pump(
  WidgetTester tester, {
  required String confirm,
  required String cancel,
  required List<String> taps,
  KalloConfirmAnswer? saving,
}) => tester.pumpWidget(
  MaterialApp(
    home: Center(
      child: SizedBox(
        width: 250,
        child: KalloConfirmActions(
          confirmLabel: confirm,
          cancelLabel: cancel,
          destructive: false,
          saving: saving,
          onConfirm: () => taps.add(confirm),
          onCancel: () => taps.add(cancel),
        ),
      ),
    ),
  ),
);

void main() {
  setUpAll(loadAppFonts);

  const layouts = [
    ('side by side', 'Allow', 'Not now'),
    ('stacked', 'Enable auto-sharing', 'Keep meals private'),
  ];

  for (final (layout, confirm, cancel) in layouts) {
    for (final answer in KalloConfirmAnswer.values) {
      testWidgets('only the ${answer.name} pill spins, in place ($layout)', (
        tester,
      ) async {
        final semantics = tester.ensureSemantics();
        final taps = <String>[];
        final (pressed, other) =
            answer == KalloConfirmAnswer.confirm
                ? (confirm, cancel)
                : (cancel, confirm);

        await _pump(tester, confirm: confirm, cancel: cancel, taps: taps);
        expect(find.byType(CupertinoActivityIndicator), findsNothing);
        final resting = {
          for (final label in [confirm, cancel])
            label: tester.getRect(_pill(label)),
        };
        for (final label in [confirm, cancel]) {
          expect(
            tester.getSemantics(_pill(label)),
            isSemantics(
              label: label,
              isButton: true,
              isEnabled: true,
              hasTapAction: true,
            ),
          );
        }

        await _pump(
          tester,
          confirm: confirm,
          cancel: cancel,
          taps: taps,
          saving: answer,
        );
        await tester.pump(const Duration(milliseconds: 200));

        expect(_spinnerIn(pressed), findsOneWidget);
        expect(_spinnerIn(other), findsNothing);
        expect(_opacityOf(tester, pressed), 1);
        expect(_opacityOf(tester, other), lessThan(1));
        for (final label in [confirm, cancel]) {
          expect(tester.getRect(_pill(label)), resting[label]);
          expect(
            tester.getSemantics(_pill(label)),
            isSemantics(
              label: label,
              isButton: true,
              hasEnabledState: true,
              isEnabled: false,
              hasTapAction: false,
            ),
          );
          await tester.tap(_pill(label));
        }
        expect(taps, isEmpty);
        semantics.dispose();
      });
    }
  }
}
