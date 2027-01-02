import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/services/health/health_api.dart';
import 'package:kallo_mobile/services/health/health_settings_store.dart';
import 'package:kallo_mobile/features/settings/screens/health_screen.dart';
import 'package:kallo_mobile/services/auth/session_provider.dart';
import 'package:kallo_mobile/services/health/health_models.dart';
import 'package:kallo_mobile/shared/widgets/form/kallo_switch.dart';

import '../../l10n_test_loader.dart';
import '../onboarding/onboarding_test_support.dart';
import '../../services/health/health_test_support.dart';
import 'settings_test_support.dart';

void main() {
  setUpAll(() => initOnboardingTest(fonts: false));
  setUpL10nBinding();

  late FakePhone phone;
  late FakeServer server;
  late MemoryHealthStore store;

  setUp(() {
    phone = FakePhone()..plugIn();
    server = FakeServer();
    store = MemoryHealthStore();
  });

  Future<void> open(
    WidgetTester tester, {
    Locale locale = const Locale('en'),
  }) => pumpSettingsPage(
    tester,
    const HealthScreen(),
    locale: locale,
    overrides: [
      signedInUserIdProvider.overrideWithValue(testUserId),
      healthApiProvider.overrideWithValue(server),
      healthSettingsStoreProvider.overrideWithValue(store),
    ],
  );

  Finder toggle(String label) => find.byWidgetPredicate(
    (widget) => widget is KalloSwitch && widget.semanticLabel == label,
  );

  bool isOn(WidgetTester tester, String label) =>
      tester.widget<KalloSwitch>(toggle(label)).value;

  const ios = TargetPlatformVariant({TargetPlatform.iOS});
  const android = TargetPlatformVariant({TargetPlatform.android});

  testWidgets('everything starts off, and nothing is asked', (tester) async {
    await open(tester);
    expect(find.text('Apple Health'), findsOneWidget);
    for (final label in [
      'Send meals',
      'Sync weight both ways',
      'Save daily steps',
    ]) {
      expect(isOn(tester, label), isFalse);
    }
    expect(phone.methods, isNot(contains('requestAccess')));
  }, variant: ios);

  testWidgets('turning a part on asks for that part and starts it', (
    tester,
  ) async {
    await open(tester);
    await tester.tap(toggle('Send meals'));
    await tester.pumpAndSettle();
    final ask = phone.calls.singleWhere((c) => c.method == 'requestAccess');
    expect(ask.arguments, {
      'kinds': ['meals'],
    });
    expect(isOn(tester, 'Send meals'), isTrue);
    expect(store.settings.on, {HealthKind.meals});
    expect(server.windows, hasLength(1));
  }, variant: ios);

  testWidgets(
    'a refusal turns the switch back off and says where to allow it',
    (tester) async {
      phone.access['meals'] = 'denied';
      await open(tester);
      await tester.tap(toggle('Send meals'));
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 400));
      expect(isOn(tester, 'Send meals'), isFalse);
      expect(find.text('Allow Kallo in the Health app first'), findsOneWidget);
      expect(store.settings.on, isEmpty);
      await tester.pump(const Duration(seconds: 6));
    },
    variant: ios,
  );

  testWidgets('access taken away later shows the switch as off', (
    tester,
  ) async {
    store.settings = const HealthSettings(on: {HealthKind.meals});
    phone.access['meals'] = 'denied';
    await open(tester);
    expect(isOn(tester, 'Send meals'), isFalse);
  }, variant: ios);

  testWidgets('steps show today’s total, or that there is none', (
    tester,
  ) async {
    store.settings = const HealthSettings(on: {HealthKind.steps});
    await open(tester);
    expect(find.text('None yet'), findsOneWidget);

    phone.steps = [
      {'date': '2027-01-02', 'steps': 6214},
    ];
    await tester.pumpWidget(const SizedBox());
    await open(tester);
    expect(find.text('6,214'), findsOneWidget);
  }, variant: ios);

  testWidgets('Android can open Health Connect’s own settings', (tester) async {
    await open(tester);
    expect(find.text('Health Connect'), findsOneWidget);
    await tester.tap(find.text('Manage access'));
    expect(phone.methods, contains('openHealthSettings'));
  }, variant: android);
}
