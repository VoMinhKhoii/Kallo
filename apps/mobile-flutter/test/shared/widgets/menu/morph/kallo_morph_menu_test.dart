import 'package:flutter/gestures.dart' show PointerDeviceKind, kSecondaryButton;
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:kallo_mobile/shared/widgets/menu/kallo_menu_card.dart';
import 'package:kallo_mobile/shared/widgets/menu/morph/kallo_morph_menu.dart';
import 'package:kallo_mobile/theme/calm_tokens.dart';
import 'package:kallo_mobile/theme/kallo_colors.dart';

import '../../../../l10n_test_loader.dart';

const _phone = Size(400, 800);

class _Log {
  final picked = <String>[];
  final openings = <bool>[];
  int pageTaps = 0;
}

Widget _host(_Log log, {bool reduceMotion = false, double textScale = 1}) =>
    MaterialApp(
      builder:
          (context, child) => MediaQuery(
            data: MediaQuery.of(context).copyWith(
              disableAnimations: reduceMotion,
              textScaler: TextScaler.linear(textScale),
            ),
            child: child!,
          ),
      home: const Text('home'),
      routes: {
        '/page':
            (_) => Material(
              child: Stack(
                children: [
                  Positioned.fill(
                    child: GestureDetector(
                      onTap: () => log.pageTaps++,
                      child: const ColoredBox(
                        color: Color(0xFFEEEEEE),
                        child: Text('page'),
                      ),
                    ),
                  ),
                  Positioned(
                    left: 12,
                    right: 12,
                    bottom: 40,
                    child: KalloMorphMenu(
                      label: 'Ways',
                      mouth: const Offset(26, 26),
                      onOpenChanged: log.openings.add,
                      root: KalloMorphMenuPage(
                        rows: [
                          for (final label in ['One', 'Two', 'Three'])
                            KalloMorphMenuRow(
                              label: label,
                              description: 'About $label',
                              checked: label == 'One',
                              onPick: () => log.picked.add(label),
                            ),
                          KalloMorphMenuRow(
                            label: 'More',
                            description: 'About More',
                            then: MorphMenuThen.next,
                            onPick: () {},
                          ),
                        ],
                      ),
                      nested: KalloMorphMenuPage(
                        title: 'Levels',
                        rows: [
                          KalloMorphMenuRow(
                            label: 'Low',
                            checked: false,
                            onPick: () => log.picked.add('Low'),
                          ),
                        ],
                      ),
                      builder:
                          (_, menu) => SizedBox(
                            height: 52,
                            child: Align(
                              alignment: Alignment.centerLeft,
                              child: Semantics(
                                key: menu.triggerKey,
                                button: true,
                                label: 'open',
                                child: GestureDetector(
                                  behavior: HitTestBehavior.opaque,
                                  onTap: menu.toggle,
                                  child: const SizedBox.square(dimension: 52),
                                ),
                              ),
                            ),
                          ),
                    ),
                  ),
                ],
              ),
            ),
      },
    );

final _surface = find.byType(KalloMenuSurface);

