import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:kallo_mobile/features/circle/logic/circle_thread_route.dart';
import 'package:kallo_mobile/features/circle/screens/circle_manage_screen.dart';
import 'package:kallo_mobile/features/circle/screens/circle_screen.dart';
import 'package:kallo_mobile/features/circle/screens/circle_thread_screen.dart';
import 'package:kallo_mobile/features/circle/widgets/thread/thread_composer.dart';
import 'package:kallo_mobile/features/circle/widgets/thread/thread_capsule_shadow.dart';
import 'package:kallo_mobile/shell/nav/over_shell/over_shell_marks.dart';
import 'package:kallo_mobile/shell/nav/pill_nav_surface.dart';
import 'package:kallo_mobile/features/circle/widgets/thread/reply_pill.dart';
import 'package:kallo_mobile/features/settings/widgets/chrome/settings_step_page.dart';
import 'package:kallo_mobile/features/settings/screens/steps/goal_pace_page.dart';
import 'package:kallo_mobile/features/settings/screens/account_delete_screen.dart';
import 'package:kallo_mobile/features/settings/widgets/chrome/settings_navigator.dart';
import 'package:kallo_mobile/shared/widgets/panes/detail_pane.dart';
import 'package:kallo_mobile/shared/widgets/form/save_dock.dart';
import 'package:kallo_mobile/shared/widgets/list/list_row.dart';
import 'package:kallo_icons/kallo_icons.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import 'harness/pose_harness.dart';
import 'harness/poses.dart';
import 'harness/fixtures.dart';
import 'harness/fixture_api.dart';

