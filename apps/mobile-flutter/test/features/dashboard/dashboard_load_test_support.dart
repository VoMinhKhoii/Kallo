import 'dart:async';

import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:supabase_flutter/supabase_flutter.dart' show Session, User;

import 'package:kallo_mobile/features/circle/data/circle_providers.dart';
import 'package:kallo_mobile/features/dashboard/data/dashboard_cache.dart';
import 'package:kallo_mobile/features/dashboard/data/dashboard_providers.dart';
import 'package:kallo_mobile/features/dashboard/screens/dashboard_screen.dart';
import 'package:kallo_mobile/models/social/circle.dart';
import 'package:kallo_mobile/services/auth/session_provider.dart';
import 'package:kallo_mobile/services/http/api_client.dart';
import 'package:kallo_mobile/shared/logic/display_format.dart';

import '../../app_fonts.dart';
import '../../l10n_test_loader.dart';

const ownerId = '11111111-1111-1111-1111-111111111111';
const otherId = '22222222-2222-2222-2222-222222222222';
const dashboardPath = '/api/v1/dashboard?';

Session sessionFor(String userId) => Session(
  accessToken: 'token-$userId',
  tokenType: 'bearer',
  user: User(
    id: userId,
    appMetadata: const {},
    userMetadata: const {},
    aud: 'authenticated',
    createdAt: '2026-07-28T00:00:00.000Z',
    lastSignInAt: '2026-08-28T00:00:00.000Z',
  ),
);

Map<String, dynamic> bundleJson(
  String meal, {
  double weight = 70,
  bool releasedInvites = false,
}) => {
  'profile': null,
  'day': {
    'releasedInvites': releasedInvites,
    'persistedMeals': [
      {
        'id': 'm1',
        'rawInput': meal,
        'loggedAt': '${todayDateString()}T05:30:00.000Z',
        'nutrition': {
          'caloriesKcal': 450,
          'proteinG': 30,
          'carbohydrateG': 55,
          'fatG': 12,
        },
      },
    ],
  },
  'weightSummary': {
    'range': '30d',
    'weights': [weight],
    'weightDates': [todayDateString()],
    'currentWeight': weight,
    'todayWeight': weight,
    'weightPlaceholder': weight,
    'daysLogged': 1,
    'periodStartWeight': weight,
    'expectedEndWeight': weight,
    'goalDirection': 'down',
    'periodElapsedDays': 0,
    'projectedEndWeight': weight,
    'canProject': false,
  },
  'heatmap': {'cells': <dynamic>[], 'monthHeaders': <dynamic>[]},
};

typedef SavedDay =
    ({String userId, String date, int tz, Map<String, dynamic> json});

class MemoryCache extends DashboardCache {
  SavedDay? saved;
  final Set<String> _served = {};
  final List<String> writes = [];
  final List<String> cleared = [];

  @override
  Future<Map<String, dynamic>?> takeOnce(
    String userId,
    String date,
    int tz, {
    DashboardCacheSlot slot = DashboardCacheSlot.bundle,
  }) async {
    if (slot != DashboardCacheSlot.bundle) return null;
    if (!_served.add('$userId|$date|$tz')) return null;
    final day = saved;
    final matches = day?.userId == userId && day?.date == date && day?.tz == tz;
    return matches ? day!.json : null;
  }

  @override
  Future<void> save(
    String userId,
    String date,
    int tz,
    Map<String, dynamic> bundle, {
    DashboardCacheSlot slot = DashboardCacheSlot.bundle,
  }) async {
    if (slot != DashboardCacheSlot.bundle) return;
    saved = (userId: userId, date: date, tz: tz, json: bundle);
    writes.add(userId);
  }

  @override
  Future<void> clear(String userId) async {
    if (saved?.userId == userId) saved = null;
    cleared.add(userId);
  }
}

class HeldApi extends ApiClient {
  final List<({String path, Completer<Object?> reply})> calls = [];
  Map<String, dynamic>? weightHistory;

  @override
  Future<T> get<T>(String path) async {
    if (weightHistory != null && path.startsWith('/api/v1/weight/summary')) {
      return weightHistory as T;
    }
    final reply = Completer<Object?>();
    calls.add((path: path, reply: reply));
    return (await reply.future) as T;
  }

  List<({String path, Completer<Object?> reply})> get reads => [
    for (final call in calls)
      if (!call.path.startsWith('/api/v1/onboarding/profile') &&
          !call.path.startsWith('/api/v1/weight/summary'))
        call,
  ];

  List<Completer<Object?>> get loads => [
    for (final call in calls)
      if (call.path.startsWith(dashboardPath)) call.reply,
  ];
}

class DashboardHarness {
  DashboardHarness(this.tester);

  final WidgetTester tester;
  final api = HeldApi();
  final cache = MemoryCache();
  final session = StateProvider<Session?>((ref) => sessionFor(ownerId));
  int timezoneOffset = -420;
  int inviteReads = 0;

  late final ProviderContainer container = ProviderScope.containerOf(
    tester.element(find.byType(DashboardScreen)),
  );

  DashboardArgs argsFor(String userId) => (
    userId: userId,
    date: todayDateString(),
  );

  void saveDay(String meal, {String userId = ownerId, String? date, int? tz}) {
    final older = DateTime.now().subtract(const Duration(days: 60));
    api.weightHistory = {
      ...bundleJson(meal, weight: 65)['weightSummary'] as Map<String, dynamic>,
      'range': '90d',
      'weightDates': [todayDateString(older)],
    };
    cache.saved = (
      userId: userId,
      date: date ?? todayDateString(),
      tz: tz ?? timezoneOffset,
      json: bundleJson(meal, weight: 66.6),
    );
  }

  Future<void> start({Locale locale = const Locale('en')}) async {
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          currentSessionProvider.overrideWith((ref) => ref.watch(session)),
          apiClientProvider.overrideWithValue(api),
          dashboardCacheProvider.overrideWithValue(cache),
          timezoneOffsetReaderProvider.overrideWithValue(() => timezoneOffset),
          myCircleProfileProvider.overrideWith(
            (ref) async => await Completer<CircleProfile>().future,
          ),
          mealShareInvitesProvider.overrideWith((ref) async {
            inviteReads++;
            return const [];
          }),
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
                  localizationsDelegates: context.localizationDelegates,
                  supportedLocales: context.supportedLocales,
                  locale: context.locale,
                  home: const DashboardScreen(),
                ),
          ),
        ),
      ),
    );
    await settle();
  }

  Future<void> settle() async {
    for (var i = 0; i < 12; i++) {
      await tester.pump(const Duration(milliseconds: 50));
    }
  }

  Future<void> passDeadline() async {
    await tester.pump(const Duration(seconds: 15));
    await settle();
  }

  Future<void> answer(int load, Object? json) async {
    api.loads[load].complete(json);
    await settle();
  }

  Future<void> fail(int load, Object error) async {
    api.loads[load].completeError(error);
    await settle();
  }
}

Future<void> initializeDashboardTests() async {
  TestWidgetsFlutterBinding.ensureInitialized();
  TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
      .setMockMethodCallHandler(
        const MethodChannel('plugins.flutter.io/shared_preferences'),
        (call) async => call.method == 'getAll' ? <String, Object>{} : null,
      );
  await EasyLocalization.ensureInitialized();
  await loadAppFonts();
}