double _alpha(WidgetTester tester, String text) {
  var alpha = 1.0;
  for (final opacity in tester.widgetList<Opacity>(
    find.ancestor(of: find.text(text), matching: find.byType(Opacity)),
  )) {
    alpha *= opacity.opacity;
  }
  return alpha;
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpTranslations();

  Future<_Log> pump(
    WidgetTester tester, {
    bool reduceMotion = false,
    double textScale = 1,
    Size size = _phone,
  }) async {
    tester.view.physicalSize = size;
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    final log = _Log();
    await tester.pumpWidget(
      _host(log, reduceMotion: reduceMotion, textScale: textScale),
    );
    tester.state<NavigatorState>(find.byType(Navigator)).pushNamed('/page');
    await tester.pumpAndSettle();
    return log;
  }

  Future<void> toggle(WidgetTester tester) =>
      tester.tapAt(const Offset(38, 734));

  testWidgets('grows out of the button in one piece and never overshoots', (
    tester,
  ) async {
    final log = await pump(tester);
    await toggle(tester);
    await tester.pump();
    final widths = <double>[];
    for (var i = 0; i < 40; i++) {
      await tester.pump(const Duration(milliseconds: 16));
      final rect = tester.getRect(_surface);
      widths.add(rect.width);
      expect(rect.contains(const Offset(38, 734)), isTrue);
    }
    for (var i = 1; i < widths.length; i++) {
      expect(widths[i], greaterThanOrEqualTo(widths[i - 1] - 1e-6));
    }
    expect(widths.first, lessThan(widths.last * 0.35));
    expect(widths[11], greaterThan(widths.last * 0.85));
    expect(log.openings, [true]);

    final rect = tester.getRect(_surface);
    expect(rect.left, 8);
    expect(rect.bottom, 764);
  });

  testWidgets('tapping again mid-way turns back without a jump', (
    tester,
  ) async {
    final log = await pump(tester);
    await toggle(tester);
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 100));
    final before = tester.getRect(_surface).width;
    await tester.tapAt(const Offset(350, 200));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 16));
    expect(tester.getRect(_surface).width, closeTo(before, before * 0.25));
    await tester.pump(const Duration(milliseconds: 48));
    final closing = tester.getRect(_surface).width;
    await toggle(tester);
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 16));
    expect(tester.getRect(_surface).width, closeTo(closing, closing * 0.25));
    await tester.pumpAndSettle();
    expect(_alpha(tester, 'One'), 1);
    expect(log.openings, [true, false, true]);
    expect(log.pageTaps, 0);
  });

  testWidgets('a quick second tap on the button closes instead of picking', (
    tester,
  ) async {
    final log = await pump(tester);
    await toggle(tester);
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 120));
    await toggle(tester);
    await tester.pumpAndSettle();
    expect(log.picked, isEmpty);
    expect(log.openings, [true, false]);
    expect(_surface, findsNothing);
  });

  testWidgets('a double tap on More does not pick from the next page', (
    tester,
  ) async {
    final log = await pump(tester);
    await toggle(tester);
    await tester.pumpAndSettle();
    final more = tester.getCenter(find.text('More'));
    await tester.tapAt(more);
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 60));
    await tester.tapAt(more);
    await tester.pumpAndSettle();
    expect(log.picked, isEmpty);
    expect(find.text('Low').hitTestable(), findsOneWidget);
  });

  testWidgets('letting go while the menu still grows picks the row beneath', (
    tester,
  ) async {
    final log = await pump(tester);
    await toggle(tester);
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 160));
    final point = tester.getRect(find.text('About One')).bottomLeft;
    final finger = await tester.startGesture(point);
    await tester.pumpAndSettle();
    expect(point.dy, greaterThan(tester.getRect(find.text('Two')).top - 8));
    await finger.up();
    await tester.pumpAndSettle();
    expect(log.picked, ['Two']);
  });

  testWidgets('the highlight follows the finger and letting go picks', (
    tester,
  ) async {
    final log = await pump(tester);
    final ticks = <Object?>[];
    tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(
      SystemChannels.platform,
      (call) async {
        if (call.method == 'HapticFeedback.vibrate') ticks.add(call.arguments);
        return null;
      },
    );
    addTearDown(
      () => tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(
        SystemChannels.platform,
        null,
      ),
    );
    await toggle(tester);
    await tester.pumpAndSettle();
    final highlight = find.byWidgetPredicate(
      (w) =>
          w is DecoratedBox &&
          w.decoration is BoxDecoration &&
          (w.decoration as BoxDecoration).color == KalloColors.pressWash,
    );
    Rect glow() => tester.getRect(highlight.first);
    final menu = tester.getRect(_surface);

    final finger = await tester.startGesture(
      tester.getCenter(find.text('One')),
    );
    await tester.pump();
    final first = glow();
    expect(first.left, menu.left + 8);
    expect(first.right, menu.right - 8);
    expect(first.height, 64);

    await finger.moveTo(tester.getCenter(find.text('Three')));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 60));
    expect(glow().top, greaterThan(first.top));
    expect(glow().top, lessThan(first.top + 128));
    await tester.pumpAndSettle();
    expect(glow().top, closeTo(first.top + 128, 0.01));
    expect(log.picked, isEmpty);

    await finger.up();
    await tester.pumpAndSettle();
    expect(log.picked, ['Three']);
    expect(_surface, findsNothing);
    expect(ticks, hasLength(2));
  });

  testWidgets('sliding off the menu cancels and keeps it open', (tester) async {
    final log = await pump(tester);
    await toggle(tester);
    await tester.pumpAndSettle();
    final finger = await tester.startGesture(
      tester.getCenter(find.text('One')),
    );
    await finger.moveTo(const Offset(390, 100));
    await finger.up();
    await tester.pumpAndSettle();
    expect(log.picked, isEmpty);
    expect(log.pageTaps, 0);
    expect(_surface, findsOneWidget);
  });

  testWidgets('the two pages are never read over each other', (tester) async {
    await pump(tester);
    await toggle(tester);
    await tester.pumpAndSettle();
    final root = tester.getRect(_surface);
    Future<void> watch() async {
      for (var i = 0; i < 40; i++) {
        await tester.pump(const Duration(milliseconds: 10));
        final both = [_alpha(tester, 'One'), _alpha(tester, 'Low')]..sort();
        expect(both.first, 0);
        final now = tester.getRect(_surface);
        expect(now.bottom, root.bottom);
        expect(now.left, root.left);
      }
    }

    await tester.tap(find.text('More'));
    await watch();
    await tester.pumpAndSettle();
    expect(tester.getSize(_surface), const Size(268, 133));
    await tester.tap(find.text('Levels'));
    await watch();
    await tester.pumpAndSettle();
    expect(tester.getRect(_surface), root);
  });

  testWidgets('Back leaves the levels, then the menu, then the page', (
    tester,
  ) async {
    await pump(tester);
    await toggle(tester);
    await tester.pumpAndSettle();
    await tester.tap(find.text('More'));
    await tester.pumpAndSettle();

    await tester.binding.handlePopRoute();
    await tester.pumpAndSettle();
    expect(find.text('One').hitTestable(), findsOneWidget);

    await tester.binding.handlePopRoute();
    await tester.pumpAndSettle();
    expect(_surface, findsNothing);
    expect(find.text('page'), findsOneWidget);

    await tester.binding.handlePopRoute();
    await tester.pumpAndSettle();
    expect(find.text('page'), findsNothing);
  });

  testWidgets('Back lets go of a row the finger is still holding', (
    tester,
  ) async {
    final log = await pump(tester);
    await toggle(tester);
    await tester.pumpAndSettle();
    await tester.tap(find.text('More'));
    await tester.pumpAndSettle();
    final finger = await tester.startGesture(
      tester.getCenter(find.text('Low')),
    );
    await tester.binding.handlePopRoute();
    await tester.pumpAndSettle();
    await finger.up();
    await tester.pumpAndSettle();
    expect(log.picked, isEmpty);
    expect(find.text('One').hitTestable(), findsOneWidget);
  });

  testWidgets('a right click picks nothing', (tester) async {
    final log = await pump(tester);
    await toggle(tester);
    await tester.pumpAndSettle();
    await tester.tap(
      find.text('Two'),
      buttons: kSecondaryButton,
      kind: PointerDeviceKind.mouse,
    );
    await tester.pumpAndSettle();
    expect(log.picked, isEmpty);
    expect(_surface, findsOneWidget);
  });

  testWidgets('Reduce Motion only fades', (tester) async {
    await pump(tester, reduceMotion: true);
    await toggle(tester);
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 16));
    final early = tester.getRect(_surface);
    expect(_alpha(tester, 'One'), lessThan(1));
    await tester.pumpAndSettle();
    expect(tester.getRect(_surface), early);
  });

  testWidgets('a short window scrolls to the last row', (tester) async {
    final log = await pump(tester, size: const Size(320, 300), textScale: 1.3);
    await tester.tapAt(const Offset(38, 234));
    await tester.pumpAndSettle();
    expect(tester.takeException(), isNull);
    final menu = tester.getRect(_surface);
    expect(menu.top, greaterThanOrEqualTo(12));
    expect(menu.right, lessThanOrEqualTo(312));
    await tester.drag(find.text('Two'), const Offset(0, -200));
    await tester.pumpAndSettle();
    expect(log.picked, isEmpty);
    expect(find.text('More').hitTestable(), findsOneWidget);

    final finger = await tester.startGesture(
      tester.getCenter(find.text('More')),
      kind: PointerDeviceKind.mouse,
    );
    await finger.moveTo(menu.topCenter - const Offset(0, 8));
    await finger.up();
    await tester.pumpAndSettle();
    expect(log.picked, isEmpty);
    expect(_surface, findsOneWidget);

    await tester.tap(find.text('Three'));
    await tester.pumpAndSettle();
    expect(log.picked, ['Three']);
  });

  testWidgets('a screen reader gets the menu alone and picks by tapping', (
    tester,
  ) async {
    final handle = tester.ensureSemantics();
    final focused = <Object?>[];
    tester.binding.defaultBinaryMessenger.setMockDecodedMessageHandler<Object?>(
      SystemChannels.accessibility,
      (message) async {
        if (message is Map && message['type'] == 'focus') {
          focused.add(message['nodeId']);
        }
        return null;
      },
    );
    addTearDown(
      () => tester.binding.defaultBinaryMessenger
          .setMockDecodedMessageHandler<Object?>(
            SystemChannels.accessibility,
            null,
          ),
    );
    final log = await pump(tester);
    expect(find.semantics.byLabel('page'), findsOne);
    await toggle(tester);
    await tester.pumpAndSettle();
    expect(find.semantics.byLabel('page'), findsNothing);
    expect(find.semantics.byLabel('open'), findsNothing);
    final one = tester.getSemantics(find.bySemanticsLabel('One'));
    expect(
      one,
      isSemantics(
        label: 'One',
        hint: 'About One',
        isButton: true,
        hasTapAction: true,
        isInMutuallyExclusiveGroup: true,
        isChecked: true,
        hasCheckedState: true,
      ),
    );
    expect(focused, [one.id]);
    tester.semantics.tap(find.semantics.byLabel('Two'));
    await tester.pumpAndSettle();
    expect(log.picked, ['Two']);
    expect(find.semantics.byLabel('page'), findsOne);
    expect(focused.last, tester.getSemantics(find.bySemanticsLabel('open')).id);
    handle.dispose();
  });

  testWidgets('is a solid card with the menu shadow and no border', (
    tester,
  ) async {
    await pump(tester);
    await toggle(tester);
    await tester.pumpAndSettle();
    final card =
        tester
                .widget<DecoratedBox>(
                  find
                      .descendant(
                        of: _surface,
                        matching: find.byType(DecoratedBox),
                      )
                      .first,
                )
                .decoration
            as ShapeDecoration;
    expect(card.color, KalloColors.sheet);
    expect(card.shadows, kCardShadows);
    expect((card.shape as OutlinedBorder).side, BorderSide.none);
  });
}
