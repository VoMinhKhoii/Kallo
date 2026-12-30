import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';

import 'package:kallo_mobile/features/circle/data/circle_providers.dart';
import 'package:kallo_mobile/features/onboarding/providers/onboarding_providers.dart';
import 'package:kallo_mobile/shell/nav/pill_nav_bottom.dart';
import 'package:kallo_mobile/shell/nav/pill_nav_surface.dart';
import 'package:kallo_mobile/shell/tab_scaffold.dart';

import '../l10n_test_loader.dart';

/// Reading DOWN a branch slides the pill nav off the bottom edge; the first
/// upward flick brings it back.
///
/// The bar must TRANSLATE, never resize: its laid-out height is what
/// `extendBody` republishes as every branch's `MediaQuery.padding.bottom`
/// (pinned by `nav_clearance_test`), so shrinking it mid-scroll would yank
/// the inset out from under the content the user is reading.
Widget _scroller(double height, Key key) => ListView(
  key: key,
  children: [SizedBox(height: height, child: const Text('body'))],
);

final _longHeight = ValueNotifier<double>(2000);
final _shortHeight = ValueNotifier<double>(550);

GoRouter _router() => GoRouter(
  initialLocation: '/dashboard',
  routes: [
    StatefulShellRoute.indexedStack(
      builder: (_, _, shell) => TabScaffold(navigationShell: shell),
      branches: [
        StatefulShellBranch(
          routes: [
            GoRoute(
              path: '/dashboard',
              builder:
                  (_, _) => ValueListenableBuilder(
                    valueListenable: _longHeight,
                    builder:
                        (_, height, _) =>
                            _scroller(height, const ValueKey('long')),
                  ),
            ),
          ],
        ),
        StatefulShellBranch(
          routes: [
            GoRoute(
              path: '/nutrition',
              builder:
                  (_, _) => ValueListenableBuilder(
                    valueListenable: _shortHeight,
                    builder:
                        (_, height, _) =>
                            _scroller(height, const ValueKey('short')),
                  ),
            ),
          ],
        ),
      ],
    ),
  ],
);

