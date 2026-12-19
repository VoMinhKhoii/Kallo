import 'dart:async';

import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:supabase_flutter/supabase_flutter.dart' show GoTrueClient;

import 'package:kallo_mobile/features/settings/logic/delete_subscription_warning.dart';
import 'package:kallo_mobile/features/settings/screens/account_delete_screen.dart';
import 'package:kallo_mobile/models/http/api_error.dart';
import 'package:kallo_mobile/services/auth/session_provider.dart';
import 'package:kallo_mobile/services/billing/entitlements_provider.dart';
import 'package:kallo_mobile/services/http/api_client.dart';
import 'package:kallo_mobile/shell/kallo_app_theme.dart';

import '../../../l10n_test_loader.dart';
import '../../onboarding/onboarding_test_support.dart';

class _DeleteApi extends ApiClient {
  var deletes = 0;
  Completer<void>? gate;
  bool fails = true;

  @override
  Future<void> deleteAccount() async {
    deletes += 1;
    await gate?.future;
    if (fails) {
      throw ApiError('SERVICE_UNAVAILABLE', 503, false, 'Unavailable');
    }
  }
}

class _Auth extends AuthController {
  _Auth()
    : super(GoTrueClient(url: 'http://localhost', autoRefreshToken: false));

  var checks = 0;
  var signOuts = 0;
  Object? accountId = testUserId;
  bool signOutFails = false;

  @override
  Future<String?> fetchAccountId() async {
    checks += 1;
    final id = accountId;
    if (id is Exception) throw id;
    return id as String?;
  }

  @override
  Future<void> signOut() async {
    signOuts += 1;
    if (signOutFails) throw StateError('offline');
  }
}

Future<void> _pump(
  WidgetTester tester,
  _DeleteApi api,
  _Auth auth, {
  Size size = const Size(390, 844),
  Locale locale = const Locale('en'),
}) async {
  tester.view.physicalSize = size;
  tester.view.devicePixelRatio = 1.0;
  addTearDown(tester.view.reset);
  final router = GoRouter(
    routes: [
      GoRoute(path: '/', builder: (_, __) => const AccountDeleteScreen()),
      GoRoute(
        path: '/sign-in',
        builder: (_, __) => const Scaffold(body: Text('signed-out')),
      ),
    ],
  );
  await tester.pumpWidget(
    ProviderScope(
      overrides: [
        apiClientProvider.overrideWithValue(api),
        authControllerProvider.overrideWithValue(auth),
        currentSessionProvider.overrideWithValue(testSession()),
        entitlementsUserIdProvider.overrideWithValue(null),
      ],
      child: EasyLocalization(
        supportedLocales: const [Locale('en'), Locale('vi')],
        startLocale: locale,
        path: 'assets/l10n',
        fallbackLocale: const Locale('en'),
        assetLoader: const FsL10nLoader(),
        child: Builder(
          builder:
              (context) => MaterialApp.router(
                debugShowCheckedModeBanner: false,
                theme: kalloAppTheme(),
                localizationsDelegates: context.localizationDelegates,
                supportedLocales: context.supportedLocales,
                locale: context.locale,
                routerConfig: router,
              ),
        ),
      ),
    ),
  );
  await tester.pumpAndSettle();
}

Finder get _action => find.text(tr('settings.account.deleteConfirmAction'));

Future<void> _attempt(WidgetTester tester) async {
  await tester.ensureVisible(_action);
  await tester.pumpAndSettle();
  await tester.tap(_action);
  await tester.pumpAndSettle();
}

Future<void> _typeWord(WidgetTester tester) async {
  await tester.enterText(
    find.byType(EditableText),
    tr('settings.account.deleteConfirmWord'),
  );
  await tester.pump();
}

