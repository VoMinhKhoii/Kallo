import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import 'package:kallo_mobile/features/auth/providers/turnstile_controller.dart';
import 'package:kallo_mobile/features/auth/screens/email_auth_screen.dart';
import 'package:kallo_mobile/features/auth/widgets/auth_page.dart';
import 'package:kallo_mobile/features/auth/widgets/email_auth_form.dart';
import 'package:kallo_mobile/features/auth/widgets/welcome/apple_button.dart';
import 'package:kallo_mobile/features/auth/widgets/welcome/auth_legal_links.dart';
import 'package:kallo_mobile/features/auth/widgets/welcome/google_button.dart';
import 'package:kallo_mobile/features/onboarding/widgets/backdrop/step_backdrop.dart';
import 'package:kallo_mobile/services/auth/session_provider.dart';

import '../../app_fonts.dart';
import '../../l10n_test_loader.dart';

/// "Continue with email" is a ROUTE now, not a face swapped inside [AuthPage]:
/// `/sign-in/email` from the welcome screen, `/save-plan/email` from the
/// post-onboarding step. That buys two things this file guards — a real back
/// stack (the chevron pops to whichever screen pushed it) and a per-entry
/// title (someone who just built a plan has no account yet). The form under
/// the title is the same code form either way.
///
/// The routes mirror `router.dart`'s nesting; the real one is unreachable in a
/// test because it wants a Supabase client.
GoRouter _router(String initialLocation) => GoRouter(
  initialLocation: initialLocation,
  routes: [
    GoRoute(
      path: '/sign-in',
      builder: (context, state) => const Scaffold(body: AuthPage()),
      routes: [
        GoRoute(
          path: 'email',
          builder:
              (context, state) => const EmailAuthScreen(createAccount: false),
        ),
      ],
    ),
    GoRoute(
      path: '/save-plan',
      builder:
          (context, state) => const Scaffold(body: AuthPage(compact: true)),
      routes: [
        GoRoute(
          path: 'email',
          builder:
              (context, state) => const EmailAuthScreen(createAccount: true),
        ),
      ],
    ),
  ],
);

class _FailingResendAuth extends AuthController {
  _FailingResendAuth()
    : super(GoTrueClient(url: 'http://localhost', autoRefreshToken: false));

  var _sends = 0;

  @override
  Future<void> sendEmailCode({
    required String email,
    required String emailRedirectTo,
    String? captchaToken,
  }) async {
    if (_sends++ > 0) throw AuthRetryableFetchException();
  }
}

