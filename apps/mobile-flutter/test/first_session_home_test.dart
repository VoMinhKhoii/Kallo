import 'dart:async';

import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/app.dart';
import 'package:kallo_mobile/features/circle/data/circle_providers.dart';
import 'package:kallo_mobile/features/dashboard/data/dashboard_cache.dart';
import 'package:kallo_mobile/features/dashboard/screens/dashboard_content.dart';
import 'package:kallo_mobile/features/dashboard/widgets/states/profile_pending_home.dart';
import 'package:kallo_mobile/features/onboarding/data/onboarding_draft.dart';
import 'package:kallo_mobile/features/onboarding/providers/onboarding_draft_providers.dart';
import 'package:kallo_mobile/features/onboarding/providers/onboarding_providers.dart';
import 'package:kallo_mobile/features/settings/logic/account_language.dart';
import 'package:kallo_mobile/models/http/api_error.dart';
import 'package:kallo_mobile/models/social/circle.dart';
import 'package:kallo_mobile/router.dart';
import 'package:kallo_mobile/services/auth/session_provider.dart';
import 'package:kallo_mobile/services/auth/supabase_service.dart';
import 'package:kallo_mobile/services/http/api_client.dart';
import 'package:kallo_mobile/shared/widgets/feedback/adjacent_retry.dart';
import 'package:kallo_mobile/shell/launch/route_settled.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import 'app_fonts.dart';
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

class _Api extends ApiClient {
  final profileReads = <Completer<Map<String, dynamic>?>>[];
  int writes = 0;

  @override
  Future<void> warmup() async {}

  @override
  Future<T> get<T>(String path) async {
    if (path == '/api/v1/onboarding/profile') {
      final read = Completer<Map<String, dynamic>?>();
      profileReads.add(read);
      return await read.future as T;
    }
    if (path.startsWith('/api/v1/dashboard')) return _dashboard as T;
    throw _unavailable();
  }

  @override
  Future<T> post<T>(String path, [Object? body]) async {
    if (path.startsWith('/api/v1/onboarding')) writes++;
    throw _unavailable();
  }
}

class _NoCache extends DashboardCache {
  @override
  Future<Map<String, dynamic>?> takeOnce(String u, String d, int tz) async =>
      null;

  @override
  Future<void> save(
    String u,
    String d,
    int tz,
    Map<String, dynamic> bundle,
  ) async {}
}

Session _otherSession() => Session(
  accessToken: 'other',
  tokenType: 'bearer',
  user: const User(
    id: '22222222-2222-2222-2222-222222222222',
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
  }) async {
    tester.view.physicalSize = const Size(390, 844);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    api = _Api();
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
            dashboardCacheProvider.overrideWithValue(_NoCache()),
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
}
