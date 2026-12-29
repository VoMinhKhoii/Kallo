import 'dart:async';

import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/cupertino.dart' show CupertinoActivityIndicator;
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:kallo_mobile/features/circle/data/circle_providers.dart';
import 'package:kallo_mobile/features/dashboard/widgets/chrome/week_day_cell.dart';
import 'package:kallo_mobile/features/dashboard/widgets/states/profile_pending_home.dart';
import 'package:kallo_mobile/features/dashboard/widgets/today/today_dials.dart';
import 'package:kallo_mobile/features/onboarding/providers/onboarding_providers.dart';
import 'package:kallo_mobile/models/social/circle.dart';
import 'package:kallo_mobile/services/auth/session_provider.dart';
import 'package:kallo_mobile/services/http/api_client.dart';
import 'package:kallo_mobile/shared/logic/display_format.dart';
import 'package:kallo_mobile/shared/widgets/brand/kallo_wordmark.dart';
import 'package:kallo_mobile/shared/widgets/feedback/adjacent_retry.dart';
import 'package:kallo_mobile/shared/widgets/gauge/rounded_gauge_arc.dart';
import 'package:kallo_mobile/shell/header/profile_avatar_button.dart';

import '../../../app_fonts.dart';
import '../../../l10n_test_loader.dart';
import '../../../shell/poses/harness/poses.dart';
import '../../circle/circle_feed_test_support.dart';

const _small = Pose('small', Size(320, 568), EdgeInsets.only(top: 20));

void _window(WidgetTester tester, Pose pose) {
  final padding = FakeViewPadding(
    left: pose.padding.left,
    top: pose.padding.top,
    right: pose.padding.right,
    bottom: pose.padding.bottom,
  );
  tester.view
    ..devicePixelRatio = 1
    ..physicalSize = pose.size
    ..padding = padding
    ..viewPadding = padding;
  addTearDown(tester.view.reset);
}

Future<FakeApiClient> _pump(
  WidgetTester tester, {
  Pose pose = phone,
  bool showError = false,
  bool busy = false,
  VoidCallback? onRetry,
  double textScale = 1,
  Locale locale = const Locale('en'),
}) async {
  _window(tester, pose);
  final api = FakeApiClient((_) => Completer<Object?>().future);
  await tester.pumpWidget(
    ProviderScope(
      overrides: [
        apiClientProvider.overrideWithValue(api),
        currentSessionProvider.overrideWithValue(null),
        onboardingResumeProvider.overrideWithValue(false),
        myCircleProfileProvider.overrideWith(
          (_) => Completer<CircleProfile>().future,
        ),
      ],
      child: EasyLocalization(
        key: ValueKey(locale),
        supportedLocales: const [Locale('en'), Locale('vi')],
        startLocale: locale,
        saveLocale: false,
        path: 'assets/l10n',
        fallbackLocale: const Locale('en'),
        assetLoader: const FsL10nLoader(),
        child: Builder(
          builder:
              (context) => MaterialApp(
                localizationsDelegates: context.localizationDelegates,
                supportedLocales: context.supportedLocales,
                locale: context.locale,
                builder:
                    (context, page) => MediaQuery.withClampedTextScaling(
                      minScaleFactor: textScale,
                      maxScaleFactor: textScale,
                      child: page!,
                    ),
                home: ProfilePendingHome(
                  showError: showError,
                  busy: busy,
                  onRetry: onRetry ?? () {},
                ),
              ),
        ),
      ),
    ),
  );
  await tester.pump();
  await tester.pump(const Duration(seconds: 2));
  return api;
}

