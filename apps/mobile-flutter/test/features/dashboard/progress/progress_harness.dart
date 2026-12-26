import 'dart:async';

import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/features/dashboard/data/dashboard_providers.dart';
import 'package:kallo_mobile/features/dashboard/data/logging_day.dart';
import 'package:kallo_mobile/features/dashboard/data/progress_archive_provider.dart';
import 'package:kallo_mobile/features/dashboard/data/weight_history_provider.dart';
import 'package:kallo_mobile/features/dashboard/logic/progress/progress_history.dart';
import 'package:kallo_mobile/features/dashboard/widgets/progress/page/progress_page.dart';
import 'package:kallo_mobile/features/dashboard/widgets/progress/progress_section.dart';
import 'package:kallo_mobile/models/profile/heatmap.dart';
import 'package:kallo_mobile/models/profile/weight.dart';
import 'package:kallo_mobile/services/http/api_client.dart';
import 'package:kallo_mobile/shared/regional/regional.dart';
import 'package:kallo_mobile/shell/kallo_app_theme.dart';
import 'package:kallo_mobile/theme/calm_tokens.dart';

import '../../../app_fonts.dart';
import '../../../l10n_test_loader.dart';
import 'progress_fixtures.dart';

const progressArgs = (userId: 'u1', date: progressToday);

Future<void> initializeProgressTests() async {
  TestWidgetsFlutterBinding.ensureInitialized();
  TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
      .setMockMethodCallHandler(
        const MethodChannel('plugins.flutter.io/shared_preferences'),
        (call) async => call.method == 'getAll' ? <String, Object>{} : null,
      );
  await EasyLocalization.ensureInitialized();
  await loadAppFonts();
  await loadIconFonts();
  final icons = FontLoader('packages/lucide_icons_flutter/Lucide500')..addFont(
    rootBundle.load(
      'packages/lucide_icons_flutter/assets/build_font/LucideVariable-w500.ttf',
    ),
  );
  await icons.load();
}

class MarkingApi extends ApiClient {
  final List<Object?> marked = [];
  final List<Object?> skipped = [];
  Completer<void>? gate;
  Object? refusal;

  @override
  Future<T> post<T>(String path, [Object? body]) async {
    final days = path.endsWith('/skip') ? skipped : marked;
    days.add((body! as Map)['date']);
    await gate?.future;
    if (refusal case final error?) throw error;
    return <String, dynamic>{'success': true} as T;
  }
}

Future<void> pumpProgress(
  WidgetTester tester, {
  Size size = const Size(402, 760),
  Locale locale = const Locale('en'),
  String? country = 'United States',
  double textScale = 1,
  bool reduceMotion = false,
  HeatmapData? heatmap,
  List<({String date, double kg})>? weights,
  WeightGoalDirection goal = WeightGoalDirection.down,
  Future<WeightSummaryData> Function()? history,
  Future<ProgressArchive> Function()? archive,
  ApiClient? api,
  String date = progressToday,
  bool homeGone = false,
  Future<LoggingDayData> Function(String date)? day,
}) async {
  tester.view.physicalSize = size * 2;
  tester.view.devicePixelRatio = 2;
  addTearDown(tester.view.reset);
  final entries = weights ?? noisyWeights;
  await tester.pumpWidget(
    ProviderScope(
      overrides: [
        if (api != null) apiClientProvider.overrideWithValue(api),
        heatmapProvider.overrideWith(
          (ref, args) => heatmap ?? heatmapOf(tidyWeeks),
        ),
        weightSummaryProvider.overrideWith(
          (ref, args) => weightsOf(entries, recent: true, goal: goal),
        ),
        weightHistoryProvider.overrideWith(
          (ref, args) =>
              history?.call() ??
              Future.value(weightsOf(entries, recent: false, goal: goal)),
        ),
        progressArchiveProvider.overrideWith(
          (ref, args) =>
              archive?.call() ??
              Future.value((
                heatmap: heatmap ?? heatmapOf(tidyWeeks),
                weights: weightsOf(entries, recent: false, goal: goal),
              )),
        ),
        dashboardBundleProvider.overrideWith(
          (ref, args) => Future.error(StateError('no bundle in this test')),
        ),
        dashboardDayProvider.overrideWith(
          (ref, args) =>
              day?.call(args.date) ??
              Future.value(const LoggingDayData(persistedMeals: [])),
        ),
      ],
      child: EasyLocalization(
        supportedLocales: const [Locale('en'), Locale('vi')],
        startLocale: locale,
        saveLocale: false,
        path: 'assets/l10n',
        fallbackLocale: const Locale('en'),
        assetLoader: const FsL10nLoader(),
        child: Builder(
          builder:
              (context) => MaterialApp(
                debugShowCheckedModeBanner: false,
                theme: kalloAppTheme(),
                localizationsDelegates: context.localizationDelegates,
                supportedLocales: context.supportedLocales,
                locale: context.locale,
                builder:
                    (context, child) => MediaQuery(
                      data: MediaQuery.of(context).copyWith(
                        textScaler: TextScaler.linear(textScale),
                        disableAnimations: reduceMotion,
                      ),
                      child: RegionalScope(country: country, child: child!),
                    ),
                home: Scaffold(
                  backgroundColor: kPage,
                  body: ListView(
                    padding: const EdgeInsets.all(12),
                    children: [
                      if (!homeGone)
                        ProgressSection(args: (userId: 'u1', date: date)),
                      const SizedBox(height: 400),
                    ],
                  ),
                ),
              ),
        ),
      ),
    ),
  );
  await tester.pumpAndSettle();
}

ProgressPage currentPage(WidgetTester tester) =>
    tester.widget<ProgressPage>(find.byType(ProgressPage));
