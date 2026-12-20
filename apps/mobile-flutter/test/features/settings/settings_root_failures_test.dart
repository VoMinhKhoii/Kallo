import 'dart:async';

import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/cupertino.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/features/onboarding/data/profile_row.dart';
import 'package:kallo_mobile/features/onboarding/providers/onboarding_providers.dart';
import 'package:kallo_mobile/features/settings/screens/settings_screen.dart';
import 'package:kallo_mobile/models/http/api_error.dart';
import 'package:kallo_mobile/services/auth/session_provider.dart';
import 'package:kallo_mobile/services/billing/entitlements_provider.dart';
import 'package:kallo_mobile/services/http/api_client.dart';
import 'package:kallo_mobile/shared/widgets/feedback/adjacent_retry.dart';
import 'package:kallo_mobile/shared/widgets/feedback/kallo_surface_state.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import '../circle/circle_feed_test_support.dart';
import '../onboarding/onboarding_test_support.dart';
import 'settings_test_support.dart';

class _Server extends AuthController {
  _Server()
    : super(GoTrueClient(url: 'http://localhost', autoRefreshToken: false));

  final down = <String>{};
  final reads = <String>[];
  Completer<void>? gate;

  static const all = {'profile', 'circle', 'identities', 'plan'};

  Future<T> read<T>(String name, T value) async {
    reads.add(name);
    await gate?.future;
    if (down.contains(name)) {
      throw ApiError('SERVICE_UNAVAILABLE', 503, false, 'down');
    }
    return value;
  }

  @override
  Future<List<UserIdentity>> getUserIdentities() =>
      read('identities', const <UserIdentity>[]);

  late final api = FakeApiClient(
    (request) => switch (request.path) {
      '/api/v1/groups/profile' => read('circle', {
        'profile': {
          'userId': testUserId,
          'handle': 'alex',
          'displayName': 'Alex',
        },
      }),
      '/api/v1/groups/friends' => read('circle', {'circle': <dynamic>[]}),
      '/api/v1/groups/friends/blocked' => {'blocked': <dynamic>[]},
      '/api/v1/account/entitlements' => read('plan', {
        'tier': 'free',
        'purchasesEnabled': true,
        'isLifetime': false,
        'willRenew': false,
        'source': null,
        'hasActiveSubscription': false,
        'features': <String, dynamic>{},
      }),
      _ => <String, dynamic>{},
    },
  );
}

Future<void> _pump(WidgetTester tester, _Server server) => pumpSettingsPage(
  tester,
  const SettingsScreen(),
  locale: const Locale('en'),
  overrides: [
    apiClientProvider.overrideWithValue(server.api),
    authControllerProvider.overrideWithValue(server),
    currentSessionProvider.overrideWithValue(testSession()),
    entitlementsUserIdProvider.overrideWithValue(testUserId),
    onboardingResumeProvider.overrideWithValue(false),
    profileProvider.overrideWith(
      (ref) => server.read(
        'profile',
        const ProfileRow({
          ...kFullProfile,
          'autoShareToCircle': false,
          'userId': testUserId,
        }),
      ),
    ),
  ],
);

void _expectNavigation(WidgetTester tester) {
  for (final key in [
    'settings.title',
    'settings.rows.aboutYou',
    'settings.rows.goalPace',
    'settings.rows.cooking',
    'settings.rows.region',
  ]) {
    expect(find.text(tr(key)), findsOneWidget, reason: key);
  }
  expect(find.byType(KalloSurfaceState), findsNothing);
}

void main() {
  setUpAll(() => initOnboardingTest(fonts: false));

  testWidgets('a failed profile never reads as an unanswered one', (
    tester,
  ) async {
    final server = _Server()..down.add('profile');
    await _pump(tester, server);

    expect(find.text('Not set'), findsNothing);
    expect(find.text(tr('settings.rows.needsBodyFirst')), findsNothing);
    expect(find.text(tr('settings.rows.cookingDefault')), findsNothing);
    expect(find.text('Alex'), findsOneWidget);
    expect(find.byType(AdjacentRetry), findsOneWidget);
    _expectNavigation(tester);

    server.reads.clear();
    server.down.clear();
    await tester.tap(find.byType(AdjacentRetry));
    await tester.pumpAndSettle();

    expect(server.reads, ['profile']);
    expect(find.byType(AdjacentRetry), findsNothing);
    expect(find.text(tr('settings.preferences')), findsOneWidget);
  });

  testWidgets('a genuinely empty profile still says Not set', (tester) async {
    final server = _Server();
    await pumpSettingsPage(
      tester,
      const SettingsScreen(),
      locale: const Locale('en'),
      overrides: [
        apiClientProvider.overrideWithValue(server.api),
        authControllerProvider.overrideWithValue(server),
        currentSessionProvider.overrideWithValue(testSession()),
        entitlementsUserIdProvider.overrideWithValue(testUserId),
        onboardingResumeProvider.overrideWithValue(false),
        profileProvider.overrideWith((ref) async => null),
      ],
    );

    expect(find.text('Not set'), findsOneWidget);
    expect(find.byType(AdjacentRetry), findsNothing);
  });

  testWidgets('when every read fails one retry covers them all', (
    tester,
  ) async {
    final server = _Server()..down.addAll(_Server.all);
    await _pump(tester, server);

    expect(find.text('Not set'), findsNothing);
    expect(find.byType(AdjacentRetry), findsOneWidget);
    expect(find.text(tr('settings.subscription.loadError')), findsNothing);
    _expectNavigation(tester);
    await tester.drag(find.byType(Scrollable).first, const Offset(0, -2000));
    await tester.pumpAndSettle();
    expect(find.textContaining(tr('settings.account.loadError')), findsNothing);
    expect(find.text(tr('settings.account.exportTitle')), findsOneWidget);
    expect(find.text(tr('settings.account.delete')), findsOneWidget);
    await tester.drag(find.byType(Scrollable).first, const Offset(0, 2000));
    await tester.pumpAndSettle();

    server.reads.clear();
    server.down.clear();
    server.gate = Completer<void>();
    await tester.tap(find.byType(AdjacentRetry));
    await tester.pump();
    expect(find.byType(CupertinoActivityIndicator), findsOneWidget);
    await tester.tap(find.byType(AdjacentRetry));
    await tester.pump();
    server.gate!.complete();
    await tester.pumpAndSettle();

    expect(server.reads.toSet(), _Server.all);
    expect(server.reads.where((name) => name == 'profile'), hasLength(1));
    expect(server.reads.where((name) => name == 'plan'), hasLength(1));
    expect(server.reads.where((name) => name == 'identities'), hasLength(1));
    expect(find.byType(AdjacentRetry), findsNothing);
    expect(find.text('Alex'), findsOneWidget);
  });
}
