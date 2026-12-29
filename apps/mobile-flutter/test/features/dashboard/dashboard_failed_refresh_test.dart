import 'dart:async';

import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import 'package:kallo_mobile/features/circle/data/circle_providers.dart';
import 'package:kallo_mobile/models/social/circle.dart';
import 'package:kallo_mobile/features/dashboard/data/dashboard_providers.dart';
import 'package:kallo_mobile/features/dashboard/data/weight_history_provider.dart';
import 'package:kallo_mobile/features/dashboard/screens/dashboard_screen.dart';
import 'package:kallo_mobile/services/auth/session_provider.dart';
import 'package:kallo_mobile/features/dashboard/widgets/chrome/week_strip.dart';
import 'package:kallo_mobile/features/dashboard/widgets/states/section_state.dart';
import 'package:kallo_mobile/features/dashboard/widgets/progress/weight/weight_card.dart';
import 'package:kallo_mobile/models/http/api_error.dart';
import 'package:kallo_mobile/shared/widgets/surface/kallo_button.dart';

import '../../l10n_test_loader.dart';

const _userId = '11111111-1111-1111-1111-111111111111';

final _session = Session(
  accessToken: 'token',
  tokenType: 'bearer',
  user: const User(
    id: _userId,
    appMetadata: {},
    userMetadata: {},
    aud: 'authenticated',
    createdAt: '2026-07-28T00:00:00.000Z',
    lastSignInAt: '2026-08-28T00:00:00.000Z',
  ),
);

Map<String, dynamic> _bundleJson() => {
  'profile': null,
  'day': {'persistedMeals': <dynamic>[]},
  'weightSummary': {
    'range': '30d',
    'weights': <dynamic>[],
    'weightDates': <dynamic>[],
    'currentWeight': 70.0,
    'todayWeight': null,
    'weightPlaceholder': 70.0,
    'daysLogged': 0,
    'periodStartWeight': 70.0,
    'expectedEndWeight': 68.0,
    'goalDirection': 'down',
    'periodElapsedDays': 0,
    'projectedEndWeight': 69.0,
    'canProject': false,
  },
  'heatmap': {'cells': <dynamic>[], 'monthHeaders': <dynamic>[]},
};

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

  Widget app({required Future<DashboardBundle> Function() load}) =>
      ProviderScope(
        overrides: [
          currentSessionProvider.overrideWithValue(_session),
          dashboardBundleProvider.overrideWith((ref, args) => load()),
          weightHistoryProvider.overrideWith(
            (ref, args) =>
                DashboardBundle.fromJson(_bundleJson()).weightSummary,
          ),
          myCircleProfileProvider.overrideWith(
            (ref) async => await Completer<CircleProfile>().future,
          ),
        ],
        child: EasyLocalization(
          supportedLocales: const [Locale('en')],
          path: 'assets/l10n',
          fallbackLocale: const Locale('en'),
          assetLoader: const FsL10nLoader(),
          child: Builder(
            builder:
                (context) => MaterialApp(
                  localizationsDelegates: context.localizationDelegates,
                  supportedLocales: context.supportedLocales,
                  locale: context.locale,
                  home: const DashboardScreen(),
                ),
          ),
        ),
      );

  Future<void> pullDown(WidgetTester tester) async {
    final gesture = await tester.startGesture(
      tester.getCenter(find.byType(WeekStrip)),
    );
    for (var i = 0; i < 15; i++) {
      await gesture.moveBy(const Offset(0, 20));
      await tester.pump();
    }
    await gesture.up();
    await tester.pump();
  }

  DashboardBundle loaded() => DashboardBundle.fromJson(_bundleJson());

  testWidgets('a failed pull keeps the loaded dashboard with no alert', (
    tester,
  ) async {
    var loads = 0;
    await tester.pumpWidget(
      app(
        load: () async {
          loads++;
          if (loads > 1) throw Exception('offline');
          return loaded();
        },
      ),
    );
    await tester.pumpAndSettle();

    await pullDown(tester);
    await tester.pumpAndSettle();

    expect(loads, 2);
    expect(tester.takeException(), isNull);
    expect(find.byType(WeekStrip), findsOneWidget);
    expect(find.byType(WeightCard), findsOneWidget);
    expect(find.byType(SectionState), findsNothing);
  });

  testWidgets('a pull that finds access lost drops the dashboard', (
    tester,
  ) async {
    var loads = 0;
    await tester.pumpWidget(
      app(
        load: () async {
          loads++;
          if (loads > 1) {
            throw ApiError('NOT_AUTHENTICATED', 401, false, 'signed out');
          }
          return loaded();
        },
      ),
    );
    await tester.pumpAndSettle();

    await pullDown(tester);
    await tester.pumpAndSettle();

    expect(find.byType(WeightCard), findsNothing);
    expect(find.byType(SectionState), findsOneWidget);
  });

  testWidgets('a first load that failed stays illustrated and busy on retry', (
    tester,
  ) async {
    final gate = Completer<DashboardBundle>();
    var loads = 0;
    await tester.pumpWidget(
      app(
        load: () {
          loads++;
          return loads == 1 ? Future.error(Exception('offline')) : gate.future;
        },
      ),
    );
    await tester.pumpAndSettle();

    expect(find.byType(SectionState), findsOneWidget);
    await tester.tap(find.byType(KalloButton));
    await tester.pump();
    await tester.pump();

    expect(loads, 2);
    expect(find.byType(SectionState), findsOneWidget);
    expect(
      tester.widget<KalloButton>(find.byType(KalloButton)).loading,
      isTrue,
    );

    gate.complete(loaded());
    await tester.pumpAndSettle();
    expect(find.byType(SectionState), findsNothing);
    expect(find.byType(WeightCard), findsOneWidget);
  });
}