void main() {
  setUpAll(() => initOnboardingTest(fonts: false));

  testWidgets('a failed deletion keeps the word and says so above the action', (
    tester,
  ) async {
    final api = _DeleteApi();
    final auth = _Auth();
    await _pump(tester, api, auth);
    expect(
      find.text(tr(deleteSubscriptionWarningKey(managementStore: null))),
      findsOneWidget,
    );

    await _typeWord(tester);
    await _attempt(tester);

    expect(api.deletes, 1);
    expect(auth.checks, 0);
    final notice = find.text(tr('settings.account.deleteUnconfirmed'));
    expect(notice, findsOneWidget);
    expect(tester.widget<Text>(notice).textAlign, TextAlign.center);
    expect(
      tester.getBottomLeft(notice).dy,
      lessThan(tester.getTopLeft(_action).dy),
    );
    expect(find.text(tr('settings.account.deleteError')), findsNothing);
    expect(find.text(tr('settings.account.deleteConfirmWord')), findsWidgets);
    expect(
      tester.widget<EditableText>(find.byType(EditableText)).controller.text,
      tr('settings.account.deleteConfirmWord'),
    );
  });

  testWidgets('one tap sends one deletion while it runs', (tester) async {
    final api = _DeleteApi()..gate = Completer<void>();
    await _pump(tester, api, _Auth());
    await _typeWord(tester);

    final button = tester.getCenter(_action);
    await tester.tapAt(button);
    await tester.pump();
    await tester.tapAt(button);
    await tester.pump();
    expect(api.deletes, 1);

    api.gate!.complete();
    await tester.pumpAndSettle();
    expect(api.deletes, 1);
  });

  testWidgets('a repeat first checks the same account still exists', (
    tester,
  ) async {
    final api = _DeleteApi();
    final auth = _Auth();
    await _pump(tester, api, auth);
    await _typeWord(tester);
    await _attempt(tester);

    api.fails = false;
    await _attempt(tester);
    expect(auth.checks, 1);
    expect(api.deletes, 2);
    expect(auth.signOuts, 1);
    expect(find.text('signed-out'), findsOneWidget);
  });

  for (final (name, answer) in [
    ('an unreadable account', Exception('offline') as Object?),
    ('another account', 'someone-else' as Object?),
    ('no account', null),
  ]) {
    testWidgets('a repeat is blocked when the check finds $name', (
      tester,
    ) async {
      final api = _DeleteApi();
      final auth = _Auth();
      await _pump(tester, api, auth);
      await _typeWord(tester);
      await _attempt(tester);

      auth.accountId = answer;
      api.fails = false;
      await _attempt(tester);
      expect(auth.checks, 1);
      expect(api.deletes, 1);
      expect(
        find.text(tr('settings.account.deleteUnverified')),
        findsOneWidget,
      );
      expect(find.text('signed-out'), findsNothing);
    });
  }

  testWidgets('a confirmed deletion stays confirmed when sign-out fails', (
    tester,
  ) async {
    final api = _DeleteApi()..fails = false;
    final auth = _Auth()..signOutFails = true;
    await _pump(tester, api, auth);
    await _typeWord(tester);
    await _attempt(tester);

    expect(api.deletes, 1);
    expect(auth.signOuts, 1);
    expect(auth.checks, 0);
    expect(find.text('signed-out'), findsOneWidget);
  });

  testWidgets('Vietnamese at 320×568 scrolls to the notice and the action', (
    tester,
  ) async {
    final api = _DeleteApi();
    await _pump(
      tester,
      api,
      _Auth(),
      size: const Size(320, 568),
      locale: const Locale('vi'),
    );
    await _typeWord(tester);
    await _attempt(tester);
    expect(api.deletes, 1);
    expect(tester.takeException(), isNull);

    await tester.ensureVisible(_action);
    await tester.pumpAndSettle();
    final notice = find.text(
      'Chưa thể xác nhận việc xoá tài khoản. '
      'Hãy kiểm tra tài khoản trước khi thử lại.',
    );
    expect(notice, findsOneWidget);
    expect(tester.getBottomLeft(_action).dy, lessThanOrEqualTo(568));
    expect(tester.getTopLeft(notice).dy, greaterThanOrEqualTo(0));
  });
}
