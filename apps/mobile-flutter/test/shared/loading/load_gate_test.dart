import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/shared/widgets/feedback/loading/load_gate.dart';
import 'package:kallo_mobile/shared/widgets/feedback/loading/load_swap.dart';
import 'package:kallo_mobile/shared/widgets/feedback/skeleton.dart';

const _marks = SkeletonPulse(child: SkeletonBar(width: 40, height: 10));

Widget _swap(String? loaded, {bool overdue = false}) => MaterialApp(
  home: LoadSwap(
    overdue: overdue,
    placeholder: _marks,
    child: loaded == null ? null : Text(loaded),
  ),
);

Widget _held(String? loaded) => MaterialApp(
  home: LoadGate<String>(
    value: loaded,
    holds: true,
    builder:
        (context, shown, {required held}) =>
            shown == null ? _marks : Text(held ? '$shown (held)' : shown),
  ),
);

Widget _nested(String? loaded) => MaterialApp(
  home: LoadSwap(
    holds: true,
    placeholder: const LoadSwap(placeholder: _marks, child: null),
    child: loaded == null ? null : Text(loaded),
  ),
);

double _markOpacity(WidgetTester tester) {
  final fade = find.descendant(
    of: find.byType(SkeletonPulse),
    matching: find.byType(AnimatedOpacity),
  );
  if (fade.evaluate().isEmpty) return 0;
  return tester.widget<AnimatedOpacity>(fade).opacity;
}

void main() {
  const ms = Duration(milliseconds: 1);

  testWidgets('a quick load never shows a mark', (tester) async {
    await tester.pumpWidget(_swap(null));
    await tester.pump(ms * 390);
    expect(_markOpacity(tester), 0);

    await tester.pumpWidget(_swap('day'));
    expect(find.text('day'), findsOneWidget);
    expect(find.byType(SkeletonPulse), findsNothing);
    await tester.pump(ms * 1000);
    expect(find.byType(SkeletonPulse), findsNothing);
  });

  testWidgets('a slow load shows its marks for at least 0.4 s', (tester) async {
    await tester.pumpWidget(_swap(null));
    await tester.pump(ms * 400);
    expect(_markOpacity(tester), 1);

    await tester.pump(ms * 50);
    await tester.pumpWidget(_swap('day'));
    expect(find.text('day'), findsNothing);
    await tester.pump(ms * 340);
    expect(find.text('day'), findsNothing);

    await tester.pump(ms * 20);
    expect(find.text('day'), findsOneWidget);
    expect(find.byType(SkeletonPulse), findsOneWidget, reason: 'fading out');
    await tester.pump(ms * 220);
    await tester.pump();
    expect(find.byType(SkeletonPulse), findsNothing);
  });

  testWidgets('what was on screen stays for the first 0.4 s', (tester) async {
    await tester.pumpWidget(_held('Monday'));
    await tester.pumpWidget(_held(null));
    await tester.pump(ms * 390);
    expect(find.text('Monday (held)'), findsOneWidget);

    await tester.pump(ms * 20);
    expect(find.text('Monday (held)'), findsNothing);
    expect(_markOpacity(tester), 1);

    await tester.pump(ms * 500);
    await tester.pumpWidget(_held('Sunday'));
    expect(find.text('Sunday'), findsOneWidget);
  });

  testWidgets('a quick switch goes straight to the new content', (
    tester,
  ) async {
    await tester.pumpWidget(_held('Monday'));
    await tester.pumpWidget(_held(null));
    await tester.pump(ms * 150);
    await tester.pumpWidget(_held('Sunday'));
    expect(find.text('Sunday'), findsOneWidget);
    await tester.pump(ms * 1000);
    expect(find.text('Sunday'), findsOneWidget);
  });

  testWidgets('a load that has already waited shows its marks at once', (
    tester,
  ) async {
    await tester.pumpWidget(_swap(null, overdue: true));
    expect(_markOpacity(tester), 1);
  });

  testWidgets('a placeholder that follows another does not wait again', (
    tester,
  ) async {
    Widget page({required bool outer}) => MaterialApp(
      home: LoadSwap(
        placeholder: _marks,
        child: outer ? const LoadSwap(placeholder: _marks, child: null) : null,
      ),
    );
    await tester.pumpWidget(page(outer: false));
    await tester.pump(ms * 900);
    await tester.pumpWidget(page(outer: true));
    await tester.pump(ms * 250);
    await tester.pump();
    expect(_markOpacity(tester), 1);
  });

  testWidgets('a gate inside a placeholder shows its marks with it', (
    tester,
  ) async {
    await tester.pumpWidget(_nested('Monday'));
    await tester.pumpWidget(_nested(null));
    await tester.pump(ms * 400);
    expect(_markOpacity(tester), 1);
  });
}
