import 'dart:async';

import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:kallo_mobile/features/settings/widgets/account/sign_out_row.dart';
import 'package:kallo_mobile/services/auth/session_provider.dart';
import 'package:kallo_mobile/services/http/api_client.dart';
import 'package:kallo_mobile/services/push/push_service.dart';
import 'package:supabase_flutter/supabase_flutter.dart'
    show GoTrueClient, Session, User;

import '../../l10n_test_loader.dart';

/// Records the order of the two calls sign-out makes, which is the whole point:
/// the token release must ride the session's Bearer token, so it has to happen
/// BEFORE the session is torn down.
final List<String> _calls = [];

class _FakePushService extends PushService {
  _FakePushService() : super(ApiClient());

  final released = Completer<void>();

  @override
  Future<void> unregister() {
    _calls.add('unregister');
    return released.future;
  }
}

class _FakeAuthController extends AuthController {
  // autoRefreshToken off: its ticker outlives the widget tree and trips the
  // test binding's pending-timer invariant.
  _FakeAuthController()
    : super(GoTrueClient(url: 'http://localhost', autoRefreshToken: false));

  @override
  Future<void> signOut() async => _calls.add('signOut');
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

  setUp(_calls.clear);

  Future<_FakePushService> startSignOut(
    WidgetTester tester,
    Session Function() session,
  ) async {
    final push = _FakePushService();
    final router = GoRouter(
      routes: [
        GoRoute(path: '/', builder: (_, __) => const SignOutRow()),
        GoRoute(path: '/sign-in', builder: (_, __) => const SizedBox.shrink()),
      ],
    );
    addTearDown(router.dispose);

    await tester.pumpWidget(
      EasyLocalization(
        supportedLocales: const [Locale('en')],
        path: 'assets/l10n',
        fallbackLocale: const Locale('en'),
        assetLoader: const FsL10nLoader(),
        child: Builder(
          builder:
              (context) => ProviderScope(
                overrides: [
                  pushServiceProvider.overrideWithValue(push),
                  currentSessionReaderProvider.overrideWithValue(session),
                  authControllerProvider.overrideWithValue(
                    _FakeAuthController(),
                  ),
                ],
                child: MaterialApp.router(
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

    await tester.tap(find.byType(SignOutRow));
    await tester.pumpAndSettle();

    // The confirm dialog repeats the row's label; the dialog's copy is last.
    await tester.tap(find.text(tr('settings.account.signOut')).last);
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 500));

    expect(_calls, ['unregister']);
    return push;
  }

  Session sessionFor(String id) => Session(
    accessToken: 'token',
    tokenType: 'bearer',
    user: User(
      id: id,
      appMetadata: const {},
      userMetadata: const {},
      aud: 'authenticated',
      createdAt: '2026-07-28T00:00:00.000Z',
    ),
  );

  testWidgets('sign-out finishes after leaving Settings during token release', (
    tester,
  ) async {
    final push = await startSignOut(tester, () => sessionFor('first'));
    final router = GoRouter.of(tester.element(find.byType(SignOutRow)));
    router.go('/sign-in');
    await tester.pumpAndSettle();
    expect(find.byType(SignOutRow), findsNothing);
    push.released.complete();
    await tester.pumpAndSettle();
    expect(_calls, ['unregister', 'signOut']);
  });

  testWidgets('a delayed release cannot sign out the next account', (
    tester,
  ) async {
    var session = sessionFor('first');
    final push = await startSignOut(tester, () => session);
    session = sessionFor('second');
    push.released.complete();
    await tester.pumpAndSettle();
    expect(_calls, ['unregister']);
  });
}
