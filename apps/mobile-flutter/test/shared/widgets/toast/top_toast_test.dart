import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:kallo_mobile/shared/widgets/toast/top_toast.dart';
import 'package:kallo_mobile/shared/widgets/toast/top_toast_pill.dart';
import 'package:kallo_mobile/theme/kallo_colors.dart';

/// The toast is inserted into the ROOT overlay, above every Material in the
/// app. Text with no Material ancestor inherits Flutter's fallback style, which
/// carries a yellow double underline; `dashBody` merges onto it and overrides
/// colour/size/family but not `decoration`, so the underline used to survive
/// and paint yellow under the message.
TextStyle _resolvedStyle(WidgetTester tester, String text) {
  final richText = tester.widget<RichText>(
    find.descendant(of: find.text(text), matching: find.byType(RichText)),
  );
  return (richText.text as TextSpan).style!;
}

Widget _host(void Function(BuildContext) show) => MaterialApp(
  home: Scaffold(
    body: Builder(
      builder:
          (context) => TextButton(
            onPressed: () => show(context),
            child: const Text('go'),
          ),
    ),
  ),
);

void main() {
  for (final width in [466.0, 951.0]) {
    testWidgets('toast centres outside side column at $width', (tester) async {
      tester.view.devicePixelRatio = 1;
      tester.view.physicalSize = Size(width, 669);
      tester.view.viewPadding = const FakeViewPadding(right: 84, bottom: 34);
      tester.view.padding = const FakeViewPadding(right: 84, bottom: 34);
      addTearDown(tester.view.reset);
      await tester.pumpWidget(_host((c) => showTopToast(c, 'Saved')));
      await tester.tap(find.text('go'));
      await tester.pumpAndSettle();
      final rect = tester.getRect(find.byType(TopToastPill));
      expect(rect.center.dx, width >= 840 ? 681.25 : (width - 84) / 2);
      expect(rect.right, lessThanOrEqualTo(width - 84));
      await tester.pumpAndSettle(const Duration(seconds: 3));
    });
  }
  testWidgets('message carries no inherited text decoration', (tester) async {
    await tester.pumpWidget(_host((c) => showTopToast(c, 'Saved')));
    await tester.tap(find.text('go'));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 300));

    final style = _resolvedStyle(tester, 'Saved');
    expect(style.decoration ?? TextDecoration.none, TextDecoration.none);
    // decorationColor is inherited from the theme and is inert while there is
    // no decoration; what must never come back is the fallback's yellow.
    expect(style.decorationColor, isNot(const Color(0xFFFFFF00)));

    await tester.pumpAndSettle(const Duration(seconds: 3));
  });

  testWidgets('action label carries no inherited text decoration', (
    tester,
  ) async {
    await tester.pumpWidget(
      _host((c) => showTopToast(c, 'Removed', actionLabel: 'Undo')),
    );
    await tester.tap(find.text('go'));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 300));

    final style = _resolvedStyle(tester, 'Undo');
    expect(style.decoration ?? TextDecoration.none, TextDecoration.none);
    // decorationColor is inherited from the theme and is inert while there is
    // no decoration; what must never come back is the fallback's yellow.
    expect(style.decorationColor, isNot(const Color(0xFFFFFF00)));

    await tester.pumpAndSettle(const Duration(seconds: 3));
  });

  testWidgets('the first tap on a fading Undo still cancels the removal', (
    tester,
  ) async {
    var taps = 0;
    var committed = false;
    await tester.pumpWidget(
      _host((c) async {
        await showTopToast(
          c,
          'Meal removed',
          duration: const Duration(seconds: 5),
          actionLabel: 'Undo',
          onAction: () => taps++,
        );
        committed = taps == 0;
      }),
    );
    await tester.tap(find.text('go'));
    await tester.pump();
    await tester.pump(const Duration(seconds: 1));
    await tester.pump(const Duration(seconds: 4));
    await tester.pump(const Duration(milliseconds: 50));
    await tester.tap(find.text('Undo'));
    await tester.tap(find.text('Undo'));
    await tester.pumpAndSettle();
    expect(find.text('Undo'), findsNothing);
    expect(taps, 1);
    expect(committed, isFalse);
  });

  testWidgets('retry can only run once while its toast is leaving', (
    tester,
  ) async {
    var sends = 0;
    await tester.pumpWidget(
      _host(
        (c) => showTopToast(
          c,
          'Couldn’t share',
          actionLabel: 'Retry',
          onAction: () => sends++,
        ),
      ),
    );
    await tester.tap(find.text('go'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Retry'));
    await tester.pump(const Duration(milliseconds: 40));
    await tester.tap(find.text('Retry'));
    await tester.pumpAndSettle();
    expect(sends, 1);
    expect(find.text('Retry'), findsNothing);
  });

  testWidgets('an action toast leaves on an upward flick', (tester) async {
    await tester.pumpWidget(
      _host(
        (c) => showTopToast(
          c,
          'Deleted',
          actionLabel: 'Undo',
          onAction: () {},
          // Long, so anything that dismisses inside the test is the GESTURE
          // and not the countdown quietly expiring.
          duration: const Duration(seconds: 30),
        ),
      ),
    );
    await tester.tap(find.text('go'));
    await tester.pumpAndSettle();
    expect(find.text('Deleted'), findsOneWidget);

    await tester.fling(find.text('Deleted'), const Offset(0, -60), 900);
    await tester.pumpAndSettle();

    expect(find.text('Deleted'), findsNothing);
  });

  testWidgets('a downward drag does NOT dismiss it', (tester) async {
    // Downward is far more likely to be a page scroll that started slightly
    // too high than an intent to dismiss, so only the upward flick counts.
    await tester.pumpWidget(
      _host(
        (c) => showTopToast(
          c,
          'Deleted',
          actionLabel: 'Undo',
          onAction: () {},
          duration: const Duration(seconds: 30),
        ),
      ),
    );
    await tester.tap(find.text('go'));
    await tester.pumpAndSettle();

    await tester.fling(find.text('Deleted'), const Offset(0, 60), 900);
    await tester.pumpAndSettle();

    expect(find.text('Deleted'), findsOneWidget);
    await tester.pumpAndSettle(const Duration(seconds: 31));
  });

  testWidgets('a finger on an action toast pauses its countdown', (
    tester,
  ) async {
    await tester.pumpWidget(
      _host(
        (c) => showTopToast(
          c,
          'Deleted',
          actionLabel: 'Undo',
          onAction: () {},
          duration: const Duration(seconds: 2),
        ),
      ),
    );
    await tester.tap(find.text('go'));
    // NOT pumpAndSettle: the TextButton's own splash keeps frames scheduled
    // long enough to run the dwell out before the hold starts. Pump just past
    // the 260ms entrance instead.
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 300));

    // Hold well past the 2s dwell without lifting.
    final gesture = await tester.startGesture(
      tester.getCenter(find.text('Deleted')),
    );
    await tester.pump(const Duration(seconds: 3));
    expect(
      find.text('Deleted'),
      findsOneWidget,
      reason: 'the countdown must not expire under a finger',
    );

    // Lifting restarts it, so it still leaves on its own afterwards.
    await gesture.up();
    await tester.pumpAndSettle(const Duration(seconds: 2));
    expect(find.text('Deleted'), findsNothing);
  });

  testWidgets('a CANCELLED pointer still lets the toast leave', (tester) async {
    // The regression this file exists for. A cancelled pointer delivers no
    // PointerUpEvent, so routing only `up` left the dwell timer cancelled
    // forever: the toast pinned to the top of the screen and the future it
    // completes never resolved — and `meal_actions.dart` awaits that future
    // before deleting a meal on the server.
    await tester.pumpWidget(
      _host(
        (c) => showTopToast(
          c,
          'Deleted',
          actionLabel: 'Undo',
          onAction: () {},
          duration: const Duration(milliseconds: 800),
        ),
      ),
    );
    await tester.tap(find.text('go'));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 300));

    final gesture = await tester.startGesture(
      tester.getCenter(find.text('Deleted')),
    );
    await tester.pump(const Duration(milliseconds: 200));
    await gesture.cancel();

    await tester.pump(const Duration(seconds: 2));
    await tester.pumpAndSettle();
    expect(
      find.text('Deleted'),
      findsNothing,
      reason: 'a cancelled pointer must not strand the dwell timer',
    );
  });

  testWidgets('a gentle upward drag is below the flick threshold', (
    tester,
  ) async {
    // Pins the 320 px/s constant. Without this, changing the test to `< 0`
    // would delete the threshold entirely and every other test still passes.
    await tester.pumpWidget(
      _host(
        (c) => showTopToast(
          c,
          'Deleted',
          actionLabel: 'Undo',
          onAction: () {},
          duration: const Duration(seconds: 30),
        ),
      ),
    );
    await tester.tap(find.text('go'));
    await tester.pumpAndSettle();

    await tester.fling(find.text('Deleted'), const Offset(0, -30), 120);
    await tester.pumpAndSettle();

    expect(
      find.text('Deleted'),
      findsOneWidget,
      reason: '120 px/s is well under the 320 px/s flick threshold',
    );

    await tester.pump(const Duration(seconds: 31));
    await tester.pumpAndSettle();
  });

  testWidgets('a passive toast stays untouchable', (tester) async {
    // The IgnorePointer contract: a toast over a button must never eat the
    // press meant for it. This is why swipe-to-dismiss and hold-to-pause are
    // fitted to the ACTION variant only.
    var taps = 0;
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          // SizedBox.expand, and every child positioned: a bare Stack sizes to
          // its largest NON-positioned child, and StackFit.expand instead makes
          // the button fill and swallow everything. Both were wrong before this
          // shape, and both failed in a way that looked like a product bug.
          body: SizedBox.expand(
            child: Stack(
              children: [
                Positioned.fill(
                  child: GestureDetector(
                    onTap: () => taps++,
                    behavior: HitTestBehavior.opaque,
                  ),
                ),
                Positioned(
                  bottom: 24,
                  left: 24,
                  child: Builder(
                    builder:
                        (context) => TextButton(
                          onPressed: () => showTopToast(context, 'Saved'),
                          child: const Text('go'),
                        ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
    await tester.tap(find.text('go'));
    await tester.pumpAndSettle();
    expect(find.text('Saved'), findsOneWidget);

    await tester.tapAt(tester.getCenter(find.text('Saved')));
    await tester.pump();
    expect(taps, 1, reason: 'the tap must pass through the passive toast');

    await tester.pumpAndSettle(const Duration(seconds: 3));
  });

  testWidgets('an error toast paints its message in the danger red', (
    tester,
  ) async {
    await tester.pumpWidget(
      _host(
        (c) => showTopToast(c, 'Not saved', variant: TopToastVariant.error),
      ),
    );
    await tester.tap(find.text('go'));
    await tester.pumpAndSettle();

    expect(_resolvedStyle(tester, 'Not saved').color, KalloColors.danger);
    final icon = tester.widget<Icon>(
      find.descendant(
        of: find.byType(TopToastPill),
        matching: find.byType(Icon),
      ),
    );
    expect(icon.color, KalloColors.danger);

    await tester.pumpAndSettle(const Duration(seconds: 3));
  });

  testWidgets('the same passive toast never stacks while one is showing', (
    tester,
  ) async {
    await tester.pumpWidget(
      _host(
        (c) => showTopToast(c, 'Not saved', variant: TopToastVariant.error),
      ),
    );
    await tester.tap(find.text('go'));
    await tester.pump(const Duration(milliseconds: 100));
    await tester.tap(find.text('go'));
    await tester.pumpAndSettle();

    expect(find.byType(TopToastPill), findsOneWidget);

    await tester.pumpAndSettle(const Duration(seconds: 3));
    expect(find.byType(TopToastPill), findsNothing);

    await tester.tap(find.text('go'));
    await tester.pumpAndSettle();
    expect(find.byType(TopToastPill), findsOneWidget);
    await tester.pumpAndSettle(const Duration(seconds: 3));
  });

  group('an error while Undo is up', () {
    Widget host({VoidCallback? onUndo, VoidCallback? onGone}) => MaterialApp(
      home: Scaffold(
        body: Align(
          alignment: Alignment.bottomCenter,
          child: Builder(
            builder:
                (context) => Row(
                  children: [
                    TextButton(
                      onPressed:
                          () => showTopToast(
                            context,
                            'Removed',
                            actionLabel: 'Undo',
                            onAction: onUndo ?? () {},
                            duration: const Duration(seconds: 5),
                          ).then((_) => onGone?.call()),
                      child: const Text('remove'),
                    ),
                    TextButton(
                      onPressed:
                          () => showTopToast(
                            context,
                            'Not loaded',
                            variant: TopToastVariant.error,
                          ),
                      child: const Text('fail'),
                    ),
                  ],
                ),
          ),
        ),
      ),
    );
    Rect pill(WidgetTester tester, String text) => tester.getRect(
      find.ancestor(of: find.text(text), matching: find.byType(TopToastPill)),
    );
    Future<void> enter(WidgetTester tester) async {
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 300));
    }

    testWidgets('the error sits under the pill and Undo still works', (
      tester,
    ) async {
      var undone = 0;
      await tester.pumpWidget(host(onUndo: () => undone++));
      await tester.tap(find.text('remove'));
      await enter(tester);
      await tester.tap(find.text('fail'));
      await enter(tester);

      expect(
        pill(tester, 'Not loaded').top,
        greaterThanOrEqualTo(pill(tester, 'Removed').bottom),
      );
      await tester.pump(const Duration(seconds: 4));
      await tester.tap(find.text('Undo'));
      expect(undone, 1);
      await tester.pumpAndSettle(const Duration(seconds: 3));
    });

    testWidgets('an error already showing moves down for a new Undo', (
      tester,
    ) async {
      await tester.pumpWidget(host());
      await tester.tap(find.text('fail'));
      await enter(tester);
      final alone = pill(tester, 'Not loaded').top;
      await tester.tap(find.text('remove'));
      await enter(tester);
      await tester.pump(const Duration(milliseconds: 300));

      expect(pill(tester, 'Removed').top, alone);
      expect(
        pill(tester, 'Not loaded').top,
        greaterThanOrEqualTo(pill(tester, 'Removed').bottom),
      );
      await tester.pumpAndSettle(const Duration(seconds: 6));
    });

    testWidgets('it neither holds the pill longer nor keeps its place', (
      tester,
    ) async {
      var gone = 0;
      await tester.pumpWidget(host(onGone: () => gone++));
      await tester.tap(find.text('remove'));
      await enter(tester);
      await tester.tap(find.text('fail'));
      await enter(tester);
      await tester.pump(const Duration(seconds: 5));
      await tester.pumpAndSettle();
      expect(gone, 1);

      await tester.tap(find.text('fail'));
      await enter(tester);
      expect(pill(tester, 'Not loaded').top, lessThan(40));
      await tester.pumpAndSettle(const Duration(seconds: 3));
    });
  });

  testWidgets('two live Undos each keep their own place, target and window', (
    tester,
  ) async {
    tester.view.devicePixelRatio = 1;
    tester.view.physicalSize = const Size(320, 568);
    addTearDown(tester.view.reset);
    const wrapping = 'Removed a bowl of rice with grilled pork and egg';
    final undone = <String>[];
    final gone = <String>[];
    var pageTaps = 0;
    late BuildContext page;
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: GestureDetector(
            behavior: HitTestBehavior.opaque,
            onTap: () => pageTaps++,
            child: Builder(
              builder: (context) {
                page = context;
                return const SizedBox.expand();
              },
            ),
          ),
        ),
      ),
    );
    Future<void> settle() async {
      for (var i = 0; i < 14; i++) {
        await tester.pump(const Duration(milliseconds: 50));
      }
    }

    Future<void> act(String message) {
      showTopToast(
        page,
        message,
        actionLabel: 'Undo',
        onAction: () => undone.add(message),
        duration: const Duration(seconds: 5),
      ).then((_) => gone.add(message));
      return settle();
    }

    Finder inPill(String message, Type type) => find.descendant(
      of: find.widgetWithText(TopToastPill, message),
      matching: find.byType(type),
    );
    Rect pill(String message) =>
        tester.getRect(inPill(message, DecoratedBox).first);
    Finder undo(String message) => find.descendant(
      of: find.widgetWithText(TopToastPill, message),
      matching: find.text('Undo'),
    );

    await act(wrapping);
    final first = pill(wrapping);
    await act('Shared');
    showTopToast(page, 'Not loaded', variant: TopToastVariant.error);
    await settle();

    expect(pill(wrapping), first);
    expect(first.height, greaterThan(pill('Shared').height));
    expect(pill('Shared').top, greaterThan(first.bottom));
    expect(pill('Not loaded').top, greaterThan(pill('Shared').bottom));

    await tester.tapAt(Offset(160, (first.bottom + pill('Shared').top) / 2));
    await tester.tap(inPill('Not loaded', Text), warnIfMissed: false);
    expect(pageTaps, 2);

    await tester.tap(undo(wrapping));
    await settle();
    expect(undone, [wrapping]);
    expect(gone, [wrapping]);
    expect(pill('Shared').top, first.top);
    expect(pill('Not loaded').top, greaterThan(pill('Shared').bottom));

    await act('Cleared');
    expect(pill('Shared').top, first.top);
    expect(pill('Cleared').top, greaterThan(pill('Shared').bottom));

    await tester.pump(const Duration(seconds: 2));
    expect(gone, [wrapping]);
    await tester.pump(const Duration(milliseconds: 400));
    await settle();
    expect(gone, [wrapping, 'Shared']);
    expect(pill('Cleared').top, first.top);
    await tester.tap(undo('Cleared'));
    await settle();
    expect(undone, [wrapping, 'Cleared']);
    expect(gone, [wrapping, 'Shared', 'Cleared']);
    expect(find.byType(TopToastPill), findsNothing);
  });

  testWidgets('each action toast still gets its own pill', (tester) async {
    await tester.pumpWidget(
      _host(
        (c) => showTopToast(c, 'Deleted', actionLabel: 'Undo', onAction: () {}),
      ),
    );
    await tester.tap(find.text('go'));
    await tester.pump(const Duration(milliseconds: 100));
    await tester.tap(find.text('go'), warnIfMissed: false);
    await tester.pump(const Duration(milliseconds: 300));

    expect(find.byType(TopToastPill), findsNWidgets(2));

    await tester.pumpAndSettle(const Duration(seconds: 3));
  });
}
