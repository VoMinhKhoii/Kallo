import 'dart:io';

import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:kallo_mobile/features/notifications/widgets/notification_offer.dart';
import 'package:kallo_mobile/services/push/push_channel.dart';
import 'package:kallo_mobile/services/push/push_service.dart';

import '../../l10n_test_loader.dart';
import '../circle/circle_feed_test_support.dart';
import '../onboarding/onboarding_test_support.dart';
import '../settings/settings_test_support.dart';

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

  testWidgets('a dashboard opened under Log offers once Log is closed', (
    tester,
  ) async {
    final push = PushService(
      FakeApiClient((_) => null),
      directory: () async => storage,
    );
    await push.registerForPush();
    permission = null;
    final router = GoRouter(
      routes: [
        GoRoute(
          path: '/',
          builder: (_, __) => const NotificationOffer(child: Text('Dashboard')),
        ),
        GoRoute(path: '/logging', builder: (_, __) => const Text('Log')),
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
    router.push('/logging');
    await tester.pumpAndSettle();
    permission = 'canAsk';
    expect(find.text('Log'), findsOneWidget);
    expect(offer, findsNothing);

    router.pop();
    await tester.pumpAndSettle();
    expect(offer, findsOneWidget);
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
