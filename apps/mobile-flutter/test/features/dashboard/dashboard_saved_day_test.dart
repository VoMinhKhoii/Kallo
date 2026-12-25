import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/cupertino.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:kallo_mobile/features/dashboard/data/dashboard_providers.dart';
import 'package:kallo_mobile/features/dashboard/widgets/chrome/dashboard_header.dart';
import 'package:kallo_mobile/features/dashboard/widgets/chrome/week_strip.dart';
import 'package:kallo_mobile/features/dashboard/widgets/states/card_skeletons.dart';
import 'package:kallo_mobile/features/dashboard/widgets/states/dashboard_refresh_notice.dart';
import 'package:kallo_mobile/features/dashboard/widgets/states/section_state.dart';
import 'package:kallo_mobile/models/http/api_error.dart';
import 'package:kallo_mobile/models/profile/heatmap.dart';
import 'package:kallo_mobile/shared/widgets/feedback/adjacent_retry.dart';
import 'package:kallo_mobile/shared/widgets/surface/kallo_button.dart';

import 'dashboard_load_test_support.dart';

final _offline = ApiError('OFFLINE', 503, false, 'offline');

void main() {
  setUpAll(initializeDashboardTests);

  final notice = find.byType(DashboardRefreshNotice);
  AdjacentRetry retry(WidgetTester tester) =>
      tester.widget<AdjacentRetry>(find.byType(AdjacentRetry));

  void expectSavedDay() {
    expect(find.text('Bánh mì'), findsOneWidget);
    expect(find.text('66.6'), findsOneWidget);
    expect(find.byType(WeekStrip), findsOneWidget);
    expect(find.text(tr('dashboard.progressLoadError')), findsNothing);
    expect(find.text(tr('dashboard.heatmapLoadError')), findsNothing);
    expect(find.byType(SectionState), findsNothing);
    expect(find.byType(TodayCardSkeleton), findsNothing);
  }

  testWidgets('a failed refresh keeps every saved section and one notice', (
    tester,
  ) async {
    final h = DashboardHarness(tester)..saveDay('Bánh mì');
    await h.start();
    expectSavedDay();
    expect(notice, findsNothing);

    await h.fail(0, _offline);
    expectSavedDay();
    expect(notice, findsOneWidget);
    expect(retry(tester).message, 'Couldn’t refresh today.');
    expect(h.api.reads, hasLength(1));

    final header = tester.getRect(find.byType(DashboardHeader));
    final line = tester.getRect(notice);
    expect(line.top, header.bottom);
    expect(
      tester.getRect(find.byType(WeekStrip)).top,
      greaterThanOrEqualTo(line.bottom),
    );
  });

  testWidgets('a stalled refresh says so at 15 seconds', (tester) async {
    final h = DashboardHarness(tester)..saveDay('Bánh mì');
    await h.start();
    await tester.pump(const Duration(seconds: 13));
    expect(notice, findsNothing);
    await tester.pump(const Duration(seconds: 2));
    await h.settle();
    expectSavedDay();
    expect(notice, findsOneWidget);

    await h.answer(0, bundleJson('Late', releasedInvites: true));
    expectSavedDay();
    expect(notice, findsOneWidget);
    expect(h.cache.writes, isEmpty);
  });

  testWidgets('a double tap refreshes once, keeps the day and clears', (
    tester,
  ) async {
    final h = DashboardHarness(tester)..saveDay('Bánh mì');
    await h.start();
    await h.fail(0, _offline);

    await tester.tap(find.byType(AdjacentRetry));
    await tester.tap(find.byType(AdjacentRetry));
    await h.settle();
    expect(h.api.reads, hasLength(2));
    expectSavedDay();
    expect(notice, findsOneWidget);
    expect(retry(tester).busy, isTrue);
    expect(
      find.descendant(
        of: notice,
        matching: find.byType(CupertinoActivityIndicator),
      ),
      findsOneWidget,
    );

    await h.answer(1, bundleJson('Phở bò', weight: 71.2));
    expect(notice, findsNothing);
    expect(find.text('Phở bò'), findsOneWidget);
    expect(find.text('Bánh mì'), findsNothing);
    expect(find.text('71.2'), findsOneWidget);
    expect(h.cache.writes, [ownerId]);
  });

  testWidgets('a retry that fails again leaves the day and the notice', (
    tester,
  ) async {
    final h = DashboardHarness(tester)..saveDay('Bánh mì');
    await h.start();
    await h.fail(0, _offline);
    await tester.tap(find.byType(AdjacentRetry));
    await h.settle();
    await h.fail(1, _offline);
    expectSavedDay();
    expect(retry(tester).busy, isFalse);
  });

  testWidgets('a pull still refreshes the saved day', (tester) async {
    final h = DashboardHarness(tester)..saveDay('Bánh mì');
    await h.start();
    await h.fail(0, _offline);

    await tester.drag(find.byType(WeekStrip), const Offset(0, 400));
    await h.settle();
    expect(h.api.loads, hasLength(2));
    expectSavedDay();
    await h.answer(1, bundleJson('Phở bò'));
    expect(notice, findsNothing);
    expect(find.text('Phở bò'), findsOneWidget);
  });

  testWidgets('a refresh that fails after a fetched day stays quiet', (
    tester,
  ) async {
    final h = DashboardHarness(tester)..saveDay('Bánh mì');
    await h.start();
    await h.answer(0, bundleJson('Phở bò'));
    h.container.invalidate(dashboardBundleProvider(h.argsFor(ownerId)));
    await h.settle();
    await h.fail(1, _offline);
    expect(find.text('Phở bò'), findsOneWidget);
    expect(notice, findsNothing);
  });

  for (final status in [401, 403]) {
    testWidgets('a $status drops the saved day for good', (tester) async {
      final h = DashboardHarness(tester)..saveDay('Bánh mì');
      await h.start();
      await h.fail(0, ApiError('REFUSED', status, false, 'refused'));
      expect(find.text('Bánh mì'), findsNothing);
      expect(notice, findsNothing);
      expect(find.byType(SectionState), findsOneWidget);
      expect(h.cache.saved, isNull);

      await tester.tap(find.byType(KalloButton));
      await h.settle();
      expect(find.text('Bánh mì'), findsNothing);
      await h.fail(1, _offline);
      expect(find.text('Bánh mì'), findsNothing);
      expect(notice, findsNothing);
      expect(find.byType(SectionState), findsOneWidget);

      await tester.tap(find.byType(KalloButton));
      await h.settle();
      await h.answer(2, bundleJson('Phở bò'));
      expect(find.text('Phở bò'), findsOneWidget);
    });
  }

  testWidgets('switching account mid-refresh shows none of the last one', (
    tester,
  ) async {
    final h = DashboardHarness(tester)..saveDay('Bánh mì');
    await h.start();
    await h.fail(0, _offline);
    await tester.tap(find.byType(AdjacentRetry));
    await h.settle();

    h.container.read(h.session.notifier).state = sessionFor(otherId);
    await h.settle();
    expect(find.text('Bánh mì'), findsNothing);
    expect(notice, findsNothing);
    expect(find.byType(DashboardSkeleton), findsOneWidget);

    await h.answer(1, bundleJson('Late', releasedInvites: true));
    expect(find.text('Late'), findsNothing);
    expect(h.cache.writes, isEmpty);

    await h.answer(2, bundleJson('Cơm tấm'));
    expect(find.text('Cơm tấm'), findsOneWidget);
    expect(h.cache.writes, [otherId]);
  });

  testWidgets('a retry from a new time zone drops the old zone’s day', (
    tester,
  ) async {
    final h = DashboardHarness(tester)..saveDay('Bánh mì');
    await h.start();
    await h.fail(0, _offline);
    h.timezoneOffset = 0;
    await tester.tap(find.byType(AdjacentRetry));
    await h.settle();
    await h.fail(1, _offline);
    expect(find.text('Bánh mì'), findsNothing);
    expect(find.byType(SectionState), findsOneWidget);
  });

  testWidgets('a wide window retries the year it could not read', (
    tester,
  ) async {
    final h = DashboardHarness(tester)..saveDay('Bánh mì');
    await h.start();
    h.container.read(heatmapRangeProvider.notifier).state = HeatmapRange.year;
    await h.settle();
    expect(h.api.reads, hasLength(2));
    await h.fail(0, _offline);
    h.api.reads.last.reply.completeError(_offline);
    await h.settle();
    expectSavedDay();

    await tester.tap(find.byType(AdjacentRetry));
    await h.settle();
    expect(h.api.loads, hasLength(2));
    expect(h.api.reads, hasLength(4));
    expectSavedDay();
  });

  testWidgets('Vietnamese at large text fits a small phone', (tester) async {
    tester.view.physicalSize = const Size(320, 568);
    tester.view.devicePixelRatio = 1;
    tester.platformDispatcher.textScaleFactorTestValue = 1.3;
    addTearDown(tester.view.reset);
    addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
    final h = DashboardHarness(tester)..saveDay('Bánh mì');
    await h.start(locale: const Locale('vi'));
    await h.fail(0, _offline);
    expect(retry(tester).message, 'Chưa thể cập nhật dữ liệu hôm nay.');
    expect(tester.getSize(notice).height, greaterThanOrEqualTo(44));
    expect(tester.takeException(), isNull);
  });
}
