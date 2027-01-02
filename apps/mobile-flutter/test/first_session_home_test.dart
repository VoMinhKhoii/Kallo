import 'dart:async';

import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/app.dart';
import 'package:kallo_mobile/features/circle/data/circle_providers.dart';
import 'package:kallo_mobile/features/dashboard/data/dashboard_cache.dart';
import 'package:kallo_mobile/features/dashboard/data/dashboard_providers.dart';
import 'package:kallo_mobile/features/dashboard/screens/dashboard_content.dart';
import 'package:kallo_mobile/features/dashboard/widgets/states/dashboard_refresh_notice.dart';
import 'package:kallo_mobile/features/dashboard/widgets/states/profile_pending_home.dart';
import 'package:kallo_mobile/features/onboarding/data/onboarding_draft.dart';
import 'package:kallo_mobile/features/onboarding/providers/onboarding_draft_providers.dart';
import 'package:kallo_mobile/features/onboarding/providers/onboarding_providers.dart';
import 'package:kallo_mobile/features/onboarding/widgets/onboarding_wizard.dart';
import 'package:kallo_mobile/features/settings/logic/account_language.dart';
import 'package:kallo_mobile/models/http/api_error.dart';
import 'package:kallo_mobile/models/social/circle.dart';
import 'package:kallo_mobile/router.dart';
import 'package:kallo_mobile/services/auth/session_provider.dart';
import 'package:kallo_mobile/services/auth/supabase_service.dart';
import 'package:kallo_mobile/services/http/api_client.dart';
import 'package:kallo_mobile/shared/logic/display_format.dart';
import 'package:kallo_mobile/shared/widgets/feedback/adjacent_retry.dart';
import 'package:kallo_mobile/shell/launch/route_settled.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import 'app_fonts.dart';
import 'features/dashboard/dashboard_load_test_support.dart'
    show MemoryCache, bundleJson, otherId, ownerId;
import 'features/onboarding/onboarding_test_support.dart' show testSession;
import 'l10n_test_loader.dart';

const _complete = <String, dynamic>{
  'biologicalSex': 'male',
  'age': 25,
  'heightCm': 175,
  'weightKg': 70.0,
  'activityLevel': 'moderate',
  'goal': 'cutting',
  'calorieTarget': 2100,
  'preferredLocale': 'en',
  'onboardingStep': 6,
};