void main() {
  setUpAll(initializePoseHarness);

  // Beside the column Settings stands over the tab it was opened from without
  // blocking it, so that tab leaves the semantics tree while Settings is up,
  // and the shell's capsule stays reachable through every page Settings opens.
  testWidgets(
    'Settings hides the covered tab from semantics beside the column',
    (tester) async {
      final handle = tester.ensureSemantics();
      final dispose = await bootPose(tester, outerPortrait, '/settings');
      int nodes(Pattern label) =>
          find.semantics.byLabel(label).evaluate().length;
      expect(pageOverShell.value, isTrue);
      expect(
        find.ancestor(
          of: find.byType(StatefulNavigationShell),
          matching: find.byWidgetPredicate(
            (widget) => widget is ExcludeSemantics && widget.excluding,
          ),
        ),
        findsOneWidget,
      );
      expect(nodes('Nutrition'), 1);
      expect(nodes(RegExp('Body metrics')), 1);
      await tester.tap(find.text('Goal & pace').first);
      await settlePose(tester);
      // The page covers the list in one column; the capsule is still there.
      expect(nodes(RegExp('Body metrics')), 0);
      expect(nodes('Nutrition'), 1);
      handle.dispose();
      await dispose();
    },
  );

  // Unfolding opens the newest thread beside the feed, but not over a page
  // pushed inside the tab (Edit circle): it waits until that page leaves.
  testWidgets(
    'unfolding does not open a thread over a page covering the feed',
    (tester) async {
      final dispose = await bootPose(tester, outerPortrait, '/circle');
      final branch = Navigator.of(tester.element(find.byType(CircleScreen)));
      branch.push(
        MaterialPageRoute<void>(
          builder: (_) => const ColoredBox(color: Color(0xFFFFFFFF)),
        ),
      );
      await settlePose(tester);
      resize(tester, innerLandscape);
      await settlePose(tester);
      expect(find.byType(CircleThreadScreen), findsNothing);
      branch.pop();
      await settlePose(tester);
      expect(find.byType(CircleThreadScreen), findsOneWidget);
      expect(tester.takeException(), isNull);
      await dispose();
    },
  );

  // Nor under a sheet or a dialog over the whole shell: it waits for that to
  // close too.
  testWidgets('unfolding does not open a thread over a dialog on the shell', (
    tester,
  ) async {
    final dispose = await bootPose(tester, outerPortrait, '/circle');
    final feed = tester.element(find.byType(CircleScreen));
    showDialog<void>(
      context: feed,
      useRootNavigator: true,
      builder: (_) => const SizedBox(width: 10, height: 10),
    );
    await settlePose(tester);
    resize(tester, innerLandscape);
    await settlePose(tester);
    expect(find.byType(CircleThreadScreen), findsNothing);
    Navigator.of(feed, rootNavigator: true).pop();
    await settlePose(tester);
    expect(find.byType(CircleThreadScreen), findsOneWidget);
    expect(tester.takeException(), isNull);
    await dispose();
  });

  // A thread is a transparent route. In one column it covers the feed, which
  // then has to leave the semantics tree; beside the feed it covers nothing.
  // "Today" labels one tab and one day in the feed.
  for (final (pose, today) in [
    (phone, 0),
    (innerPortrait, 0),
    (outerPortrait, 1),
    (innerLandscape, 2),
  ]) {
    testWidgets('an open thread leaves the screen reader what is in view at '
        '${pose.name}', (tester) async {
      final handle = tester.ensureSemantics();
      final dispose = await bootPose(tester, pose, '/circle/thread-detail');
      expect(find.semantics.byLabel('Replies').evaluate(), hasLength(1));
      expect(find.semantics.byLabel('Today').evaluate(), hasLength(today));
      handle.dispose();
      await dispose();
    });
  }

  testWidgets('Circle retains feed offset and reply draft through both folds', (
    tester,
  ) async {
    final f = PoseFixtures();
    final api = fixtureApi(f);
    final handler = api.handler;
    api.handler =
        (request) =>
            Uri.parse(request.path).path == '/api/v1/groups/friends/feed'
                ? {
                  'entries': [
                    for (var i = 0; i < 12; i++)
                      <String, dynamic>{
                        ...f.posts[i % 3],
                        'meal': <String, dynamic>{
                          ...f.posts[i % 3]['meal'] as Map<String, dynamic>,
                          'shareId': 'friend-share-$i',
                        },
                      },
                  ],
                  'nextCursor': null,
                }
                : handler(request);
    final dispose = await bootPose(
      tester,
      innerLandscape,
      '/circle',
      apiOverride: api,
    );
    // The thread pane opens on the newest post.
    expect(
      tester
          .widget<CircleThreadScreen>(find.byType(CircleThreadScreen))
          .shareId,
      'friend-share-0',
    );
    final feedScroll = tester.state<ScrollableState>(
      find
          .descendant(
            of: find.byType(CircleScreen),
            matching: find.byType(Scrollable),
          )
          .first,
    );
    feedScroll.position.jumpTo(80);
    await tester.pump();
    final offset = feedScroll.position.pixels;
    final context = tester.element(find.byType(CircleScreen));
    openCircleThread(context, shareId: 'friend-share-0', compose: true);
    await settlePose(tester);
    final thread = tester.state(find.byType(CircleThreadScreen));
    final composer = tester.state(find.byType(ThreadComposer));
    final rect = tester.getRect(find.byType(ReplyPill));
    expect(rect.left, 495.5);
    expect(rect.right, 863);
    expect(find.byIcon(LucideIcons.chevronLeft300), findsNothing);
    await tester.enterText(
      find.byType(EditableText).last,
      'A reply kept through a fold',
    );
    openCircleThread(context, shareId: 'friend-share-0', compose: true);
    await settlePose(tester);
    expect(tester.state(find.byType(ThreadComposer)), same(composer));
    for (final pose in [outerPortrait, innerLandscape, outerPortrait]) {
      resize(tester, pose);
      await settlePose(tester);
      expect(tester.state(find.byType(CircleThreadScreen)), same(thread));
      expect(tester.state(find.byType(ThreadComposer)), same(composer));
      expect(find.text('A reply kept through a fold'), findsOneWidget);
    }
    GoRouter.of(tester.element(find.byType(CircleThreadScreen))).pop();
    await settlePose(tester);
    expect(feedScroll.mounted, isTrue);
    expect(feedScroll.position.pixels, offset);
    await dispose();
  });

  for (final pose in [phone, innerLandscape]) {
    testWidgets('Groups covers the shell and opens the feed on ${pose.name}', (
      tester,
    ) async {
      final api = fixtureApi(PoseFixtures());
      final handle = api.handler;
      api.handler =
          (request) => switch (Uri.parse(request.path).path) {
            '/api/v1/chat-groups' => {
              'groups': [
                {
                  'id': 'walk',
                  'kind': 'group',
                  'title': 'Walking',
                  'updatedAt': '2026-07-18T00:00:00Z',
                  'unread': false,
                },
              ],
            },
            '/api/v1/chat-groups/walk' => {
              'group': {
                'id': 'walk',
                'kind': 'group',
                'myRole': 'member',
                'name': 'Walking',
                'members': <dynamic>[],
              },
            },
            '/api/v1/chat-groups/walk/feed' => {
              'entries': <dynamic>[],
              'nextCursor': null,
            },
            _ => handle(request),
          };
      final dispose = await bootPose(tester, pose, '/circle', apiOverride: api);
      if (pose == innerLandscape) {
        expect(find.byType(CircleThreadScreen), findsOneWidget);
      }
      await tester.tap(find.text('Groups (1)'));
      await settlePose(tester);
      expect(find.byType(CircleManageScreen), findsOneWidget);
      expect(find.byType(PillNavSurface).hitTestable(), findsNothing);
      expect(find.byType(CircleThreadScreen), findsNothing);
      final action = find.text('Open group');
      expect(action.hitTestable(), findsOneWidget);
      await tester.tap(action);
      await settlePose(tester);
      expect(find.byType(CircleManageScreen), findsNothing);
      expect(find.byType(CircleThreadScreen), findsNothing);
      expect(
        find.text('Nothing has been shared in Walking yet.'),
        findsOneWidget,
      );
      await dispose();
    });
  }

  testWidgets('picking another post swaps the thread beside the feed', (
    tester,
  ) async {
    final dispose = await bootPose(tester, innerLandscape, '/circle');
    final context = tester.element(find.byType(CircleScreen));
    for (final id in ['friend-share-0', 'friend-share-1', 'friend-share-0']) {
      openCircleThread(context, shareId: id);
      await settlePose(tester);
      expect(
        find.byType(CircleThreadScreen, skipOffstage: false),
        findsOneWidget,
        reason: 'one detail at a time after opening $id',
      );
      expect(
        tester
            .widget<CircleThreadScreen>(find.byType(CircleThreadScreen))
            .shareId,
        id,
      );
    }
    // One step back from any number of picks is the feed with its newest
    // post open again.
    GoRouter.of(tester.element(find.byType(CircleThreadScreen))).pop();
    await settlePose(tester);
    expect(
      find.byType(CircleThreadScreen, skipOffstage: false),
      findsOneWidget,
    );
    expect(
      tester
          .widget<CircleThreadScreen>(find.byType(CircleThreadScreen))
          .shareId,
      'friend-share-0',
    );
    await dispose();
  });

  // The thread beside the feed is painted above the tab capsule, so it covers
  // the part of the capsule's shadow that reaches into its pane.
  testWidgets('a thread beside the feed redraws the capsule shadow it covers', (
    tester,
  ) async {
    final echo = find.descendant(
      of: find.byType(ThreadCapsuleShadow),
      matching: find.byType(CompositedTransformFollower),
    );
    final dispose = await bootPose(
      tester,
      innerLandscape,
      '/circle/thread-detail',
    );
    expect(echo, findsOneWidget);
    expect(
      tester.widget<CompositedTransformFollower>(echo).link,
      navColumnCapsuleLink,
    );
    expect(navColumnCapsuleLink.leaderSize?.width, 56);

    // In one column beside a control column the thread leaves the column to
    // the capsule, and redraws its shadow there too.
    resize(tester, outerPortrait);
    await settlePose(tester);
    expect(echo, findsOneWidget);

    // Where the window has no column, the thread covers the capsule as well.
    resize(tester, phone);
    await settlePose(tester);
    expect(find.byType(ThreadCapsuleShadow), findsOneWidget);
    expect(echo, findsNothing);
    await dispose();
  });

  testWidgets('Settings keeps dirty Body metrics in its nested stack', (
    tester,
  ) async {
    final dispose = await bootPose(tester, innerLandscape, '/settings');
    final step = tester.state(find.byType(SettingsStepPage));
    final selected = tester
        .widgetList<ListRow>(find.byType(ListRow))
        .where((row) => row.selected);
    expect(selected.single.label, 'Body metrics');
    expect(
      find.byIcon(LucideIcons.chevronLeft300).hitTestable(),
      findsOneWidget,
    );
    final field = find.byType(EditableText).first;
    await tester.enterText(field, '70');
    await settlePose(tester);
    expect(tester.widget<SaveDock>(find.byType(SaveDock)).visible, isTrue);
    for (final pose in [outerPortrait, innerLandscape, outerPortrait]) {
      resize(tester, pose);
      await settlePose(tester);
      expect(tester.state(find.byType(SettingsStepPage)), same(step));
      expect(
        find.descendant(
          of: find.byType(SettingsStepPage),
          matching: find.text('70'),
        ),
        findsOneWidget,
      );
      expect(tester.widget<SaveDock>(find.byType(SaveDock)).visible, isTrue);
    }
    await dispose();
  });

  testWidgets('wide Settings list remains interactive beside routed details', (
    tester,
  ) async {
    final dispose = await bootPose(tester, innerLandscape, '/settings');
    final row = find.byWidgetPredicate(
      (w) => w is ListRow && w.label == 'Goal & pace',
    );
    await tester.ensureVisible(row);
    await tester.tap(row);
    await settlePose(tester);
    expect(find.byType(GoalPacePage), findsOneWidget);
    expect(tester.widget<ListRow>(row).selected, isTrue);
    expect(
      find.descendant(of: row, matching: find.byIcon(FilledIcons.target)),
      findsOneWidget,
    );
    expect(
      find.descendant(of: row, matching: find.byIcon(LucideIcons.target300)),
      findsNothing,
    );
    final context = tester.element(find.byType(GoalPacePage));
    pushSettingsPage(context, const AccountDeleteScreen());
    await settlePose(tester);
    expect(
      find.descendant(
        of: find.byType(DetailPane),
        matching: find.byType(AccountDeleteScreen),
      ),
      findsOneWidget,
    );
    expect(tester.getRect(find.byType(AccountDeleteScreen)).left, 495.5);
    await dispose();
  });
}
