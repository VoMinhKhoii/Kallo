import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/features/circle/screens/connect_screen.dart';

import '../../app_fonts.dart';
import 'circle_feed_test_support.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUpAll(() async {
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(
          const MethodChannel('plugins.flutter.io/shared_preferences'),
          (call) async => call.method == 'getAll' ? <String, Object>{} : null,
        );
    await EasyLocalization.ensureInitialized();
    await loadAppFonts();
  });

  testWidgets('the invite explains friendship before the single confirmation', (
    tester,
  ) async {
    const inviter = {
      'inviter': {'userId': 'friend', 'handle': 'mai', 'displayName': 'Mai'},
    };
    final api = FakeApiClient(
      (request) => switch (request.path) {
        '/api/v1/groups/invite/mai' ||
        '/api/v1/groups/invite/accept' => inviter,
        _ => readMarker(request),
      },
    );
    await pumpCircleScreen(
      tester,
      const ConnectScreen(slug: 'mai'),
      api: api,
      size: const Size(320, 568),
    );
    expect(find.text('Add Mai as a friend?'), findsOneWidget);
    expect(find.textContaining('Joining a group is separate.'), findsOneWidget);
    expect(api.requests.where((r) => r.method == 'POST'), isEmpty);

    await tester.tap(find.text('Accept friend invite'));
    await tester.pumpAndSettle();
    expect(api.requests.where((r) => r.method == 'POST').single.body, {
      'slug': 'mai',
    });
    expect(find.text('You’re now friends'), findsOneWidget);
    expect(find.text('Go to your circle'), findsOneWidget);
    expect(find.text('Accept friend invite'), findsNothing);
  });
}
