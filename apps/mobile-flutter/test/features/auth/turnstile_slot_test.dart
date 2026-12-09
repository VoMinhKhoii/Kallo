import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/features/auth/widgets/turnstile_slot.dart';

void main() {
  Future<void> pump(WidgetTester tester, {required bool interactive}) async {
    await tester.pumpWidget(
      Center(
        child: TurnstileSlot(
          interactive: interactive,
          child: const SizedBox.expand(key: ValueKey('web')),
        ),
      ),
    );
    await tester.pumpAndSettle();
  }

  RenderOpacity opacity(WidgetTester tester) =>
      tester.renderObject<RenderOpacity>(find.byType(Opacity));

  testWidgets(
    'the unseen check is still painted: WebKit throttles a web view that is '
    'not, and Send code waits on it',
    (tester) async {
      await pump(tester, interactive: false);

      final render = opacity(tester);
      expect(render.paintsChild(render.child!), isTrue);
      expect(render.opacity, lessThan(0.02));
      expect(tester.getSize(find.byKey(const ValueKey('web'))).height, 1);
    },
  );

  testWidgets('opens to the checkbox when Cloudflare asks for a click', (
    tester,
  ) async {
    await pump(tester, interactive: true);

    expect(opacity(tester).opacity, 1);
    expect(
      tester.getSize(find.byKey(const ValueKey('web'))).height,
      TurnstileSlot.interactiveHeight,
    );
  });

  testWidgets('screen readers reach it only when it needs a tap', (
    tester,
  ) async {
    for (final interactive in [false, true]) {
      await tester.pumpWidget(
        MaterialApp(
          home: TurnstileSlot(
            interactive: interactive,
            child: const Text('check'),
          ),
        ),
      );
      await tester.pumpAndSettle();
      expect(
        find.bySemanticsLabel('check'),
        interactive ? findsOneWidget : findsNothing,
      );
    }
  });
}