const _dashboard = <String, dynamic>{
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

final _withGoals = <String, dynamic>{
  ..._complete,
  'calorieTarget': 2137,
  'proteinTargetG': 161,
  'carbsTargetG': 213,
  'fatTargetG': 71,
};

Map<String, dynamic> _day(String meal, {Map<String, dynamic>? profile}) => {
  ...bundleJson(meal),
  'profile': profile,
};

class _Api extends ApiClient {
  final profileReads = <Completer<Map<String, dynamic>?>>[];
  int writes = 0;
  int dashboardReads = 0;
  Future<Object?> Function() dashboard = () async => _dashboard;

  @override
  Future<void> warmup() async {}

  @override
  Future<T> get<T>(String path) async {
    if (path == '/api/v1/onboarding/profile') {
      final read = Completer<Map<String, dynamic>?>();
      profileReads.add(read);
      return await read.future as T;
    }
    if (path.startsWith('/api/v1/dashboard?')) {
      dashboardReads++;
      return await dashboard() as T;
    }
    throw _unavailable();
  }

  @override
  Future<T> post<T>(String path, [Object? body]) async {
    if (path.startsWith('/api/v1/onboarding')) writes++;
    throw _unavailable();
  }
}

Session _otherSession() => Session(
  accessToken: 'other',
  tokenType: 'bearer',
  user: const User(
    id: otherId,
    appMetadata: {},
    userMetadata: {},
    aud: 'authenticated',
    createdAt: '2026-07-29T00:00:00.000Z',
  ),
);

ApiError _unavailable() => ApiError('UNAVAILABLE', 503, false, 'down');

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  late _Api api;
  late MemoryCache cache;
  late Session? session;
  late StreamController<AuthState> events;
  late ProviderContainer container;

  setUpAll(() async {
    final messenger =
        TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger;
    messenger.setMockMethodCallHandler(
      const MethodChannel('plugins.flutter.io/shared_preferences'),
      (call) async => call.method == 'getAll' ? <String, Object>{} : true,
    );
    messenger.setMockMethodCallHandler(
      const MethodChannel('plugins.it_nomads.com/flutter_secure_storage'),
      (call) async => null,
    );
    await EasyLocalization.ensureInitialized();
    await SupabaseService.initialize(
      url: 'https://example.supabase.co',
      anonKey: 'test-anon-key',
    );
    await loadAppFonts();
  });

  Future<void> settle(WidgetTester tester) async {
    for (var i = 0; i < 12; i++) {
      await tester.pump(const Duration(milliseconds: 50));
    }
  }

  Future<void> boot(
    WidgetTester tester, {
    Session? Function() signedIn = testSession,
    String? invite,
    Future<Object?> Function()? dashboard,
    Map<String, dynamic>? saved,
    String? savedDate,
  }) async {
    tester.view.physicalSize = const Size(390, 844);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    api = _Api();
    if (dashboard != null) api.dashboard = dashboard;
    cache = MemoryCache();
    if (saved != null) {
      cache.saved = (
        userId: ownerId,
        date: savedDate ?? todayDateString(),
        tz: localTimezoneOffsetMinutes(),
        json: saved,
      );
    }
    session = signedIn();
    events = StreamController<AuthState>.broadcast();
    addTearDown(events.close);
    await tester.pumpWidget(
      EasyLocalization(
        key: UniqueKey(),
        supportedLocales: const [Locale('en'), Locale('vi')],
        path: 'assets/l10n',
        startLocale: const Locale('en'),
        fallbackLocale: const Locale('en'),
        assetLoader: const FsL10nLoader(),
        child: ProviderScope(
          overrides: [
            authEventsProvider.overrideWithValue(events.stream),
            currentSessionReaderProvider.overrideWithValue(() => session),
            apiClientProvider.overrideWithValue(api),
            dashboardCacheProvider.overrideWithValue(cache),
            circleFeedProvider.overrideWith(
              (_) => Stream.value(const <CircleFeedEntry>[]),
            ),
            accountLanguageStorageProvider.overrideWithValue(
              InMemoryKeyValueStore()
                ..values[kAccountLanguageRepairedKey] = '1',
            ),
            onboardingDraftStoreProvider.overrideWithValue(
              OnboardingDraftStore(storage: InMemoryKeyValueStore()),
            ),
            if (invite != null)
              pendingInviteSlugProvider.overrideWith((_) => invite),
          ],
          child: const KalloApp(),
        ),
      ),
    );
    container = ProviderScope.containerOf(
      tester.element(find.byType(KalloApp)),
    );
    await settle(tester);
  }

  String at() =>
      container
          .read(routerProvider)
          .routerDelegate
          .currentConfiguration
          .last
          .matchedLocation;

  ProfilePendingHome home(WidgetTester tester) =>
      tester.widget(find.byType(ProfilePendingHome, skipOffstage: false));

  Future<void> signInAsOther(WidgetTester tester) async {
    session = null;
    events.add(const AuthState(AuthChangeEvent.signedOut, null));
    await settle(tester);
    session = _otherSession();
    events.add(AuthState(AuthChangeEvent.signedIn, session));
    await settle(tester);
  }

  void expectDay(WidgetTester tester, String meal) {
    expect(at(), '/dashboard');
    expect(find.byType(ProfilePendingHome), findsNothing);
    expect(find.text(meal), findsOneWidget);
    final targets =
        tester.widget<DashboardContent>(find.byType(DashboardContent)).targets;
    expect(targets.calorieTarget, 2137);
    expect(targets.proteinTargetG, 161);
  }

  void expectBlank() {
    expect(at(), '/dashboard');
    expect(find.byType(ProfilePendingHome), findsOneWidget);
    expect(find.byType(DashboardContent), findsNothing);
  }

  Future<void> background(WidgetTester tester, Duration away) async {
    for (final state in const [
      AppLifecycleState.inactive,
      AppLifecycleState.hidden,
      AppLifecycleState.paused,
    ]) {
      tester.binding.handleAppLifecycleStateChanged(state);
    }
    await tester.pump(away);
    for (final state in const [
      AppLifecycleState.hidden,
      AppLifecycleState.inactive,
      AppLifecycleState.resumed,
    ]) {
      tester.binding.handleAppLifecycleStateChanged(state);
    }
    SupabaseService.client.auth.stopAutoRefresh();
    await settle(tester);
  }

  testWidgets('a fast profile goes from blank Home to the dashboard', (
    tester,
  ) async {
    await boot(tester);

    expect(at(), '/dashboard');
    expect(container.read(launchReadyProvider).value, isTrue);
    expect(home(tester).showError, isFalse);
    expect(find.byType(DashboardContent), findsNothing);

    api.profileReads.single.complete(_complete);
    await settle(tester);

    expect(at(), '/dashboard');
    expect(find.byType(ProfilePendingHome), findsNothing);
    expect(find.byType(DashboardContent), findsOneWidget);
    await tester.pump(const Duration(minutes: 10));
    expect(api.profileReads, hasLength(1));
  });

  testWidgets('setup opens only once the profile says it is needed', (
    tester,
  ) async {
    await boot(tester);
    expect(at(), '/dashboard');

    api.profileReads.single.complete(null);
    await settle(tester);

    expect(at(), '/onboarding');
    expect(api.writes, 0);
  });

  testWidgets('a hang shows the error at 15s and a late answer still lands', (
    tester,
  ) async {
    await boot(tester);
    await tester.pump(const Duration(seconds: 14));
    expect(home(tester).showError, isFalse);
    await tester.pump(const Duration(seconds: 1));
    expect(home(tester).showError, isTrue);
    expect(home(tester).busy, isFalse);
    expect(at(), '/dashboard');

    api.profileReads.single.complete(_complete);
    await settle(tester);
    expect(find.byType(DashboardContent), findsOneWidget);
    expect(api.profileReads, hasLength(1));
  });

  testWidgets('a hung read is replaced on its own, with growing gaps', (
    tester,
  ) async {
    await boot(tester);
    await tester.pump(const Duration(seconds: 15));
    await tester.pump(const Duration(seconds: 14));
    expect(api.profileReads, hasLength(1));
    await tester.pump(const Duration(seconds: 1));
    await tester.pump();
    expect(api.profileReads, hasLength(2));
    expect(home(tester).busy, isTrue);

    await tester.pump(const Duration(seconds: 15));
    expect(home(tester).busy, isFalse);
    await tester.pump(const Duration(seconds: 29));
    expect(api.profileReads, hasLength(2));
    await tester.pump(const Duration(seconds: 1));
    await tester.pump();
    expect(api.profileReads, hasLength(3));

    api.profileReads.first.complete(null);
    await settle(tester);
    expect(at(), '/dashboard');

    api.profileReads.last.complete(_complete);
    await settle(tester);
    expect(find.byType(DashboardContent), findsOneWidget);
  });

  testWidgets('Retry runs once per tap and recovers from an error', (
    tester,
  ) async {
    await boot(tester);
    api.profileReads.single.completeError(_unavailable());
    await settle(tester);
    expect(home(tester).showError, isTrue);

    await tester.pump(const Duration(seconds: 5));
    await settle(tester);
    expect(api.profileReads, hasLength(1));
    final retry = home(tester).onRetry;
    await tester.tap(find.byType(AdjacentRetry));
    retry();
    await settle(tester);
    expect(api.profileReads, hasLength(2));
    expect(home(tester).showError, isTrue);
    expect(home(tester).busy, isTrue);
    home(tester).onRetry();
    await settle(tester);
    expect(api.profileReads, hasLength(2));

    api.profileReads.last.complete(_complete);
    await settle(tester);
    expect(find.byType(DashboardContent), findsOneWidget);
  });

  testWidgets('a refused account is not rechecked on a timer', (tester) async {
    await boot(tester);
    api.profileReads.single.completeError(
      ApiError('NOT_AUTHENTICATED', 401, false, 'no'),
    );
    await settle(tester);
    expect(home(tester).showError, isTrue);
    await tester.pump(const Duration(minutes: 10));
    expect(api.profileReads, hasLength(1));

    home(tester).onRetry();
    await settle(tester);
    expect(api.profileReads, hasLength(2));
  });

  testWidgets('nothing is read in the background, one read on return', (
    tester,
  ) async {
    await boot(tester);
    api.profileReads.single.completeError(_unavailable());
    await settle(tester);

    await background(tester, const Duration(minutes: 10));
    expect(api.profileReads, hasLength(2));
    expect(home(tester).busy, isTrue);

    await tester.pump(const Duration(seconds: 15));
    await background(tester, const Duration(minutes: 1));
    expect(api.profileReads, hasLength(3));
  });

  testWidgets('a late setup answer waits for the page in use', (tester) async {
    await boot(tester);
    final router = container.read(routerProvider);
    unawaited(router.push('/settings'));
    await settle(tester);
    expect(at(), '/settings');

    api.profileReads.single.complete(null);
    await settle(tester);
    expect(at(), '/settings');

    router.pop();
    await settle(tester);
    expect(at(), '/onboarding');
  });

  testWidgets('tabs work while waiting and setup opens on the way Home', (
    tester,
  ) async {
    await boot(tester);
    final router = container.read(routerProvider)..go('/nutrition');
    await settle(tester);
    expect(at(), '/nutrition');
    await tester.pump(const Duration(seconds: 15));
    expect(at(), '/nutrition');

    api.profileReads.single.complete(null);
    await settle(tester);
    expect(at(), '/nutrition');

    router.go('/dashboard');
    await settle(tester);
    expect(at(), '/onboarding');
  });

  testWidgets('a failed refresh leaves the wizard where it is', (tester) async {
    await boot(tester);
    api.profileReads.single.complete(null);
    await settle(tester);
    expect(at(), '/onboarding');

    container.invalidate(profileProvider);
    await settle(tester);
    api.profileReads.last.completeError(_unavailable());
    await settle(tester);
    expect(at(), '/onboarding');

    container.invalidate(profileProvider);
    await settle(tester);
    expect(at(), '/onboarding');
  });

  testWidgets('a stashed invite opens once the profile is complete', (
    tester,
  ) async {
    await boot(tester, invite: 'khoi');
    expect(at(), '/dashboard');
    api.profileReads.single.complete(_complete);
    await settle(tester);
    expect(at(), '/circle/invite/khoi');
  });

  for (final (invite, landing) in [
    (null, '/dashboard'),
    ('khoi', '/circle/invite/khoi'),
  ]) {
    testWidgets('closing setup with invite $invite lands on $landing', (
      tester,
    ) async {
      await boot(tester, invite: invite);
      api.profileReads.single.complete(null);
      await settle(tester);
      expect(at(), '/onboarding');

      tester.widget<OnboardingWizard>(find.byType(OnboardingWizard)).onClose!();
      await settle(tester);
      expect(at(), landing);
      expect(container.read(pendingInviteSlugProvider), isNull);
    });
  }

  testWidgets('dismissing setup only applies to the signed-in account', (
    tester,
  ) async {
    await boot(tester);
    container.read(onboardingForceDismissedProvider.notifier).state = true;
    await settle(tester);
    expect(find.byType(ProfilePendingHome), findsNothing);

    session = null;
    events.add(const AuthState(AuthChangeEvent.signedOut, null));
    await settle(tester);
    session = _otherSession();
    events.add(AuthState(AuthChangeEvent.signedIn, session));
    await settle(tester);
    expect(container.read(onboardingForceDismissedProvider), isFalse);
    expect(find.byType(ProfilePendingHome), findsOneWidget);

    api.profileReads.last.complete(null);
    await settle(tester);
    expect(at(), '/onboarding');
  });

  testWidgets('another account never sees the first one’s late answer', (
    tester,
  ) async {
    await boot(tester);
    await tester.pump(const Duration(seconds: 15));
    expect(home(tester).showError, isTrue);

    session = null;
    events.add(const AuthState(AuthChangeEvent.signedOut, null));
    await settle(tester);
    expect(at(), '/sign-in');

    session = _otherSession();
    events.add(AuthState(AuthChangeEvent.signedIn, session));
    await settle(tester);
    expect(at(), '/dashboard');
    expect(home(tester).showError, isFalse);
    expect(api.profileReads, hasLength(2));

    api.profileReads.first.complete(_complete);
    await settle(tester);
    expect(find.byType(ProfilePendingHome), findsOneWidget);
    expect(find.byType(DashboardContent), findsNothing);

    api.profileReads.last.complete(null);
    await settle(tester);
    expect(at(), '/onboarding');
  });

  testWidgets('a fetched day shows while the profile is slow or failing', (
    tester,
  ) async {
    await boot(
      tester,
      dashboard: () async => _day('Phở bò', profile: _withGoals),
    );
    expectDay(tester, 'Phở bò');

    await tester.pump(const Duration(seconds: 15));
    expectDay(tester, 'Phở bò');
    expect(find.byType(AdjacentRetry), findsNothing);
    await tester.pump(const Duration(seconds: 15));
    await tester.pump();
    expect(api.profileReads, hasLength(2));

    api.profileReads.last.completeError(_unavailable());
    await settle(tester);
    expectDay(tester, 'Phở bò');
    expect(find.byType(AdjacentRetry), findsNothing);
    await tester.pump(const Duration(seconds: 30));
    await settle(tester);
    expect(api.profileReads, hasLength(3));

    api.profileReads.last.complete(_complete);
    await settle(tester);
    expectDay(tester, 'Phở bò');
    expect(api.dashboardReads, 1);
  });

  testWidgets('a saved day shows with its own retry while both reads fail', (
    tester,
  ) async {
    await boot(
      tester,
      dashboard: () async => throw _unavailable(),
      saved: _day('Bánh mì', profile: _withGoals),
    );
    api.profileReads.single.completeError(_unavailable());
    await settle(tester);
    expectDay(tester, 'Bánh mì');
    expect(find.byType(DashboardRefreshNotice), findsOneWidget);
    expect(find.byType(AdjacentRetry), findsOneWidget);

    await tester.pump(const Duration(seconds: 5));
    await tester.tap(find.byType(AdjacentRetry));
    await settle(tester);
    expectDay(tester, 'Bánh mì');
    expect(api.dashboardReads, 2);
    expect(api.profileReads, hasLength(1));

    await tester.pump(const Duration(seconds: 15));
    await settle(tester);
    expect(api.profileReads, hasLength(2));
    api.profileReads.last.complete(_complete);
    await settle(tester);
    expectDay(tester, 'Bánh mì');
    expect(find.byType(AdjacentRetry), findsOneWidget);
    expect(api.dashboardReads, 2);

    api.dashboard = () async => _day('Phở bò', profile: _withGoals);
    await tester.tap(find.byType(AdjacentRetry));
    await settle(tester);
    expectDay(tester, 'Phở bò');
    expect(find.byType(AdjacentRetry), findsNothing);
    expect(api.dashboardReads, 3);
  });

  testWidgets('a day saved yesterday never stands in for today', (
    tester,
  ) async {
    await boot(
      tester,
      dashboard: () async => throw _unavailable(),
      saved: _day('Bánh mì', profile: _withGoals),
      savedDate: '2026-01-01',
    );
    api.profileReads.single.completeError(_unavailable());
    await settle(tester);
    expectBlank();
    expect(home(tester).showError, isTrue);
  });

  for (final (name, profile) in [
    ('no profile', null),
    ('setup unfinished', {..._withGoals, 'onboardingStep': 1}),
    ('no saved answers', const {'onboardingStep': 6}),
    ('a goal missing', {..._withGoals, 'fatTargetG': null}),
  ]) {
    testWidgets('Home stays blank for a day with $name', (tester) async {
      await boot(
        tester,
        dashboard: () async => _day('Phở bò', profile: profile),
        saved: _day('Bánh mì', profile: profile),
      );
      expectBlank();
      expect(find.byType(DashboardRefreshNotice), findsNothing);
      api.profileReads.single.completeError(_unavailable());
      await settle(tester);
      expectBlank();
      expect(find.byType(AdjacentRetry), findsOneWidget);
      expect(home(tester).showError, isTrue);
    });
  }

  for (final (name, profile) in [
    ('missing', null),
    ('unfinished', {..._withGoals, 'onboardingStep': 1}),
  ]) {
    testWidgets('a profile confirmed $name outranks the day on screen', (
      tester,
    ) async {
      await boot(
        tester,
        dashboard: () async => _day('Phở bò', profile: _withGoals),
      );
      expectDay(tester, 'Phở bò');
      api.profileReads.single.complete(profile);
      await settle(tester);
      expect(at(), '/onboarding');
      expect(find.byType(DashboardContent), findsNothing);
      expect(api.dashboardReads, 1);
      expect(api.writes, 0);
    });
  }

  for (final (name, before) in [
    ('with no profile', null),
    ('halfway through', {..._withGoals, 'onboardingStep': 1}),
  ]) {
    testWidgets('setup replaces a day read $name before it', (tester) async {
      await boot(
        tester,
        dashboard: () async => _day('Phở bò', profile: before),
      );
      api.profileReads.single.complete(null);
      await settle(tester);
      expect(at(), '/onboarding');
      expect(api.dashboardReads, 1);

      final reply = Completer<Object?>();
      api.dashboard = () => reply.future;
      container.read(onboardingForceDismissedProvider.notifier).state = true;
      container.read(routerProvider).go('/dashboard');
      await settle(tester);
      expect(at(), '/dashboard');
      expect(find.byType(DashboardContent), findsNothing);

      reply.complete(_day('Phở bò', profile: _withGoals));
      await settle(tester);
      expectDay(tester, 'Phở bò');
    });
  }

  testWidgets('a day read without goals is reloaded, not shown with defaults', (
    tester,
  ) async {
    await boot(tester, dashboard: () async => _day('Phở bò'));
    expectBlank();

    final reply = Completer<Object?>();
    api.dashboard = () => reply.future;
    api.profileReads.single.complete(_complete);
    await settle(tester);
    expect(find.byType(DashboardContent), findsNothing);

    reply.complete(_day('Phở bò', profile: _withGoals));
    await settle(tester);
    expectDay(tester, 'Phở bò');
    expect(api.dashboardReads, 2);
  });

  for (final status in [401, 403]) {
    final refused = ApiError('REFUSED', status, false, 'no');

    testWidgets('a profile $status drops the saved day for good', (
      tester,
    ) async {
      await boot(
        tester,
        dashboard: () async => throw _unavailable(),
        saved: _day('Bánh mì', profile: _withGoals),
      );
      expectDay(tester, 'Bánh mì');
      api.profileReads.single.completeError(refused);
      await settle(tester);
      expectBlank();
      expect(cache.saved, isNull);

      home(tester).onRetry();
      await settle(tester);
      expectBlank();
      api.profileReads.last.completeError(_unavailable());
      await settle(tester);
      expectBlank();
      expect(find.byType(AdjacentRetry), findsOneWidget);

      api.dashboard = () async => _day('Phở bò', profile: _withGoals);
      home(tester).onRetry();
      await settle(tester);
      api.profileReads.last.complete(_complete);
      await settle(tester);
      expectDay(tester, 'Phở bò');
    });

    testWidgets('a profile $status mid-refresh drops the saved day too', (
      tester,
    ) async {
      await boot(
        tester,
        dashboard: () => Completer<Object?>().future,
        saved: _day('Bánh mì', profile: _withGoals),
      );
      expectDay(tester, 'Bánh mì');
      api.profileReads.single.completeError(refused);
      await settle(tester);
      expectBlank();

      home(tester).onRetry();
      await settle(tester);
      api.profileReads.last.completeError(_unavailable());
      await settle(tester);
      expectBlank();
      await tester.pump(const Duration(seconds: 15));
    });

    testWidgets('a dashboard $status hides the saved day while waiting', (
      tester,
    ) async {
      await boot(
        tester,
        dashboard: () async => throw refused,
        saved: _day('Bánh mì', profile: _withGoals),
      );
      api.profileReads.single.completeError(_unavailable());
      await settle(tester);
      expectBlank();
      expect(cache.saved, isNull);
      expect(find.byType(AdjacentRetry), findsOneWidget);
    });
  }

  testWidgets('a saved day without goals never shows defaults mid-refresh', (
    tester,
  ) async {
    final reply = Completer<Object?>();
    await boot(tester, dashboard: () => reply.future, saved: _day('Bánh mì'));
    expectBlank();
    api.profileReads.single.complete(_complete);
    await settle(tester);
    expect(find.byType(DashboardContent), findsNothing);

    reply.complete(_day('Phở bò', profile: _withGoals));
    await settle(tester);
    expectDay(tester, 'Phở bò');
  });

  testWidgets('a day that failed to load is read again with the profile', (
    tester,
  ) async {
    await boot(tester, dashboard: () async => throw _unavailable());
    expectBlank();
    api.dashboard = () async => _day('Phở bò', profile: _withGoals);
    api.profileReads.single.complete(_complete);
    await settle(tester);
    expectDay(tester, 'Phở bò');
    expect(api.dashboardReads, 2);
  });

  testWidgets('another account never sees the first one’s day', (tester) async {
    await boot(
      tester,
      dashboard: () async => throw _unavailable(),
      saved: _day('Bánh mì', profile: _withGoals),
    );
    expectDay(tester, 'Bánh mì');

    await signInAsOther(tester);
    expectBlank();
    expect(find.text('Bánh mì'), findsNothing);

    api.profileReads.first.complete(_complete);
    await settle(tester);
    expectBlank();

    api.profileReads.last.complete(null);
    await settle(tester);
    expect(at(), '/onboarding');
  });
}
