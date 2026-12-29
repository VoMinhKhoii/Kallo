import 'dart:io';

import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:kallo_mobile/features/circle/data/circle_providers.dart';
import 'package:kallo_mobile/features/dashboard/data/dashboard_providers.dart';
import 'package:kallo_mobile/features/dashboard/widgets/states/card_skeletons.dart';
import 'package:kallo_mobile/features/dashboard/widgets/states/dashboard_refresh_notice.dart';
import 'package:kallo_mobile/features/dashboard/widgets/states/section_state.dart';
import 'package:kallo_mobile/models/http/api_error.dart';
import 'package:kallo_mobile/shared/widgets/surface/kallo_button.dart';
import 'package:kallo_mobile/shell/header/profile_avatar_button.dart';

import 'dashboard_load_test_support.dart';

final _offline = ApiError('OFFLINE', 503, false, 'offline');

void main() {
  setUpAll(initializeDashboardTests);

  KalloButton button(WidgetTester tester) =>
      tester.widget<KalloButton>(find.byType(KalloButton));

  testWidgets('a stuck first load offers a retry after 15 seconds', (
    tester,
  ) async {
    final h = DashboardHarness(tester);
    await h.start();
    await tester.pump(const Duration(seconds: 14));
    expect(find.byType(DashboardSkeleton), findsOneWidget);
    expect(find.byType(SectionState), findsNothing);

    await tester.pump(const Duration(seconds: 1));
    await h.settle();
    expect(find.byType(DashboardSkeleton), findsNothing);
    expect(find.byType(SectionState), findsOneWidget);
    expect(find.byType(DashboardRefreshNotice), findsNothing);
    expect(find.byType(ProfileAvatarButton), findsOneWidget);
    expect(button(tester).variant, KalloButtonVariant.cta);
    expect(button(tester).loading, isFalse);

    await tester.pump(const Duration(minutes: 5));
    expect(h.api.loads, hasLength(1));
  });

  testWidgets('retry clears the floating navigation on a short phone', (
    tester,
  ) async {
    tester.view.devicePixelRatio = 1;
    tester.view.physicalSize = const Size(320, 568);
    tester.view.padding = const FakeViewPadding(top: 20, bottom: 96);
    addTearDown(tester.view.reset);
    final h = DashboardHarness(tester);
    await h.start(locale: const Locale('vi'));
    await h.passDeadline();
    final retry = find.byType(KalloButton);
    expect(retry.hitTestable(), findsOneWidget);
    expect(tester.getBottomLeft(retry).dy, lessThanOrEqualTo(568 - 96));
    await tester.tap(retry);
    await tester.pump();
    expect(h.api.loads, hasLength(2));
    await h.fail(1, _offline);
  });

  testWidgets('a double tap starts one load that stays busy in place', (
    tester,
  ) async {
    final h = DashboardHarness(tester);
    await h.start();
    await h.passDeadline();

    await tester.tap(find.byType(KalloButton));
    await tester.tap(find.byType(KalloButton));
    await h.settle();
    expect(h.api.loads, hasLength(2));
    expect(find.byType(SectionState), findsOneWidget);
    expect(find.byType(DashboardSkeleton), findsNothing);
    expect(button(tester).loading, isTrue);

    await h.answer(1, bundleJson('Phở bò'));
    expect(find.byType(SectionState), findsNothing);
    expect(find.text('Phở bò'), findsOneWidget);
    expect(find.byType(DashboardRefreshNotice), findsNothing);
  });

  testWidgets('a retry that also hangs gets its own 15 seconds', (
    tester,
  ) async {
    final h = DashboardHarness(tester);
    await h.start();
    await h.passDeadline();
    await tester.tap(find.byType(KalloButton));
    await h.settle();
    await tester.pump(const Duration(seconds: 13));
    expect(button(tester).loading, isTrue);
    await tester.pump(const Duration(seconds: 2));
    await h.settle();
    expect(button(tester).loading, isFalse);
    expect(h.api.loads, hasLength(2));
  });

  testWidgets('an answer after the deadline changes nothing', (tester) async {
    final h = DashboardHarness(tester);
    await h.start();
    await h.passDeadline();
    await h.answer(0, bundleJson('Late', releasedInvites: true));
    expect(find.byType(SectionState), findsOneWidget);
    expect(find.text('Late'), findsNothing);
    expect(h.cache.writes, isEmpty);

    await tester.tap(find.byType(KalloButton));
    await h.settle();
    await h.answer(1, bundleJson('Phở bò'));
    expect(find.text('Phở bò'), findsOneWidget);
    expect(h.cache.writes, [ownerId]);
  });

  testWidgets('the old answer cannot beat the retry it was replaced by', (
    tester,
  ) async {
    final h = DashboardHarness(tester);
    await h.start();
    await h.passDeadline();
    await tester.tap(find.byType(KalloButton));
    await h.settle();

    await h.answer(0, bundleJson('Late'));
    expect(button(tester).loading, isTrue);
    expect(find.text('Late'), findsNothing);
    expect(h.cache.writes, isEmpty);

    await h.answer(1, bundleJson('Phở bò'));
    expect(find.text('Phở bò'), findsOneWidget);
    expect(h.cache.saved!.json['day'], bundleJson('Phở bò')['day']);
  });

  testWidgets('automatic retries share one deadline and then stop', (
    tester,
  ) async {
    final h = DashboardHarness(tester);
    await h.start();
    await tester.pump(const Duration(seconds: 6));
    await h.fail(0, const SocketException('offline'));
    await tester.pump(const Duration(seconds: 6));
    await h.fail(1, const SocketException('offline'));
    expect(h.api.loads, hasLength(3));
    expect(find.byType(DashboardSkeleton), findsOneWidget);

    await tester.pump(const Duration(seconds: 2));
    await h.settle();
    expect(find.byType(SectionState), findsOneWidget);

    await h.fail(2, const SocketException('offline'));
    expect(h.api.loads, hasLength(3));
  });

  testWidgets('a load abandoned mid-retry sends no more requests', (
    tester,
  ) async {
    final h = DashboardHarness(tester);
    await h.start();
    await h.passDeadline();
    await h.fail(0, const SocketException('offline'));
    expect(h.api.loads, hasLength(1));
  });

  testWidgets('a plain failure shows the same retry without waiting', (
    tester,
  ) async {
    final h = DashboardHarness(tester);
    await h.start();
    await h.fail(0, _offline);
    expect(find.byType(SectionState), findsOneWidget);
    expect(find.text(tr('dashboard.retry')), findsOneWidget);
  });

  testWidgets('invites refresh only for the load on screen', (tester) async {
    final h = DashboardHarness(tester);
    await h.start();
    final invites = h.container.listen(mealShareInvitesProvider, (_, _) {});
    addTearDown(invites.close);
    await h.settle();
    expect(h.inviteReads, 1);

    await h.passDeadline();
    await h.answer(0, bundleJson('Late', releasedInvites: true));
    expect(h.inviteReads, 1);

    await tester.tap(find.byType(KalloButton));
    await h.settle();
    await h.answer(1, bundleJson('Phở bò', releasedInvites: true));
    expect(h.inviteReads, 2);
  });

  for (final (name, day) in [
    ('another day', (userId: ownerId, date: '2020-01-01', tz: -420)),
    ('another account', (userId: otherId, date: null, tz: -420)),
    ('another time zone', (userId: ownerId, date: null, tz: 0)),
  ]) {
    testWidgets('a copy saved for $name is never shown', (tester) async {
      final h = DashboardHarness(tester)
        ..saveDay('Bánh mì', userId: day.userId, date: day.date, tz: day.tz);
      await h.start();
      expect(find.byType(DashboardSkeleton), findsOneWidget);
      await h.passDeadline();
      expect(find.text('Bánh mì'), findsNothing);
      expect(find.byType(SectionState), findsOneWidget);
      expect(
        h.container.read(dashboardViewProvider(h.argsFor(ownerId))).bundle,
        isNull,
      );
    });
  }
}
