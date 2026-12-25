import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/features/notifications/logic/push_registration.dart';
import 'package:kallo_mobile/services/auth/session_provider.dart';
import 'package:kallo_mobile/services/push/push_channel.dart';
import 'package:kallo_mobile/services/push/push_service.dart';
import 'package:supabase_flutter/supabase_flutter.dart' show Session;

import '../circle/circle_feed_test_support.dart';
import '../onboarding/onboarding_test_support.dart';

void main() {
  testWidgets('a return to the app registers only while signed in', (
    tester,
  ) async {
    var registrations = 0;
    tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(
      kPushMethodChannel,
      (call) async {
        if (call.method == 'registerIfAuthorized') registrations++;
        return null;
      },
    );
    addTearDown(
      () => tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(
        kPushMethodChannel,
        null,
      ),
    );
    final sessions = StreamController<Session?>();
    addTearDown(sessions.close);
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          sessionProvider.overrideWith((ref) => sessions.stream),
          pushServiceProvider.overrideWithValue(
            PushService(FakeApiClient((_) => null)),
          ),
        ],
        child: const PushRegistrationListener(child: SizedBox()),
      ),
    );
    Future<void> returnToApp() async {
      tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.inactive);
      tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.resumed);
      await tester.pumpAndSettle();
    }

    sessions.add(testSession());
    await tester.pumpAndSettle();
    expect(registrations, 1);
    await returnToApp();
    expect(registrations, 2);

    sessions.add(null);
    await tester.pumpAndSettle();
    await returnToApp();
    expect(registrations, 2);
  });
}
