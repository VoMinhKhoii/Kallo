import 'package:flutter/cupertino.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/features/onboarding/data/profile_row.dart';
import 'package:kallo_mobile/features/onboarding/providers/onboarding_providers.dart';
import 'package:kallo_mobile/features/settings/screens/settings_screen.dart';
import 'package:kallo_mobile/services/auth/session_provider.dart';
import 'package:kallo_mobile/services/billing/entitlements_provider.dart';
import 'package:kallo_mobile/services/http/api_client.dart';
import 'package:kallo_mobile/services/push/push_channel.dart';
import 'package:kallo_mobile/services/push/push_service.dart';
import 'package:kallo_mobile/shared/widgets/form/kallo_switch.dart';

import '../../circle/circle_feed_test_support.dart';
import '../../onboarding/onboarding_test_support.dart';
import '../settings_test_support.dart';

class _Api extends FakeApiClient {
  _Api() : super((_) => <String, dynamic>{});

  final saved = <Object?>[];

  @override
  Future<T> put<T>(String path, [Object? body]) async {
    saved.add(body);
    return body as T;
  }
}

void main() {
  setUpAll(() => initOnboardingTest(fonts: false));

  late String? permission;
  late bool answer;
  late List<String> calls;
  late _Api api;
  late PushService push;

  setUp(() {
    calls = [];
    api = _Api();
    final messenger =
        TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger;
    messenger.setMockMethodCallHandler(kPushMethodChannel, (call) async {
      calls.add(call.method);
      if (call.method == 'getPermission') return permission;
      if (call.method == 'registerForPush') {
        permission = answer ? 'granted' : 'blocked';
        return answer;
      }
      return null;
    });
    addTearDown(
      () => messenger.setMockMethodCallHandler(kPushMethodChannel, null),
    );
  });

  final row = find.byWidgetPredicate(
    (widget) =>
        widget is KalloSwitch && widget.semanticLabel == 'Meal reminders',
  );
  bool isOn(WidgetTester tester) => tester.widget<KalloSwitch>(row).value;

  Future<void> pump(WidgetTester tester) async {
    push = PushService(api);
    await push.registerForPush();
    calls.clear();
    await pumpSettingsPage(
      tester,
      const SettingsScreen(),
      locale: const Locale('en'),
      overrides: [
        apiClientProvider.overrideWithValue(api),
        pushServiceProvider.overrideWithValue(push),
        currentSessionProvider.overrideWithValue(testSession()),
        entitlementsUserIdProvider.overrideWithValue(testUserId),
        onboardingResumeProvider.overrideWithValue(false),
        profileProvider.overrideWith(
          (ref) async => const ProfileRow({
            ...kFullProfile,
            'autoShareToCircle': false,
            'mealRemindersEnabled': true,
            'userId': testUserId,
          }),
        ),
      ],
    );
    await tester.ensureVisible(row);
    await tester.pumpAndSettle();
  }

  Future<void> toggle(WidgetTester tester) async {
    await tester.tap(row);
    await tester.pumpAndSettle();
  }

  for (final state in ['granted', null]) {
    testWidgets('shows the saved choice when the phone reports $state', (
      tester,
    ) async {
      permission = state;
      await pump(tester);
      expect(isOn(tester), isTrue);
    });
  }

  for (final allowed in [true, false]) {
    testWidgets('turning on asks the phone once (answer: $allowed)', (
      tester,
    ) async {
      permission = 'canAsk';
      answer = allowed;
      await pump(tester);
      expect(isOn(tester), isFalse);

      await toggle(tester);

      expect(api.saved, [
        {'mealReminders': true},
      ]);
      expect(calls.where((call) => call == 'registerForPush'), hasLength(1));
      expect(calls, isNot(contains('openSettings')));
      expect(isOn(tester), allowed);
    });
  }

  testWidgets('after a No, turning on opens the phone settings', (
    tester,
  ) async {
    permission = 'blocked';
    await pump(tester);
    expect(isOn(tester), isFalse);

    await toggle(tester);

    expect(calls, contains('openSettings'));
    expect(calls, isNot(contains('registerForPush')));
    expect(isOn(tester), isFalse);
  });

  testWidgets('turning off never touches the phone permission', (tester) async {
    permission = 'granted';
    await pump(tester);

    await toggle(tester);

    expect(api.saved, [
      {'mealReminders': false},
    ]);
    expect(calls, isNot(contains('openSettings')));
    expect(isOn(tester), isFalse);
  });

  testWidgets('signing out during the save leaves the phone alone', (
    tester,
  ) async {
    permission = 'blocked';
    await pump(tester);
    await push.unregister();

    await toggle(tester);

    expect(api.saved, hasLength(1));
    expect(calls, isNot(contains('openSettings')));
    expect(calls, isNot(contains('registerForPush')));
  });
}
