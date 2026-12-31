import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_svg/flutter_svg.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import 'package:kallo_mobile/features/circle/data/circle_providers.dart';
import 'package:kallo_mobile/features/onboarding/providers/onboarding_providers.dart';
import 'package:kallo_mobile/shared/widgets/icons/tinted_svg.dart';
import 'package:kallo_mobile/shared/widgets/list/list_row.dart';
import 'package:kallo_mobile/shared/widgets/sheet/kallo_sheet.dart';
import 'package:kallo_mobile/shell/nav/bottom/filled_tabs.dart';
import 'package:kallo_mobile/shell/nav/over_shell/log_page.dart';
import 'package:kallo_mobile/shell/nav/pill_nav_bottom.dart';
import 'package:kallo_mobile/shell/nav/pill_nav_surface.dart';
import 'package:kallo_mobile/shell/nav/pill_nav_veil.dart';
import 'package:kallo_mobile/shell/window/column_slack.dart';
import 'package:kallo_mobile/shell/tab_scaffold.dart';

import '../l10n_test_loader.dart';

class _CounterPage extends StatefulWidget {
  const _CounterPage({super.key, required this.label});

  final String label;

  @override
  State<_CounterPage> createState() => _CounterPageState();
}

class _CounterPageState extends State<_CounterPage> {
  int count = 0;

  @override
  Widget build(BuildContext context) => Column(
    children: [
      Text('${widget.label}:$count'),
      TextButton(
        onPressed: () => setState(() => count++),
        child: const Text('bump'),
      ),
      // A branch-screen sheet trigger, standing in for Circle's
      // invite / create-group sheets.
      TextButton(
        onPressed:
            () => showNhamSheet<void>(
              context,
              builder:
                  (_) => const KalloSheetSurface(
                    child: SizedBox(height: 400, child: Text('sheet-body')),
                  ),
            ),
        child: const Text('sheet'),
      ),
      Expanded(
        child: ListView.builder(
          itemCount: 100,
          itemExtent: 48,
          itemBuilder: (_, i) => Text('row $i'),
        ),
      ),
    ],
  );
}

GoRouter _router() => GoRouter(
  initialLocation: '/dashboard',
  routes: [
    GoRoute(
      path: '/logging',
      pageBuilder:
          (_, __) => LogPage(child: const Scaffold(body: Text('logging-page'))),
    ),
    StatefulShellRoute.indexedStack(
      builder: (_, __, shell) => TabScaffold(navigationShell: shell),
      branches: [
        StatefulShellBranch(
          routes: [
            GoRoute(
              path: '/dashboard',
              builder:
                  (_, __) =>
                      const _CounterPage(key: ValueKey('dash'), label: 'dash'),
            ),
          ],
        ),
        StatefulShellBranch(
          routes: [
            GoRoute(
              path: '/nutrition',
              builder:
                  (_, __) => const _CounterPage(
                    key: ValueKey('nutrition'),
                    label: 'nutrition',
                  ),
            ),
          ],
        ),
        StatefulShellBranch(
          routes: [
            GoRoute(
              path: '/circle',
              builder:
                  (_, __) => const _CounterPage(
                    key: ValueKey('circle'),
                    label: 'circle',
                  ),
            ),
          ],
        ),
      ],
    ),
  ],
);

