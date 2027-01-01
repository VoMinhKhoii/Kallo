import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/gestures.dart' show PointerDeviceKind;
import 'package:flutter/material.dart';
import 'package:flutter/services.dart' show SystemChannels;
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import 'package:kallo_mobile/features/logging/logic/composer/composer_modes.dart';
import 'package:kallo_mobile/features/logging/logic/meal_log_mode.dart';
import 'package:kallo_mobile/features/logging/widgets/composer/bar/mode_label.dart';
import 'package:kallo_mobile/features/logging/widgets/composer/meal_input.dart';
import 'package:kallo_mobile/models/logging/cheat.dart';
import 'package:kallo_mobile/shared/widgets/badges/premium_chip.dart';
import 'package:kallo_mobile/shared/widgets/list/list_row.dart';
import 'package:kallo_mobile/shared/widgets/menu/kallo_menu_surface.dart';

import '../../../app_fonts.dart';
import '../../../l10n_test_loader.dart';
import 'composer_modes_fixture.dart';

Widget _input(ComposerModes modes, {MealInputController? controller}) =>
    MealInput(
      controller: controller ?? MealInputController(),
      modes: modes,
      onSubmit: (_) {},
    );

Widget _routed(GoRouter router) => EasyLocalization(
  supportedLocales: const [Locale('en')],
  path: 'assets/l10n',
  assetLoader: const FsL10nLoader(),
  child: Builder(
    builder:
        (context) => MaterialApp.router(
          localizationsDelegates: context.localizationDelegates,
          supportedLocales: context.supportedLocales,
          locale: context.locale,
          routerConfig: router,
        ),
  ),
);

Finder _inMenu(String label) => find.descendant(
  of: find.byType(KalloMenuSurface),
  matching: find.text(label),
);

Finder _row(String label) =>
    find.ancestor(of: _inMenu(label), matching: find.byType(ListRow));

Finder _inRow(String label, Finder what) =>
    find.descendant(of: _row(label), matching: what);

