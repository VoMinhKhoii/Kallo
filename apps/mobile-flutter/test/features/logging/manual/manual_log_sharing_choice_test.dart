import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/features/logging/data/manual_log_providers.dart';
import 'package:kallo_mobile/features/logging/widgets/sheets/manual/manual_log_sheet.dart';
import 'package:kallo_mobile/features/onboarding/data/profile_row.dart';
import 'package:kallo_mobile/features/onboarding/providers/onboarding_providers.dart';
import 'package:kallo_mobile/features/privacy/widgets/auto_share_dialog.dart';
import 'package:kallo_mobile/services/auth/session_provider.dart';
import 'package:kallo_mobile/services/http/api_client.dart';

import '../../../l10n_test_loader.dart';
import 'manual_harness.dart';

class _FirstMealApi extends FakeManualApi {
  final List<String> calls = [];
  int sharingFailures = 0;
  Map<String, dynamic> profile = {
    'onboardingStep': 6,
    'autoShareToCircle': false,
    'shouldAskAutoShare': true,
  };

  @override
  Future<T> post<T>(String path, [Object? body]) {
    calls.add('POST $path');
    return super.post<T>(path, body);
  }

  @override
  Future<T> put<T>(String path, [Object? body]) async {
    final enabled = (body! as Map)['autoShareToCircle'] as bool;
    calls.add('PUT $path $enabled');
    if (sharingFailures > 0) {
      sharingFailures--;
      throw Exception('offline');
    }
    profile = {...profile, 'autoShareToCircle': enabled};
    profile['shouldAskAutoShare'] = false;
    return <String, dynamic>{'autoShareToCircle': enabled} as T;
  }
}

Future<void> _openSheet(WidgetTester tester, _FirstMealApi api) async {
  sizeTo(tester, const Size(390, 844));
  await tester.pumpWidget(
    ProviderScope(
      overrides: [
        apiClientProvider.overrideWithValue(api),
        currentSessionProvider.overrideWith((ref) => null),
        profileProvider.overrideWith(
          (ref) async => ProfileRow(Map.of(api.profile)),
        ),
        manualLogProvider.overrideWith(() => SeededManualLog(seededItems(1))),
      ],
      child: EasyLocalization(
        supportedLocales: const [Locale('en'), Locale('vi')],
        path: 'assets/l10n',
        fallbackLocale: const Locale('en'),
        startLocale: const Locale('en'),
        assetLoader: const FsL10nLoader(),
        child: Builder(
          builder:
              (context) => MaterialApp(
                localizationsDelegates: context.localizationDelegates,
                supportedLocales: context.supportedLocales,
                locale: context.locale,
                home: Scaffold(
                  body: Builder(
                    builder:
                        (c) => Center(
                          child: TextButton(
                            onPressed:
                                () => showManualLogSheet(
                                  c,
                                  userId: 'u1',
                                  date: '2026-06-12',
                                ),
                            child: const Text('open'),
                          ),
                        ),
                  ),
                ),
              ),
        ),
      ),
    ),
  );
  await tester.pumpAndSettle();
  await tester.tap(find.text('open'));
  await tester.pumpAndSettle();
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUpAll(() async {
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(
          const MethodChannel('plugins.flutter.io/shared_preferences'),
          (call) async => call.method == 'getAll' ? <String, Object>{} : null,
        );
    await EasyLocalization.ensureInitialized();
  });

  testWidgets('the sharing choice is stored before the first meal is saved', (
    tester,
  ) async {
    final api = _FirstMealApi();
    await _openSheet(tester, api);

    await tester.tap(find.text('Save'));
    await tester.pumpAndSettle();
    expect(find.byType(AutoShareDialog), findsOneWidget);
    expect(api.posts, isEmpty);

    await tester.tap(find.text('Keep meals private'));
    await tester.pumpAndSettle();

    expect(api.calls, [
      'PUT /api/v1/profile/sharing false',
      'POST /api/v1/meals/manual',
    ]);
    expect(find.text('Manual log'), findsNothing);
  });

  testWidgets('a failed choice keeps the meal unsaved and on the sheet', (
    tester,
  ) async {
    final api = _FirstMealApi()..sharingFailures = 2;
    await _openSheet(tester, api);

    await tester.tap(find.text('Save'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Enable auto-sharing'));
    await tester.pumpAndSettle();
    expect(find.byType(AutoShareDialog), findsOneWidget);

    await tester.tapAt(const Offset(195, 20));
    await tester.pumpAndSettle();

    expect(find.byType(AutoShareDialog), findsNothing);
    expect(api.posts, isEmpty);
    expect(find.text('Manual log'), findsOneWidget);
    await tester.pump(const Duration(seconds: 5));
  });
}
