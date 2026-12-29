import 'dart:io';

import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:kallo_mobile/features/dashboard/widgets/chrome/notification_offer.dart';
import 'package:kallo_mobile/services/push/push_channel.dart';
import 'package:kallo_mobile/services/push/push_service.dart';

import '../../../l10n_test_loader.dart';
import '../../circle/circle_feed_test_support.dart';
import '../../onboarding/onboarding_test_support.dart';
import '../../settings/settings_test_support.dart';

void main() {
  setUpAll(() => initOnboardingTest(fonts: false));

  late Directory storage;
  late String? permission;
  late int prompts;

  setUp(() {
    storage = Directory.systemTemp.createTempSync('push_offer');
    addTearDown(() => storage.deleteSync(recursive: true));
    permission = 'canAsk';
    prompts = 0;
    final messenger =
        TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger;
    messenger.setMockMethodCallHandler(kPushMethodChannel, (call) async {
      switch (call.method) {
        case 'getPermission':
          return permission;
        case 'registerForPush':
          prompts++;
          permission = 'granted';
          return true;
        case 'registerIfAuthorized':
          return permission == 'granted';
      }
      return null;
    });
    addTearDown(
      () => messenger.setMockMethodCallHandler(kPushMethodChannel, null),
    );
  });

  Future<PushService> open(WidgetTester tester, {Widget? home}) async {
    final push = PushService(
      FakeApiClient((_) => null),
      directory: () async => storage,
    );
    await push.registerForPush();
    await tester.pumpWidget(const SizedBox());
    await pumpSettingsPage(
      tester,
      home ?? const NotificationOffer(child: Text('Dashboard')),
      locale: const Locale('en'),
      overrides: [pushServiceProvider.overrideWithValue(push)],
    );
    return push;
  }

  final offer = find.text('Turn on notifications?');

  testWidgets('the first dashboard offers, and Turn on shows the prompt', (
    tester,
  ) async {
    await open(tester);
    expect(offer, findsOneWidget);
    expect(prompts, 0);

    await tester.tap(find.text('Turn on'));
    await tester.pumpAndSettle();

    expect(offer, findsNothing);
    expect(prompts, 1);
  });

  testWidgets('Not now keeps the prompt for the next saved meal', (
    tester,
  ) async {
    final push = await open(tester);
    await tester.tap(find.text('Not now'));
    await tester.pumpAndSettle();
    expect(prompts, 0);

    await push.askPermission();
    expect(prompts, 1);
  });

  testWidgets('the offer comes once per install', (tester) async {
    await open(tester);
    await tester.tap(find.text('Not now'));
    await tester.pumpAndSettle();

    await open(tester);
    expect(offer, findsNothing);
  });

  for (final state in ['granted', 'blocked', null]) {
    testWidgets('no offer when the phone reports $state', (tester) async {
      permission = state;
      await open(tester);
      expect(offer, findsNothing);
    });
  }

  testWidgets('a hidden dashboard waits for its next open', (tester) async {
    await open(
      tester,
      home: const TickerMode(
        enabled: false,
        child: NotificationOffer(child: Text('Dashboard')),
      ),
    );
    expect(offer, findsNothing);

    await open(tester);
    expect(offer, findsOneWidget);
  });

  Future<(GoRouter, PushService)> openRoutes(
    WidgetTester tester,
    ValueNotifier<bool> loaded,
  ) async {
    final push = PushService(
      FakeApiClient((_) => null),
      directory: () async => storage,
    );
    await push.registerForPush();
    final router = GoRouter(
      initialLocation: '/dashboard',
      routes: [
        GoRoute(
          path: '/dashboard',
          builder:
              (_, __) => ValueListenableBuilder(
                valueListenable: loaded,
                builder:
                    (_, ready, __) =>
                        ready
                            ? const NotificationOffer(child: Text('Dashboard'))
                            : const SizedBox(),
              ),
        ),
        GoRoute(path: '/logging', builder: (_, __) => const Text('Log')),
        GoRoute(path: '/circle/invite', builder: (_, __) => const Text('Hi')),
      ],
    );
    addTearDown(router.dispose);
    await tester.pumpWidget(
      ProviderScope(
        overrides: [pushServiceProvider.overrideWithValue(push)],
        child: EasyLocalization(
          supportedLocales: const [Locale('en')],
          path: 'assets/l10n',
          assetLoader: const FsL10nLoader(),
          child: Builder(
            builder:
                (context) => MaterialApp.router(
                  routerConfig: router,
                  localizationsDelegates: context.localizationDelegates,
                  supportedLocales: context.supportedLocales,
                  locale: context.locale,
                ),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
    return (router, push);
  }

  testWidgets('a dashboard opened under Log offers once Log is closed', (
    tester,
  ) async {
    final loaded = ValueNotifier(false);
    final (router, _) = await openRoutes(tester, loaded);
    router.push('/logging');
    loaded.value = true;
    await tester.pumpAndSettle();
    expect(find.text('Log'), findsOneWidget);
    expect(offer, findsNothing);

    router.pop();
    await tester.pumpAndSettle();
    expect(offer, findsOneWidget);
  });

  testWidgets('a dashboard sliding away for an invite does not offer', (
    tester,
  ) async {
    final loaded = ValueNotifier(false);
    final (router, _) = await openRoutes(tester, loaded);
    router.go('/circle/invite');
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 50));
    loaded.value = true;
    await tester.pump();
    expect(find.text('Dashboard'), findsOneWidget);
    await tester.pumpAndSettle();
    expect(offer, findsNothing);

    router.go('/dashboard');
    await tester.pumpAndSettle();
    expect(offer, findsOneWidget);
  });

  testWidgets('a meal saved while the offer is open does not prompt over it', (
    tester,
  ) async {
    final push = await open(tester);
    await push.askPermission();
    expect(prompts, 0);

    await tester.tap(find.text('Turn on'));
    await tester.pumpAndSettle();
    expect(prompts, 1);
  });

  testWidgets('an invite that closes the offer leaves the next save asking', (
    tester,
  ) async {
    final (router, push) = await openRoutes(tester, ValueNotifier(true));
    expect(offer, findsOneWidget);
    router.go('/circle/invite');
    await tester.pumpAndSettle();
    expect(offer, findsNothing);

    await push.askPermission();
    expect(prompts, 1);
  });

  test('no offer once the prompt has been asked for', () async {
    final push = PushService(
      FakeApiClient((_) => null),
      directory: () async => storage,
    );
    await push.registerForPush();
    await push.askPermission();
    permission = 'canAsk';
    expect(await push.takeFirstOpenOffer(stillShown: () => true), isFalse);
  });

  test('leaving the dashboard during the lookup keeps the offer', () async {
    final push = PushService(
      FakeApiClient((_) => null),
      directory: () async => storage,
    );
    expect(await push.takeFirstOpenOffer(stillShown: () => false), isFalse);
    expect(await push.takeFirstOpenOffer(stillShown: () => true), isTrue);
    expect(await push.takeFirstOpenOffer(stillShown: () => true), isFalse);
  });
}
