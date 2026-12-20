import 'dart:async';

import 'package:flutter/cupertino.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:kallo_mobile/features/onboarding/data/onboarding_draft.dart';
import 'package:kallo_mobile/features/onboarding/providers/onboarding_draft_providers.dart';
import 'package:kallo_mobile/features/onboarding/screens/welcome_setup_screen.dart';
import 'package:kallo_mobile/models/http/api_error.dart';
import 'package:kallo_mobile/services/auth/session_provider.dart';
import 'package:kallo_mobile/services/http/api_client.dart';
import 'package:kallo_mobile/shared/widgets/feedback/kallo_surface_state.dart';
import 'package:kallo_mobile/shared/widgets/surface/kallo_primitives.dart';
import 'package:kallo_mobile/shared/widgets/toast/top_toast_pill.dart';

import 'onboarding_test_support.dart';

const _title = 'Couldn’t save your setup.';
const _body = 'Your answers are still on this device.';
const _progressTitle = 'Setting up your account';

const _draft = OnboardingDraft(
  step1: {'preferredLocale': 'en'},
  screenReached: 6,
);

class _Api extends ApiClient {
  final saves = <Completer<void>>[];

  @override
  Future<T> post<T>(String path, [Object? body]) async {
    final save = Completer<void>();
    saves.add(save);
    await save.future;
    return <String, dynamic>{} as T;
  }

  @override
  Future<T> get<T>(String path) =>
      Future.error(ApiError('UPSTREAM_UNAVAILABLE', 503, true, 'offline'));

  void fail() =>
      saves.last.completeError(ApiError('OFFLINE', 503, true, 'offline'));
}

class _Setup {
  _Setup(this.api, this.storage, this.router);

  final _Api api;
  final InMemoryKeyValueStore storage;
  final GoRouter router;

  String get location => router.state.matchedLocation;
  Future<OnboardingDraft?> get draft =>
      OnboardingDraftStore(storage: storage).read();
}

Future<_Setup> _open(
  WidgetTester tester, {
  Locale locale = const Locale('en'),
}) async {
  final api = _Api();
  final storage = InMemoryKeyValueStore();
  await OnboardingDraftStore(storage: storage).write(_draft);
  final router = GoRouter(
    initialLocation: '/welcome',
    routes: [
      GoRoute(path: '/welcome', builder: (_, _) => const WelcomeSetupScreen()),
      for (final path in ['/paywall', '/dashboard', '/logging'])
        GoRoute(path: path, builder: (_, _) => const SizedBox.shrink()),
    ],
  );
  addTearDown(router.dispose);
  await tester.pumpWidget(
    ProviderScope(
      overrides: [
        apiClientProvider.overrideWithValue(api),
        currentSessionProvider.overrideWith((ref) => testSession()),
        onboardingDraftStoreProvider.overrideWithValue(
          OnboardingDraftStore(storage: storage),
        ),
      ],
      child: localizedRouter(router, locale: locale),
    ),
  );
  await tester.pump();
  await tester.pump();
  expect(api.saves, hasLength(1));
  return _Setup(api, storage, router);
}

Future<void> _failSave(WidgetTester tester, _Setup setup) async {
  setup.api.fail();
  await tester.pump();
  await tester.pump(const Duration(seconds: 2));
}

void _expectFailure({required bool retrying}) {
  expect(find.byType(KalloSurfaceState), findsOneWidget);
  expect(find.text(_title), findsOneWidget);
  expect(find.text(_body), findsOneWidget);
  expect(find.text(_progressTitle), findsNothing);
  expect(find.byType(TopToastPill), findsNothing);
  expect(find.byType(KalloButton), findsOneWidget);
  expect(
    find.byType(CupertinoActivityIndicator),
    retrying ? findsOneWidget : findsNothing,
  );
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(initOnboardingTest);

  testWidgets('a failed save replaces the progress words', (tester) async {
    final setup = await _open(tester);
    expect(find.text(_progressTitle), findsOneWidget);

    await _failSave(tester, setup);

    _expectFailure(retrying: false);
    final button = tester.widget<KalloButton>(find.byType(KalloButton));
    expect(button.variant, KalloButtonVariant.cta);
    expect(tester.getSize(find.byType(KalloButton)), const Size(160, 50));
    expect((await setup.draft)?.step1, _draft.step1);
    expect(setup.location, '/welcome');
  });

  testWidgets('retry is busy for one save and survives another failure', (
    tester,
  ) async {
    final setup = await _open(tester);
    await _failSave(tester, setup);

    await tester.tap(find.byType(KalloButton));
    await tester.tap(find.byType(KalloButton));
    await tester.pump();
    await tester.tap(find.byType(KalloButton));
    await tester.pump(const Duration(seconds: 5));

    _expectFailure(retrying: true);
    expect(setup.api.saves, hasLength(2));

    await _failSave(tester, setup);

    _expectFailure(retrying: false);
    expect((await setup.draft)?.step1, _draft.step1);
    expect(setup.location, '/welcome');

    await tester.tap(find.byType(KalloButton));
    await tester.pump();
    setup.api.saves.last.complete();
    await tester.pump();
    await tester.pump();

    expect(find.text(_progressTitle), findsOneWidget);
    expect(find.byType(KalloSurfaceState), findsNothing);
    expect(await setup.draft, isNull);
    expect(setup.location, '/welcome');

    await tester.pump(const Duration(seconds: 10));
    await tester.pumpAndSettle();
    expect(setup.api.saves, hasLength(3));
    expect(setup.location, '/logging');
  });

  testWidgets('a late reply cannot move a screen that has gone', (
    tester,
  ) async {
    for (final succeeds in [true, false]) {
      final setup = await _open(tester);
      await _failSave(tester, setup);
      await tester.tap(find.byType(KalloButton));
      await tester.pump();
      setup.router.go('/dashboard');
      await tester.pumpAndSettle();

      succeeds ? setup.api.saves.last.complete() : setup.api.fail();
      await tester.pump(const Duration(seconds: 10));

      expect(tester.takeException(), isNull);
      expect(setup.location, '/dashboard');
      await tester.pumpWidget(const SizedBox.shrink());
    }
  });

  testWidgets('Vietnamese fits a small phone at the largest text size', (
    tester,
  ) async {
    tester.view.physicalSize = const Size(320, 568);
    tester.view.devicePixelRatio = 1;
    tester.platformDispatcher.textScaleFactorTestValue = 1.3;
    addTearDown(tester.view.reset);
    addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);

    final setup = await _open(tester, locale: const Locale('vi'));
    await _failSave(tester, setup);

    expect(find.text('Chưa lưu được.'), findsOneWidget);
    expect(
      find.text('Câu trả lời của bạn vẫn còn trên thiết bị này.'),
      findsOneWidget,
    );
    expect(find.text('Thử lại').hitTestable(), findsOneWidget);
    expect(tester.takeException(), isNull);
  });
}