Widget _app(GoRouter router) => ProviderScope(
  overrides: [
    onboardingResumeProvider.overrideWithValue(false),
    mealShareInvitesProvider.overrideWith((_) async => const []),
  ],
  child: EasyLocalization(
    supportedLocales: const [Locale('en')],
    path: 'assets/l10n',
    fallbackLocale: const Locale('en'),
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
  ),
);

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUpAll(() async {
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(
          const MethodChannel('plugins.flutter.io/shared_preferences'),
          (call) async => call.method == 'getAll' ? <String, Object>{} : null,
        );
    await EasyLocalization.ensureInitialized();
  });

  Future<GoRouter> pump(WidgetTester tester) async {
    final router = _router();
    addTearDown(router.dispose);
    await tester.pumpWidget(_app(router));
    await tester.pumpAndSettle();
    return router;
  }

  /// The pill's own rect. `PillNavBottom` is the bottomNavigationBar SLOT, whose
  /// height never changes; the capsule inside it is what travels.
  Rect pill(WidgetTester tester) => tester.getRect(find.byType(PillNavSurface));

  testWidgets('a drag above the rail scrolls the page beside Add', (
    tester,
  ) async {
    await pump(tester);
    final rail = pill(tester);
    final pointer = Offset(rail.left + 36, rail.top + 10);
    await tester.dragFrom(pointer, const Offset(0, -200));
    await tester.pumpAndSettle();
    expect(pill(tester).top, greaterThan(rail.bottom));
  });

  testWidgets('the solid rim around Add shields the page underneath', (
    tester,
  ) async {
    await pump(tester);
    final rail = pill(tester);
    final center = tester.getCenter(find.bySemanticsLabel('Add'));
    for (final edge in [
      const Offset(0, 30),
      const Offset(30, 0),
      const Offset(-30, 0),
      const Offset(0, -30),
    ]) {
      await tester.dragFrom(center + edge, const Offset(0, -200));
      await tester.pumpAndSettle();
      expect(pill(tester), rail, reason: 'The page moved under Add at $edge');
    }
  });

  testWidgets('scrolling down hides the bar and scrolling up reveals it', (
    tester,
  ) async {
    await pump(tester);
    final screen = tester.getSize(find.byType(MaterialApp)).height;
    final slotHeight = tester.getSize(find.byType(PillNavBottom)).height;
    expect(pill(tester).bottom, lessThanOrEqualTo(screen));

    // Drag up = read down the page.
    await tester.drag(
      find.byKey(const ValueKey('long')),
      const Offset(0, -400),
    );
    await tester.pumpAndSettle();
    expect(
      pill(tester).top,
      greaterThanOrEqualTo(screen),
      reason: 'the capsule must be translated fully off the bottom edge',
    );
    expect(
      tester.getSize(find.byType(PillNavBottom)).height,
      slotHeight,
      reason:
          'hiding must translate the bar, never resize the nav slot — '
          'that height is every branch body’s bottom inset',
    );

    // Drag down = back up the page (a pull-to-refresh overscroll reads the
    // same `forward` direction, so it reveals too).
    await tester.drag(find.byKey(const ValueKey('long')), const Offset(0, 200));
    await tester.pumpAndSettle();
    expect(pill(tester).bottom, lessThanOrEqualTo(screen));
    expect(pill(tester).top, lessThan(screen));
  });

  testWidgets('reaching the end of a long page brings the bar back', (
    tester,
  ) async {
    await pump(tester);
    final screen = tester.getSize(find.byType(MaterialApp)).height;
    final long = find.byKey(const ValueKey('long'));

    await tester.drag(long, const Offset(0, -400));
    await tester.pumpAndSettle();
    expect(pill(tester).top, greaterThanOrEqualTo(screen));

    await tester.drag(long, const Offset(0, -2000));
    await tester.pumpAndSettle();
    final position =
        tester
            .state<ScrollableState>(
              find.descendant(of: long, matching: find.byType(Scrollable)),
            )
            .position;
    expect(position.extentAfter, 0);
    expect(pill(tester).bottom, lessThanOrEqualTo(screen));
  });

  testWidgets('a page that gets shorter under a hidden bar brings it back', (
    tester,
  ) async {
    addTearDown(() => _longHeight.value = 2000);
    await pump(tester);
    final screen = tester.getSize(find.byType(MaterialApp)).height;

    await tester.drag(
      find.byKey(const ValueKey('long')),
      const Offset(0, -400),
    );
    await tester.pumpAndSettle();
    expect(pill(tester).top, greaterThanOrEqualTo(screen));

    _longHeight.value = 950;
    await tester.pumpAndSettle();
    expect(pill(tester).bottom, lessThanOrEqualTo(screen));
  });

  testWidgets('a link that opens another tab brings the bar back', (
    tester,
  ) async {
    final router = await pump(tester);
    final screen = tester.getSize(find.byType(MaterialApp)).height;
    router.go('/nutrition');
    await tester.pumpAndSettle();
    router.go('/dashboard');
    await tester.pumpAndSettle();
    await tester.drag(
      find.byKey(const ValueKey('long')),
      const Offset(0, -400),
    );
    await tester.pumpAndSettle();
    expect(pill(tester).top, greaterThanOrEqualTo(screen));

    router.go('/nutrition');
    await tester.pumpAndSettle();
    expect(pill(tester).bottom, lessThanOrEqualTo(screen));
  });

  testWidgets('a tab in the background leaves the hidden bar alone', (
    tester,
  ) async {
    addTearDown(() => _shortHeight.value = 550);
    final router = await pump(tester);
    final screen = tester.getSize(find.byType(MaterialApp)).height;
    router.go('/nutrition');
    await tester.pumpAndSettle();
    router.go('/dashboard');
    await tester.pumpAndSettle();
    await tester.drag(
      find.byKey(const ValueKey('long')),
      const Offset(0, -400),
    );
    await tester.pumpAndSettle();
    expect(pill(tester).top, greaterThanOrEqualTo(screen));

    _shortHeight.value = 600;
    await tester.pumpAndSettle();
    expect(pill(tester).top, greaterThanOrEqualTo(screen));
  });

  testWidgets('a page barely taller than the viewport never hides the bar', (
    tester,
  ) async {
    await pump(tester);
    final screen = tester.getSize(find.byType(MaterialApp)).height;

    await tester.tap(find.bySemanticsLabel('Nutrition'));
    await tester.pumpAndSettle();

    await tester.drag(
      find.byKey(const ValueKey('short')),
      const Offset(0, -400),
    );
    await tester.pumpAndSettle();
    expect(
      pill(tester).top,
      lessThan(screen),
      reason: 'a short page has no travel to earn the bar back with',
    );
  });

  testWidgets('switching branch reveals a hidden bar', (tester) async {
    await pump(tester);
    final screen = tester.getSize(find.byType(MaterialApp)).height;

    await tester.drag(
      find.byKey(const ValueKey('long')),
      const Offset(0, -400),
    );
    await tester.pumpAndSettle();
    expect(pill(tester).top, greaterThanOrEqualTo(screen));

    // The bar is translated off-screen, so neither a hit-tested tap nor the
    // semantics tree (which culls it) can reach the tab — invoke the handler
    // the pill would. This is the reveal-on-branch-switch rule itself: a tab
    // switch always brings the bar back, whatever hid it.
    tester
        .widget<GestureDetector>(
          find.descendant(
            of: find.bySemanticsLabel('Nutrition'),
            matching: find.byType(GestureDetector),
          ),
        )
        .onTap!();
    await tester.pumpAndSettle();
    expect(pill(tester).top, lessThan(screen));
  });
}