bool _fieldFocused(WidgetTester tester) =>
    tester.widget<TextField>(find.byType(TextField)).focusNode!.hasFocus;

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(() async {
    await initComposerTests();
    await loadAppFonts();
  });

  void usePhone(WidgetTester tester, [Size size = const Size(402, 874)]) {
    tester.view.physicalSize = size;
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
  }

  Future<void> open(
    WidgetTester tester,
    ComposerModes modes, {
    String locale = 'en',
    MealInputController? controller,
  }) async {
    await tester.pumpWidget(
      composerApp(_input(modes, controller: controller), locale: locale),
    );
    await tester.pumpAndSettle();
    await tester.tap(plusButton);
    await tester.pumpAndSettle();
  }

  testWidgets('lists the four ways to log, ticking the current one', (
    tester,
  ) async {
    usePhone(tester);
    await open(tester, testModes());

    for (final line in [
      'Describe a meal in your own words',
      'Get a quick estimate for a big meal',
      'Pick ingredients and their amounts',
      'Scan a barcode or a nutrition label',
    ]) {
      expect(find.text(line), findsOneWidget);
    }
    final tick = find.byIcon(LucideIcons.check300);
    expect(_inRow('Instant', tick), findsOneWidget);
    expect(tick, findsOneWidget);
    expect(
      _inRow('Cheat meal', find.byIcon(LucideIcons.chevronRight300)),
      findsOneWidget,
    );
    expect(
      _inRow('Scan product', find.byIcon(LucideIcons.camera300)),
      findsOneWidget,
    );
  });

  for (final (locale, longest) in [
    ('en', 'Get a quick estimate for a big meal'),
    ('vi', 'Quét mã vạch hoặc bảng dinh dưỡng'),
  ]) {
    testWidgets('is as wide as its longest line plus 20pt in $locale', (
      tester,
    ) async {
      usePhone(tester);
      await open(tester, testModes(), locale: locale);
      final menu = tester.getRect(find.byType(KalloMenuSurface));
      expect(
        menu.right - tester.getRect(find.text(longest)).right,
        closeTo(20, 1),
      );
      expect(menu.height, 272);
      expect(menu.left, 8);
      expect(menu.bottom, 874 - 34 + 4);
    });
  }

  testWidgets('scanning is left out where it is not offered', (tester) async {
    usePhone(tester);
    await open(tester, testModes(onScan: null));
    expect(find.text('Scan product'), findsNothing);
    expect(find.text('Manual'), findsOneWidget);
  });

  testWidgets('Instant, Manual and Scan product each run and close', (
    tester,
  ) async {
    usePhone(tester);
    final ran = <String>[];
    final modes = testModes(
      onInstant: () => ran.add('Instant'),
      onManual: () => ran.add('Manual'),
      onScan: () => ran.add('Scan product'),
    );
    for (final label in ['Instant', 'Manual', 'Scan product']) {
      await open(tester, modes);
      await tester.tap(_inMenu(label));
      await tester.pumpAndSettle();
      expect(ran.removeLast(), label);
      expect(find.byType(KalloMenuSurface), findsNothing);
    }
  });

  testWidgets('Cheat meal asks how much before it turns on', (tester) async {
    usePhone(tester);
    final picked = <CheatIntensity>[];
    await open(tester, testModes(onCheat: picked.add));

    await tester.tap(_inMenu('Cheat meal'));
    await tester.pumpAndSettle();
    expect(picked, isEmpty);
    expect(find.text('How much did you eat?').hitTestable(), findsOneWidget);
    expect(_inMenu('Instant').hitTestable(), findsNothing);
    expect(tester.getSize(find.byType(KalloMenuSurface)), const Size(268, 237));
    expect(_inRow('Medium', find.byIcon(LucideIcons.check300)), findsNothing);

    await tester.tap(find.text('How much did you eat?'));
    await tester.pumpAndSettle();
    expect(_inMenu('Instant').hitTestable(), findsOneWidget);
    expect(picked, isEmpty);

    await tester.tap(_inMenu('Cheat meal'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Heavy'));
    await tester.pumpAndSettle();
    expect(picked, [CheatIntensity.heavy]);
    expect(find.byType(KalloMenuSurface), findsNothing);
  });

  testWidgets('tapping outside the levels leaves Cheat meal off', (
    tester,
  ) async {
    usePhone(tester);
    final picked = <CheatIntensity>[];
    await open(tester, testModes(onCheat: picked.add));
    await tester.tap(_inMenu('Cheat meal'));
    await tester.pumpAndSettle();
    await tester.tapAt(const Offset(200, 100));
    await tester.pumpAndSettle();
    expect(find.byType(KalloMenuSurface), findsNothing);
    expect(picked, isEmpty);
  });

  testWidgets('with Cheat meal on, its row and level are ticked', (
    tester,
  ) async {
    usePhone(tester);
    await open(
      tester,
      testModes(mode: MealLogMode.cheat, intensity: CheatIntensity.light),
    );
    final tick = find.byIcon(LucideIcons.check300);
    expect(_inRow('Cheat meal', tick), findsOneWidget);
    expect(_inRow('Instant', tick), findsNothing);
    await tester.tap(_row('Cheat meal'));
    await tester.pumpAndSettle();
    expect(_inRow('Light', tick), findsOneWidget);
    expect(_inRow('Medium', tick), findsNothing);
  });

  testWidgets('the keyboard stays as it was, up or down', (tester) async {
    usePhone(tester);
    final controller = MealInputController();
    await open(tester, testModes(), controller: controller);
    expect(_fieldFocused(tester), isFalse);
    await tester.tap(_inMenu('Instant'));
    await tester.pumpAndSettle();
    expect(_fieldFocused(tester), isFalse);

    controller.focus();
    await tester.pumpAndSettle();
    await tester.tap(plusButton);
    await tester.pumpAndSettle();
    expect(find.byType(KalloMenuSurface), findsOneWidget);
    expect(_fieldFocused(tester), isTrue);
    await tester.tapAt(const Offset(200, 100));
    await tester.pumpAndSettle();
    expect(find.byType(KalloMenuSurface), findsNothing);
    expect(_fieldFocused(tester), isTrue);
  });

  testWidgets('a mouse opens the menu without dropping the keyboard', (
    tester,
  ) async {
    usePhone(tester);
    final controller = MealInputController();
    await tester.pumpWidget(
      composerApp(_input(testModes(), controller: controller)),
    );
    await tester.pumpAndSettle();
    controller.focus();
    await tester.pumpAndSettle();
    await tester.tapAt(
      tester.getCenter(plusButton),
      kind: PointerDeviceKind.mouse,
    );
    await tester.pumpAndSettle();
    expect(find.byType(KalloMenuSurface), findsOneWidget);
    expect(_fieldFocused(tester), isTrue);
    await tester.tapAt(
      tester.getCenter(_inMenu('Instant')),
      kind: PointerDeviceKind.mouse,
    );
    await tester.pumpAndSettle();
    expect(find.byType(KalloMenuSurface), findsNothing);
    expect(_fieldFocused(tester), isTrue);
  });

  testWidgets('a lock that lands on the levels opens the paywall', (
    tester,
  ) async {
    usePhone(tester);
    final picked = <CheatIntensity>[];
    final locked = ValueNotifier<Set<MealLogMode>>({});
    addTearDown(locked.dispose);
    final router = GoRouter(
      routes: [
        GoRoute(
          path: '/',
          builder:
              (_, _) => Material(
                child: Align(
                  alignment: Alignment.bottomCenter,
                  child: ValueListenableBuilder(
                    valueListenable: locked,
                    builder:
                        (_, locked, _) => _input(
                          testModes(locked: locked, onCheat: picked.add),
                        ),
                  ),
                ),
              ),
        ),
        GoRoute(
          path: '/paywall',
          builder: (_, _) => const Material(child: Text('paywall')),
        ),
      ],
    );
    addTearDown(router.dispose);
    await tester.pumpWidget(_routed(router));
    await tester.pumpAndSettle();
    await tester.tap(plusButton);
    await tester.pumpAndSettle();
    await tester.tap(_inMenu('Cheat meal'));
    await tester.pumpAndSettle();
    locked.value = {MealLogMode.cheat};
    await tester.pumpAndSettle();
    await tester.tap(find.text('Heavy'));
    await tester.pumpAndSettle();
    expect(find.text('paywall'), findsOneWidget);
    expect(picked, isEmpty);
  });

  testWidgets('a locked mode wears the chip and opens the paywall', (
    tester,
  ) async {
    usePhone(tester);
    final ran = <String>[];
    final router = GoRouter(
      routes: [
        GoRoute(
          path: '/',
          builder:
              (_, _) => Material(
                child: Align(
                  alignment: Alignment.bottomCenter,
                  child: _input(
                    testModes(
                      locked: {MealLogMode.normal, MealLogMode.cheat},
                      onInstant: () => ran.add('Instant'),
                    ),
                  ),
                ),
              ),
        ),
        GoRoute(
          path: '/paywall',
          builder: (_, _) => const Material(child: Text('paywall')),
        ),
      ],
    );
    addTearDown(router.dispose);
    await tester.pumpWidget(_routed(router));
    await tester.pumpAndSettle();
    await tester.tap(plusButton);
    await tester.pumpAndSettle();
    expect(find.byType(PremiumChip).hitTestable(), findsNWidgets(2));
    expect(_inRow('Manual', find.byType(PremiumChip)), findsNothing);
    expect(find.bySemanticsLabel('Instant, Premium'), findsOneWidget);
    expect(find.bySemanticsLabel('Manual'), findsOneWidget);

    for (final label in ['Instant', 'Cheat meal']) {
      await tester.tap(_inMenu(label));
      await tester.pumpAndSettle();
      expect(find.text('paywall'), findsOneWidget);
      expect(_inMenu(label).hitTestable(), findsNothing);
      router.pop();
      await tester.pumpAndSettle();
      expect(_inMenu(label).hitTestable(), findsOneWidget);
    }
    expect(ran, isEmpty);
  });

  testWidgets('a locked microphone opens the paywall without recording', (
    tester,
  ) async {
    usePhone(tester);
    final ran = <String>[];
    final router = GoRouter(
      routes: [
        GoRoute(
          path: '/',
          builder:
              (_, _) => Material(
                child: Align(
                  alignment: Alignment.bottomCenter,
                  child: _input(
                    testModes(
                      onVoice: () => ran.add('record'),
                      onLockedVoice: () => ran.add('locked'),
                    ),
                  ),
                ),
              ),
        ),
        GoRoute(
          path: '/paywall',
          builder: (_, _) => const Material(child: Text('paywall')),
        ),
      ],
    );
    addTearDown(router.dispose);
    await tester.pumpWidget(_routed(router));
    await tester.pumpAndSettle();
    await tester.tap(find.byIcon(LucideIcons.mic300));
    await tester.pumpAndSettle();
    expect(find.text('paywall'), findsOneWidget);
    expect(ran, ['locked']);
  });

  testWidgets('the mode opens the same menu as the +, out of itself', (
    tester,
  ) async {
    usePhone(tester);
    final controller = MealInputController();
    await tester.pumpWidget(
      composerApp(_input(testModes(), controller: controller)),
    );
    await tester.pumpAndSettle();
    controller.focus();
    await tester.pumpAndSettle();
    final label = find.byType(ComposerModeLabel);
    final surface = find.byType(KalloMenuSurface);
    Offset mouth(Rect small, Rect whole) {
      final scale = small.width / whole.width;
      return (small.topLeft - whole.topLeft * scale) / (1 - scale);
    }

    Future<(Rect, Offset, Offset)> cycle(Finder button) async {
      await tester.tap(button);
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 32));
      final opening = tester.getRect(surface);
      await tester.pumpAndSettle();
      final whole = tester.getRect(surface);
      await tester.tapAt(const Offset(390, 100));
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 48));
      final closing = tester.getRect(surface);
      await tester.pumpAndSettle();
      expect(surface, findsNothing);
      return (whole, mouth(opening, whole), mouth(closing, whole));
    }

    final name = tester.getCenter(label);
    final plus = tester.getCenter(plusButton);
    final (fromName, nameOut, nameIn) = await cycle(label);
    final (fromPlus, plusOut, plusIn) = await cycle(plusButton);
    expect(fromName, fromPlus);
    expect(nameOut, offsetMoreOrLessEquals(name, epsilon: 1));
    expect(nameIn, offsetMoreOrLessEquals(name, epsilon: 1));
    expect(plusOut, offsetMoreOrLessEquals(plus, epsilon: 1));
    expect(plusIn, offsetMoreOrLessEquals(plus, epsilon: 1));
    expect(_fieldFocused(tester), isTrue);
  });

  testWidgets('screen reader focus returns to the button that was tapped', (
    tester,
  ) async {
    usePhone(tester);
    final handle = tester.ensureSemantics();
    final messenger = tester.binding.defaultBinaryMessenger;
    final focused = <Object?>[];
    messenger.setMockDecodedMessageHandler<Object?>(
      SystemChannels.accessibility,
      (message) async {
        if (message is Map && message['type'] == 'focus') {
          focused.add(message['nodeId']);
        }
        return null;
      },
    );
    addTearDown(
      () => messenger.setMockDecodedMessageHandler<Object?>(
        SystemChannels.accessibility,
        null,
      ),
    );
    final controller = MealInputController();
    await tester.pumpWidget(
      composerApp(_input(testModes(), controller: controller)),
    );
    await tester.pumpAndSettle();
    controller.focus();
    await tester.pumpAndSettle();
    for (final button in [find.bySemanticsLabel('Instant'), plusButton]) {
      await tester.tap(button);
      await tester.pumpAndSettle();
      await tester.tapAt(const Offset(390, 100));
      await tester.pumpAndSettle();
      expect(focused.last, tester.getSemantics(button).id);
    }
    handle.dispose();
  });
}