Iterable<String> _texts(WidgetTester tester, Finder root) => tester
    .widgetList<Text>(find.descendant(of: root, matching: find.byType(Text)))
    .map((text) => text.data ?? '');

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpL10nBinding();
  setUpAll(loadAppFonts);

  testWidgets('every unknown reading is a dash and no figure is invented', (
    tester,
  ) async {
    final api = await _pump(tester);

    expect(find.byType(KalloWordmark), findsOneWidget);
    expect(find.byType(ProfileAvatarButton), findsOneWidget);
    expect(find.text('Today'), findsOneWidget);
    expect(_texts(tester, find.byType(TodayDials)), [
      '—',
      'Kcal',
      '—/—',
      'PROTEIN',
      '—',
      '/—',
      'CARBS',
      '—',
      '/—',
      'FAT',
      '—',
      '/—',
    ]);
    final arcs = tester.widgetList<RoundedGaugeArc>(
      find.byType(RoundedGaugeArc),
    );
    expect(arcs.map((arc) => arc.progress), [0, 0, 0, 0]);
    expect(find.byType(AdjacentRetry), findsNothing);
    expect(find.byType(CupertinoActivityIndicator), findsNothing);
    expect(api.requests, isEmpty);
  });

  testWidgets('the week shows the real dates and offers none of them', (
    tester,
  ) async {
    final semantics = tester.ensureSemantics();
    await _pump(tester);

    final cells = tester.widgetList<WeekDayCell>(find.byType(WeekDayCell));
    expect(cells, hasLength(7));
    expect(
      cells.singleWhere((cell) => cell.isSelected).date,
      todayDateString(),
    );
    expect(cells.every((cell) => cell.cell == null), isTrue);
    final today = find.descendant(
      of: find.byWidget(cells.singleWhere((cell) => cell.isToday)),
      matching: find.byType(Text),
    );
    expect(today.first.hitTestable(), findsNothing);
    expect(
      tester.getSemantics(today.first),
      isNot(isSemantics(hasTapAction: true)),
    );
    semantics.dispose();
  });

  testWidgets('the error sits under the header on the wordmark edge', (
    tester,
  ) async {
    var taps = 0;
    await _pump(tester, showError: true, onRetry: () => taps++);

    final retry = tester.getRect(find.byType(AdjacentRetry));
    final wordmark = tester.getRect(find.byType(KalloWordmark));
    expect(retry.left, 12);
    expect(wordmark.left, 12);
    expect(retry.top, greaterThanOrEqualTo(wordmark.bottom));
    expect(
      retry.bottom,
      lessThanOrEqualTo(tester.getRect(find.byType(WeekDayCell).first).top),
    );
    expect(
      find.textContaining('Couldn’t load your profile.', findRichText: true),
      findsWidgets,
    );
    await tester.tap(find.text('Try again'));
    expect(taps, 1);
  });

  testWidgets('a retry spins in place, ignores taps and holds the dials', (
    tester,
  ) async {
    var taps = 0;
    await _pump(tester, showError: true, onRetry: () => taps++);
    final dials = tester.getRect(find.byType(TodayDials));
    final arc = tester.state(find.byType(RoundedGaugeArc).first);

    await _pump(tester, showError: true, busy: true, onRetry: () => taps++);
    expect(find.byType(CupertinoActivityIndicator), findsOneWidget);
    expect(tester.getRect(find.byType(TodayDials)), dials);
    await tester.tap(find.byType(AdjacentRetry));
    expect(taps, 0);

    await _pump(tester);
    expect(find.byType(AdjacentRetry), findsNothing);
    expect(tester.state(find.byType(RoundedGaugeArc).first), same(arc));
  });

  testWidgets('Vietnamese uses its own message and action', (tester) async {
    await _pump(tester, showError: true, locale: const Locale('vi'));
    expect(
      find.textContaining('Chưa thể tải hồ sơ.', findRichText: true),
      findsWidgets,
    );
    expect(find.text('Thử lại'), findsOneWidget);
    expect(find.text('Hôm nay'), findsOneWidget);
  });

  for (final pose in [_small, ...poses, innerLandscapeLeft]) {
    testWidgets('${pose.name} reaches every dial at large text', (
      tester,
    ) async {
      for (final locale in const [Locale('en'), Locale('vi')]) {
        await _pump(
          tester,
          pose: pose,
          showError: true,
          textScale: 1.3,
          locale: locale,
        );
        expect(tester.takeException(), isNull, reason: '$locale');
        final retry = tester.getRect(find.byType(AdjacentRetry));
        expect(retry.left, greaterThanOrEqualTo(pose.padding.left));
        expect(
          retry.right,
          lessThanOrEqualTo(pose.size.width - pose.padding.right),
        );
        await tester.drag(
          find.byType(SingleChildScrollView),
          const Offset(0, -900),
        );
        await tester.pump(const Duration(seconds: 2));
        expect(
          tester.getRect(find.byType(TodayDials)).bottom,
          lessThan(pose.size.height - pose.padding.bottom + 0.01),
          reason: '$locale',
        );
        expect(tester.takeException(), isNull, reason: '$locale');
      }
    });
  }
}