Widget _app({GoRouter? router}) => ProviderScope(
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
            // As `KalloApp` mounts it.
            builder: (context, child) => ColumnSlack(child: child!),
            localizationsDelegates: context.localizationDelegates,
            supportedLocales: context.supportedLocales,
            locale: context.locale,
            routerConfig: router ?? _router(),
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

  testWidgets('folding preserves branch identity, counter and scroll offset', (
    tester,
  ) async {
    final router = _router();
    addTearDown(router.dispose);
    tester.view.devicePixelRatio = 1;
    tester.view.physicalSize = const Size(402, 874);
    tester.view.viewPadding = const FakeViewPadding(top: 62, bottom: 34);
    tester.view.padding = const FakeViewPadding(top: 62, bottom: 34);
    addTearDown(tester.view.reset);
    await tester.pumpWidget(_app(router: router));
    await tester.pumpAndSettle();
    await tester.tap(find.text('bump'));
    await tester.drag(find.byType(ListView), const Offset(0, -300));
    await tester.pumpAndSettle();
    await tester.drag(find.byType(ListView), const Offset(0, 30));
    await tester.pumpAndSettle();
    final branch = tester.state(find.byType(_CounterPage));
    final scroll = tester.state<ScrollableState>(find.byType(Scrollable));
    final offset = scroll.position.pixels;
    expect(offset, greaterThan(0));
    await tester.tap(find.bySemanticsLabel('Nutrition'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('bump'));
    await tester.pump();
    for (final pose in [
      (const Size(466, 678), const FakeViewPadding(right: 84, bottom: 34)),
      (const Size(951, 669), const FakeViewPadding(right: 84, bottom: 34)),
      (const Size(475, 669), const FakeViewPadding(left: 84, bottom: 34)),
      (const Size(669, 951), const FakeViewPadding(top: 82, bottom: 34)),
    ]) {
      tester.view.physicalSize = pose.$1;
      tester.view.viewPadding = pose.$2;
      tester.view.padding = pose.$2;
      await tester.pumpAndSettle();
      expect(find.text('nutrition:1'), findsOneWidget);
      final rect = tester.getRect(find.byType(PillNavSurface));
      if (pose.$2.right == 84 || pose.$2.left == 84) {
        expect(rect.size, const Size(56, 272));
        expect(rect.center.dx, pose.$2.left == 84 ? 48 : pose.$1.width - 48);
        expect(rect.bottom, pose.$1.height - 34 - 8);
      } else {
        expect(rect.width, 420);
        expect(rect.center.dx, pose.$1.width / 2);
      }
    }
    await tester.tap(find.bySemanticsLabel('Today'));
    await tester.pumpAndSettle();
    expect(tester.state(find.byType(_CounterPage)), same(branch));
    expect(find.text('dash:1'), findsOneWidget);
    expect(
      tester.state<ScrollableState>(find.byType(Scrollable)),
      same(scroll),
    );
    expect(scroll.position.pixels, offset);
  });

  testWidgets('short column centres pill and keyboard hides it toward edge', (
    tester,
  ) async {
    tester.view.devicePixelRatio = 1;
    tester.view.physicalSize = const Size(678, 466);
    tester.view.viewPadding = const FakeViewPadding(right: 84, bottom: 34);
    tester.view.padding = const FakeViewPadding(right: 84, bottom: 34);
    addTearDown(tester.view.reset);
    await tester.pumpWidget(_app());
    await tester.pumpAndSettle();
    expect(
      tester.getRect(find.byType(PillNavSurface)).center,
      const Offset(630, 233),
    );
    final branchContext = tester.element(find.byType(_CounterPage));
    expect(MediaQuery.paddingOf(branchContext).bottom, 34);
    expect(MediaQuery.paddingOf(branchContext).right, 76);
    await tester.drag(find.byType(ListView), const Offset(0, -300));
    await tester.pumpAndSettle();
    expect(
      tester.widget<PillNavVeil>(find.byType(PillNavVeil)).hidden,
      isFalse,
    );
    tester.view.viewInsets = const FakeViewPadding(bottom: 200);
    await tester.pumpAndSettle();
    expect(
      tester.widget<AnimatedSlide>(find.byType(AnimatedSlide)).offset,
      const Offset(1, 0),
    );
    expect(
      tester.widget<AnimatedOpacity>(find.byType(AnimatedOpacity)).opacity,
      0,
    );
  });

  testWidgets('bar hugs the bottom and leaves the body its height', (
    tester,
  ) async {
    await tester.pumpWidget(_app());
    await tester.pumpAndSettle();

    // Regression (TestFlight 2026-08-31): Center inside the
    // bottomNavigationBar expanded to the Scaffold's full bounded height, so
    // the nav claimed the whole screen — pill at mid-screen, and (via
    // extendBody rewriting the body's MediaQuery.padding.bottom) every tab
    // body SafeArea'd down to zero height.
    final surface = tester.getSize(find.byType(MaterialApp));
    final bar = tester.getRect(find.byType(PillNavBottom));
    expect(
      bar.height,
      lessThan(160),
      reason: 'nav bar must wrap the pill, not fill the screen',
    );
    expect(
      bar.bottom,
      surface.height,
      reason: 'nav bar must sit flush at the scaffold bottom',
    );

    // The branch body must keep real height: its content renders at the top.
    final content = tester.getRect(find.text('dash:0'));
    expect(content.height, greaterThan(0));
    expect(
      content.top,
      lessThan(surface.height / 4),
      reason: 'body content must not be padded off-screen',
    );
  });

  testWidgets('tab switch preserves branch state', (tester) async {
    await tester.pumpWidget(_app());
    await tester.pumpAndSettle();

    // Mutate dashboard state, hop to Nutrition and back: the count survives
    // because the indexed stack keeps the branch alive.
    await tester.tap(find.text('bump'));
    await tester.pump();
    expect(find.text('dash:1'), findsOneWidget);

    await tester.tap(find.bySemanticsLabel('Nutrition'));
    await tester.pumpAndSettle();
    expect(find.text('nutrition:0'), findsOneWidget);

    await tester.tap(find.bySemanticsLabel('Today'));
    await tester.pumpAndSettle();
    expect(find.text('dash:1'), findsOneWidget);
  });

  testWidgets('Log item pushes the feed full-screen over the shell', (
    tester,
  ) async {
    await tester.pumpWidget(_app());
    await tester.pumpAndSettle();

    await tester.tap(find.bySemanticsLabel('Log'));
    await tester.pumpAndSettle();

    expect(find.text('logging-page'), findsOneWidget);
    final pencil = find.byWidgetPredicate(
      (widget) => widget is TintedSvg && widget.svg == FilledTabs.pencilLine,
      skipOffstage: false,
    );
    expect(pencil, findsOneWidget);
    // Full-screen push: the shell (and its bar) sits covered beneath the
    // route — offstage, not on the logging screen.
    expect(find.byType(PillNavBottom), findsNothing);

    // Back returns to the tab the user left (the real screen's chevron
    // calls maybePop; the stub page has no chrome, so pop via the router).
    GoRouter.of(tester.element(find.text('logging-page'))).pop();
    await tester.pumpAndSettle();
    expect(pencil, findsNothing);
    expect(find.byIcon(LucideIcons.pencilLine300), findsOneWidget);
    expect(find.text('dash:0'), findsOneWidget);
    expect(find.byType(PillNavBottom), findsOneWidget);
  });

  testWidgets('a sheet opened from a branch screen paints above the pill nav', (
    tester,
  ) async {
    // Regression (TestFlight 2026-09-01): `showNhamSheet` pushed onto the
    // BRANCH navigator, which lives inside the shell Scaffold's `body` — so
    // the bottomNavigationBar, painted after the body, sat on top of the open
    // sheet. On Circle's create-group sheet the pill covered the CTA and a tap
    // on it switched tabs behind the sheet. `useRootNavigator: true` puts the
    // sheet's route above the whole shell instead.
    await tester.pumpWidget(_app());
    await tester.pumpAndSettle();

    await tester.tap(find.text('sheet'));
    await tester.pumpAndSettle();
    expect(find.text('sheet-body'), findsOneWidget);

    // Precondition: the sheet really does cover the nav. Without this the tap
    // assertion below could pass for the wrong reason.
    final navRect = tester.getRect(find.byType(PillNavBottom));
    final sheetRect = tester.getRect(find.byType(KalloSheetSurface));
    expect(
      sheetRect.overlaps(navRect),
      isTrue,
      reason: 'the sheet must overlap the nav for this to test anything',
    );

    // A tap where the covered pill sits must not reach it. (With the sheet on
    // top the tap lands on its barrier and dismisses it — either way the tab
    // must not change.)
    await tester.tap(find.bySemanticsLabel('Nutrition'), warnIfMissed: false);
    await tester.pumpAndSettle();
    expect(
      find.text('nutrition:0'),
      findsNothing,
      reason: 'the nav stole a tap through the open sheet',
    );
    expect(find.text('dash:0'), findsOneWidget);
  });

  testWidgets('the bar slides away with the keyboard rather than vanishing', (
    tester,
  ) async {
    // The slide + fade were dead: the child collapsed to SizedBox.shrink on
    // the same frame the offset started animating, so the bar disappeared
    // instantly and there was nothing left to move.
    await tester.pumpWidget(_app());
    await tester.pumpAndSettle();

    tester.view.viewInsets = const FakeViewPadding(bottom: 300);
    addTearDown(tester.view.resetViewInsets);
    await tester.pump();

    expect(
      find.bySemanticsLabel('Today'),
      findsOneWidget,
      reason: 'the bar must still be laid out for the slide to animate it',
    );
    expect(
      tester.widget<AnimatedSlide>(find.byType(AnimatedSlide)).offset,
      const Offset(0, 1),
    );
  });

  testWidgets('only the current destination uses a filled glyph', (
    tester,
  ) async {
    svg.cache.clear();
    FilledTabs.precache();
    await tester.pump();
    expect(svg.cache.count, 4);
    await tester.pumpWidget(_app());
    await tester.pumpAndSettle();

    Finder filled(String label) => find.descendant(
      of: find.bySemanticsLabel(label),
      matching: find.byType(TintedSvg),
    );
    expect(filled('Today'), findsOneWidget);
    expect(find.byIcon(LucideIcons.apple300), findsOneWidget);
    expect(find.byIcon(LucideIcons.pencilLine300), findsOneWidget);
    await tester.tap(find.bySemanticsLabel('Nutrition'));
    await tester.pumpAndSettle();
    expect(filled('Nutrition'), findsOneWidget);
    expect(find.byIcon(LucideIcons.house300), findsOneWidget);
    await tester.tap(find.bySemanticsLabel('Circle'));
    await tester.pumpAndSettle();
    expect(filled('Circle'), findsOneWidget);
    expect(find.byIcon(LucideIcons.apple300), findsOneWidget);
    expect(
      svg.cache.count,
      4,
      reason: 'The rail reused its four warmed glyphs',
    );
  });

  testWidgets('center "+" opens the Add menu', (tester) async {
    await tester.pumpWidget(_app());
    await tester.pumpAndSettle();

    await tester.tap(find.bySemanticsLabel('Add'));
    await tester.pumpAndSettle();

    IconData? icon(String label) =>
        tester.widget<ListRow>(find.widgetWithText(ListRow, label)).icon;
    expect(icon('Log a meal'), LucideIcons.pencilLine300);
    expect(icon('Log weight'), LucideIcons.gauge300);
  });
}