Widget _app(String initialLocation, {AuthController? auth}) {
  final router = _router(initialLocation);
  return ProviderScope(
    // A web view needs a platform the test runner does not have.
    overrides: [
      turnstileEnabledProvider.overrideWithValue(false),
      if (auth != null) authControllerProvider.overrideWithValue(auth),
    ],
    child: EasyLocalization(
      supportedLocales: const [Locale('en')],
      path: 'assets/l10n',
      fallbackLocale: const Locale('en'),
      assetLoader: const FsL10nLoader(),
      child: Builder(
        builder:
            (context) => MaterialApp.router(
              localizationsDelegates: context.localizationDelegates,
              supportedLocales: context.supportedLocales,
              locale: context.locale,
              routerConfig: router,
            ),
      ),
    ),
  );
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
    // The real font, or every glyph measures ~1em and the layout "wraps" at a
    // width it never wraps at on device.
    await loadAppFonts();
  });

  testWidgets('the email screen carries the form, BOTH social options and the '
      'legal footnote — nobody has to go back for them', (tester) async {
    // Apple is an iOS/macOS-only option, and the override has to be cleared
    // inside the body — the framework asserts on a foundation debug variable
    // still set when the test returns.
    debugDefaultTargetPlatformOverride = TargetPlatform.iOS;
    await tester.pumpWidget(_app('/sign-in/email'));
    await tester.pumpAndSettle();

    expect(find.byType(EmailAuthForm), findsOneWidget);
    expect(find.byType(AppleButton), findsOneWidget);
    expect(find.byType(GoogleButton), findsOneWidget);
    expect(find.byType(AuthLegalLinks), findsOneWidget);
    expect(find.text('or'), findsOneWidget);
    debugDefaultTargetPlatformOverride = null;
  });

  testWidgets('leaves Apple out on Android, where there is no Apple ID sheet', (
    tester,
  ) async {
    debugDefaultTargetPlatformOverride = TargetPlatform.android;
    await tester.pumpWidget(_app('/sign-in/email'));
    await tester.pumpAndSettle();

    expect(find.byType(AppleButton), findsNothing);
    expect(find.byType(GoogleButton), findsOneWidget);
    debugDefaultTargetPlatformOverride = null;
  });

  testWidgets('wears the wizard canvas, edge to edge behind the status bar', (
    tester,
  ) async {
    // `/save-plan/email` is pushed straight off `/save-plan`, so it has to
    // carry the same backdrop — and start it at y=0, not under the SafeArea,
    // or the sweep would begin with a flat band across the top.
    await tester.pumpWidget(_app('/save-plan/email'));
    await tester.pumpAndSettle();

    expect(find.byType(StepBackdrop), findsOneWidget);
    final screen = tester.getRect(find.byType(EmailAuthScreen));
    expect(tester.getRect(find.byType(StepBackdrop)), screen);
  });

  testWidgets('the form sits centred under the wordmark, and scrolls instead '
      'of overflowing once the keyboard is up', (tester) async {
    tester.view.physicalSize = const Size(402, 874);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(_app('/sign-in/email'));
    await tester.pumpAndSettle();

    // Centred: the gap above the title matches the gap under the footnote.
    final body = tester.getRect(find.byType(CustomScrollView));
    final title = tester.getRect(find.text('Welcome back'));
    final footer = tester.getRect(find.byType(AuthLegalLinks));
    expect((title.top - body.top) - (body.bottom - footer.bottom), lessThan(2));
    expect(title.top - body.top, greaterThan(40));

    // A small phone with the keyboard up: nothing overflows.
    tester.view.physicalSize = const Size(320, 568);
    tester.view.viewInsets = const FakeViewPadding(bottom: 260);
    await tester.pumpAndSettle();
    expect(tester.takeException(), isNull);
    expect(find.text('Send code'), findsOneWidget);
  });

  testWidgets('/sign-in/email greets a returning user, with the code form', (
    tester,
  ) async {
    await tester.pumpWidget(_app('/sign-in/email'));
    await tester.pumpAndSettle();

    expect(find.text('Welcome back'), findsOneWidget);
    expect(find.text('Send code'), findsOneWidget);
  });

  testWidgets('/save-plan/email reads "Create your account" — whoever just '
      'built a plan has no account yet — over the same code form', (
    tester,
  ) async {
    await tester.pumpWidget(_app('/save-plan/email'));
    await tester.pumpAndSettle();

    expect(find.text('Create your account'), findsOneWidget);
    expect(find.text('Send code'), findsOneWidget);
    expect(find.text('Password'), findsNothing);
  });

  testWidgets('back from /save-plan/email returns to /save-plan, not to the '
      'sign-in screen', (tester) async {
    await tester.pumpWidget(_app('/save-plan'));
    await tester.pumpAndSettle();

    await tester.tap(find.text('Continue with email'));
    await tester.pumpAndSettle();
    expect(find.byType(EmailAuthScreen), findsOneWidget);
    expect(find.text('Create your account'), findsOneWidget);

    await tester.tap(find.bySemanticsLabel('Back'));
    await tester.pumpAndSettle();

    expect(find.byType(EmailAuthScreen), findsNothing);
    expect(find.text('Continue with email'), findsOneWidget);
  });

  testWidgets('a failed resend on the code step says so below the code and in '
      'one brief toast', (tester) async {
    await tester.pumpWidget(_app('/sign-in/email', auth: _FailingResendAuth()));
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(TextField), 'khoi@example.com');
    await tester.pump();
    await tester.tap(find.text('Send code'));
    await tester.pumpAndSettle();
    await tester.pump(const Duration(seconds: 60));

    await tester.tap(find.text('Send a new code'));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 400));

    expect(find.text('Couldn’t send a new code.'), findsNWidgets(2));
    await tester.pump(const Duration(seconds: 4));
    await tester.pumpAndSettle();
    expect(find.text('Couldn’t send a new code.'), findsOneWidget);
    await tester.pumpWidget(const SizedBox());
  });
}
