import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:kallo_mobile/shared/widgets/list/list_row.dart';
import 'package:kallo_mobile/shared/widgets/menu/kallo_hold_menu.dart';
import 'package:kallo_mobile/shared/widgets/menu/kallo_menu_surface.dart';
import 'package:kallo_mobile/shared/widgets/menu/morph/kallo_morph_menu.dart';
import 'package:kallo_mobile/theme/kallo_colors.dart';

import '../../../../l10n_test_loader.dart';

const _phone = Size(400, 800);
final _surface = find.byType(KalloMenuSurface);

Widget _button(KalloMorphMenuHandle menu, String label) => Semantics(
  key: menu.triggerKey,
  button: true,
  label: label,
  child: GestureDetector(
    behavior: HitTestBehavior.opaque,
    onTap: menu.toggle,
    child: SizedBox(width: 90, height: 44, child: Text('$label face')),
  ),
);

Widget _tabbed(Widget page, {VoidCallback? onTab}) => MaterialApp(
  home: Scaffold(
    body: Navigator(
      onGenerateRoute:
          (_) => MaterialPageRoute<void>(builder: (_) => Material(child: page)),
    ),
    bottomNavigationBar: SizedBox(
      height: 80,
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTap: onTab,
        child: const Text('tabs'),
      ),
    ),
  ),
);

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpTranslations();

  void usePhone(WidgetTester tester) {
    tester.view.physicalSize = _phone;
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
  }

  testWidgets('an open menu hides and blocks everything around its button', (
    tester,
  ) async {
    usePhone(tester);
    final handle = tester.ensureSemantics();
    var tabTaps = 0;
    await tester.pumpWidget(
      _tabbed(
        Column(
          children: [
            const Text('before'),
            KalloMorphMenu(
              root: KalloMorphMenuPage(
                rows: [
                  for (final label in ['One', 'Two'])
                    KalloMorphMenuRow(label: label, onPick: () {}),
                ],
              ),
              builder: (_, menu) => _button(menu, 'open'),
            ),
            const Text('after'),
          ],
        ),
        onTab: () => tabTaps++,
      ),
    );
    await tester.tap(find.text('open face'));
    await tester.pumpAndSettle();
    for (final label in ['before', 'after', 'tabs', 'open']) {
      expect(find.semantics.byLabel(label), findsNothing, reason: label);
    }
    expect(find.semantics.byLabel('One'), findsOne);

    await tester.tapAt(const Offset(200, 760));
    await tester.pumpAndSettle();
    expect(tabTaps, 0);
    expect(_surface, findsNothing);
    expect(find.semantics.byLabel('after'), findsOne);
    handle.dispose();
  });

  testWidgets('scrolling the menu never reaches the page behind it', (
    tester,
  ) async {
    usePhone(tester);
    final heard = <Notification>[];
    await tester.pumpWidget(
      _tabbed(
        NotificationListener<Notification>(
          onNotification: (notification) {
            if (notification is ScrollNotification) heard.add(notification);
            return false;
          },
          child: ListView(
            children: [
              KalloMorphMenu(
                root: KalloMorphMenuPage(
                  rows: [
                    for (var i = 0; i < 30; i++)
                      KalloMorphMenuRow(label: 'Row $i', onPick: () {}),
                  ],
                ),
                builder: (_, menu) => _button(menu, 'open'),
              ),
              const SizedBox(height: 2000),
            ],
          ),
        ),
      ),
    );
    await tester.tap(find.text('open face'));
    await tester.pumpAndSettle();
    heard.clear();
    await tester.drag(find.text('Row 3'), const Offset(0, -300));
    await tester.pumpAndSettle();
    expect(tester.getTopLeft(find.text('Row 9')).dy, lessThan(400));
    expect(heard, isEmpty);
    expect(tester.takeException(), isNull);
  });

  testWidgets('a page a row opens covers the menu', (tester) async {
    usePhone(tester);
    await tester.pumpWidget(
      _tabbed(
        Builder(
          builder:
              (context) => KalloMorphMenu(
                root: KalloMorphMenuPage(
                  rows: [
                    KalloMorphMenuRow(
                      label: 'Go',
                      then: MorphMenuThen.stay,
                      onPick:
                          () => Navigator.of(context, rootNavigator: true).push(
                            MaterialPageRoute<void>(
                              builder:
                                  (_) => const Material(child: Text('new')),
                            ),
                          ),
                    ),
                  ],
                ),
                builder: (_, menu) => _button(menu, 'open'),
              ),
        ),
      ),
    );
    await tester.tap(find.text('open face'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Go'));
    await tester.pumpAndSettle();
    expect(find.text('Go').hitTestable(), findsNothing);
    expect(find.text('new').hitTestable(), findsOneWidget);
    await tester.binding.handlePopRoute();
    await tester.pumpAndSettle();
    expect(find.text('Go').hitTestable(), findsOneWidget);
  });

  testWidgets('the menu goes with its button', (tester) async {
    usePhone(tester);
    final shown = ValueNotifier(true);
    addTearDown(shown.dispose);
    await tester.pumpWidget(
      _tabbed(
        ValueListenableBuilder(
          valueListenable: shown,
          builder:
              (_, value, _) =>
                  value
                      ? KalloMorphMenu(
                        root: const KalloMorphMenuPage(
                          rows: [KalloMorphMenuRow(label: 'One')],
                        ),
                        builder: (_, menu) => _button(menu, 'open'),
                      )
                      : const SizedBox(),
        ),
      ),
    );
    await tester.tap(find.text('open face'));
    await tester.pumpAndSettle();
    expect(_surface, findsOneWidget);
    shown.value = false;
    await tester.pumpAndSettle();
    expect(_surface, findsNothing);

    shown.value = true;
    await tester.pumpAndSettle();
    await tester.tap(find.text('open face'));
    await tester.pumpAndSettle();
    await tester.tapAt(const Offset(200, 500));
    await tester.pump(const Duration(milliseconds: 30));
    expect(_surface, findsOneWidget);
    shown.value = false;
    await tester.pumpAndSettle();
    expect(_surface, findsNothing);
    expect(tester.takeException(), isNull);
  });

  testWidgets('a dropdown stays clear of the keyboard', (tester) async {
    usePhone(tester);
    await tester.pumpWidget(
      _tabbed(
        Align(
          alignment: const Alignment(1, 0.5),
          child: KalloMorphMenu(
            root: KalloMorphMenuPage(
              rows: [
                for (final label in ['One', 'Two', 'Three'])
                  KalloMorphMenuRow(label: label, onPick: () {}),
              ],
            ),
            builder: (_, menu) => _button(menu, 'open'),
          ),
        ),
      ),
    );
    await tester.tap(find.text('open face'));
    await tester.pumpAndSettle();
    final button = tester.getRect(find.text('open face'));
    expect(tester.getRect(_surface).top, button.top + 48);

    tester.view.viewInsets = const FakeViewPadding(bottom: 350);
    await tester.pumpAndSettle();
    final moved = tester.getRect(find.text('open face'));
    final menu = tester.getRect(_surface);
    expect(menu.bottom, moved.top - 4);
    expect(menu.bottom, lessThanOrEqualTo(450));
  });

  KalloMorphMenu menuWith({ValueChanged<bool>? onOpenChanged}) =>
      KalloMorphMenu(
        onOpenChanged: onOpenChanged,
        root: const KalloMorphMenuPage(rows: [KalloMorphMenuRow(label: 'One')]),
        builder: (_, menu) => _button(menu, 'open'),
      );

  testWidgets('keys stop reaching the page, except a field being typed in', (
    tester,
  ) async {
    usePhone(tester);
    final card = FocusNode();
    final field = FocusNode();
    addTearDown(card.dispose);
    addTearDown(field.dispose);
    await tester.pumpWidget(
      _tabbed(
        Column(
          children: [
            Focus(focusNode: card, child: const SizedBox(height: 40)),
            TextField(focusNode: field),
            menuWith(),
          ],
        ),
      ),
    );
    card.requestFocus();
    await tester.pump();
    await tester.tap(find.text('open face'));
    await tester.pumpAndSettle();
    expect(card.hasFocus, isFalse);
    await tester.tapAt(const Offset(200, 500));
    await tester.pumpAndSettle();
    expect(card.hasFocus, isTrue);

    field.requestFocus();
    await tester.pump();
    await tester.tap(find.text('open face'));
    await tester.pumpAndSettle();
    expect(_surface, findsOneWidget);
    expect(field.hasFocus, isTrue);
  });

  testWidgets('an open menu follows what its rows become', (tester) async {
    usePhone(tester);
    final locked = ValueNotifier(true);
    addTearDown(locked.dispose);
    await tester.pumpWidget(
      _tabbed(
        ValueListenableBuilder(
          valueListenable: locked,
          builder:
              (_, value, _) => KalloMorphMenu(
                root: KalloMorphMenuPage(
                  rows: [
                    KalloMorphMenuRow(
                      label: 'Cheat',
                      badge: value ? const Text('Premium') : null,
                    ),
                  ],
                ),
                builder: (_, menu) => _button(menu, 'open'),
              ),
        ),
      ),
    );
    await tester.tap(find.text('open face'));
    await tester.pumpAndSettle();
    expect(find.text('Premium'), findsOneWidget);
    locked.value = false;
    await tester.pumpAndSettle();
    expect(find.text('Cheat'), findsOneWidget);
    expect(find.text('Premium'), findsNothing);
  });

  testWidgets('a menu left open on another tab still closes', (tester) async {
    usePhone(tester);
    final here = ValueNotifier(true);
    addTearDown(here.dispose);
    await tester.pumpWidget(
      _tabbed(
        ValueListenableBuilder(
          valueListenable: here,
          builder:
              (_, value, child) => TickerMode(enabled: value, child: child!),
          child: menuWith(),
        ),
      ),
    );
    await tester.tap(find.text('open face'));
    await tester.pumpAndSettle();
    here.value = false;
    await tester.pumpAndSettle();
    await tester.tapAt(const Offset(200, 500));
    await tester.pumpAndSettle();
    expect(_surface, findsNothing);
  });

  testWidgets('a link that replaces the page takes the menu with it', (
    tester,
  ) async {
    usePhone(tester);
    final router = GoRouter(
      routes: [
        GoRoute(path: '/', builder: (_, _) => Material(child: menuWith())),
        GoRoute(
          path: '/invite',
          builder: (_, _) => const Material(child: Text('invite')),
        ),
      ],
    );
    addTearDown(router.dispose);
    await tester.pumpWidget(MaterialApp.router(routerConfig: router));
    await tester.tap(find.text('open face'));
    await tester.pumpAndSettle();
    expect(_surface, findsOneWidget);
    router.go('/invite');
    await tester.pumpAndSettle();
    expect(tester.takeException(), isNull);
    expect(_surface, findsNothing);
    expect(find.text('invite').hitTestable(), findsOneWidget);
  });

  testWidgets('a menu the navigator takes away opens again', (tester) async {
    usePhone(tester);
    final openings = <bool>[];
    await tester.pumpWidget(
      MaterialApp(home: Material(child: menuWith(onOpenChanged: openings.add))),
    );
    final navigator = tester.state<NavigatorState>(find.byType(Navigator));
    for (var round = 1; round <= 2; round++) {
      await tester.tap(find.text('open face'));
      await tester.pumpAndSettle();
      expect(_surface, findsOneWidget);
      if (round == 1) {
        late Route<dynamic> menu;
        navigator.popUntil((route) {
          menu = route;
          return true;
        });
        navigator.removeRoute(menu);
        await tester.pumpAndSettle();
        expect(_surface, findsNothing);
        expect(openings, [true, false]);
      }
    }
    expect(openings, [true, false, true]);
  });

  testWidgets('a tablet with its keyboard up still offers every row', (
    tester,
  ) async {
    tester.view.physicalSize = const Size(1200, 800);
    tester.view.devicePixelRatio = 1;
    tester.view.viewInsets = const FakeViewPadding(bottom: 336);
    addTearDown(tester.view.reset);
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: Align(
            alignment: Alignment.bottomLeft,
            child: KalloHoldMenu(
              rows: [
                for (final label in ['Report', 'Block'])
                  KalloMorphMenuRow(label: label, onPick: () {}),
              ],
              child: const SizedBox(width: 500, height: 80, child: Text('hi')),
            ),
          ),
        ),
      ),
    );
    await tester.longPress(find.text('hi'));
    await tester.pumpAndSettle();
    for (final label in ['Report', 'Block']) {
      expect(find.text(label).hitTestable(), findsOneWidget);
    }
    expect(tester.getRect(_surface).bottom, lessThanOrEqualTo(464));
  });

  testWidgets('a row shows its detail, its tick and what it destroys', (
    tester,
  ) async {
    usePhone(tester);
    await tester.pumpWidget(
      _tabbed(
        KalloMorphMenu(
          root: const KalloMorphMenuPage(
            header: '1:04 AM',
            rows: [
              KalloMorphMenuRow(label: 'Cup', detail: '100 ml', checked: true),
              KalloMorphMenuRow(label: 'Pack', detail: '1 L', checked: false),
              KalloMorphMenuRow(label: 'Remove', destructive: true),
            ],
          ),
          builder: (_, menu) => _button(menu, 'open'),
        ),
      ),
    );
    await tester.tap(find.text('open face'));
    await tester.pumpAndSettle();
    expect(
      tester.getRect(find.text('100 ml')).right,
      tester.getRect(find.text('1 L')).right,
    );
    expect(
      tester.getRect(find.text('1:04 AM')).bottom,
      lessThan(tester.getRect(find.text('Cup')).top),
    );
    Color ink(String label) =>
        tester.widget<Text>(find.text(label)).style!.color!;
    expect(ink('Remove'), KalloColors.danger);
    expect(ink('Cup'), isNot(KalloColors.danger));
    for (final row in tester.widgetList<ListRow>(find.byType(ListRow))) {
      expect(row.onTap, isNull);
    }
  });

  for (final still in [false, true]) {
    testWidgets('a held item goes back before it is let go '
        '${still ? 'with Reduce Motion' : ''}', (tester) async {
      usePhone(tester);
      const face = Key('face');
      Finder faces() => find.byKey(face);
      await tester.pumpWidget(
        MediaQuery(
          data: MediaQueryData(size: _phone, disableAnimations: still),
          child: _tabbed(
            ListView(
              children: [
                const SizedBox(height: 560),
                KalloHoldMenu(
                  rows: [
                    KalloMorphMenuRow(label: 'Edit', onPick: () {}),
                    KalloMorphMenuRow(label: 'Remove', onPick: () {}),
                  ],
                  child: const SizedBox(key: face, height: 300),
                ),
                const SizedBox(height: 600),
              ],
            ),
          ),
        ),
      );
      final resting = tester.getRect(faces());
      final finger = await tester.startGesture(const Offset(200, 600));
      await tester.pump(const Duration(milliseconds: 510));
      await finger.up();
      await tester.pumpAndSettle();
      expect(faces(), findsNWidgets(2));
      final lifted = tester.getRect(faces().last);
      expect(lifted.bottom, lessThanOrEqualTo(800));
      expect(lifted.top, lessThan(resting.top - 50));
      expect(tester.getRect(_surface).overlaps(lifted.deflate(1)), isFalse);

      await tester.tapAt(const Offset(4, 4));
      var last = lifted;
      var frames = 0;
      for (; frames < 120 && faces().evaluate().length == 2; frames++) {
        last = tester.getRect(faces().last);
        await tester.pump(const Duration(milliseconds: 8));
      }
      expect(faces(), findsOneWidget);
      expect(last.top, closeTo(still ? lifted.top : resting.top, 2));
      expect(frames * 8, lessThan(330));
    });
  }
}
