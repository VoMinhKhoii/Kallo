import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/cupertino.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:webview_flutter_platform_interface/webview_flutter_platform_interface.dart';

import 'package:kallo_mobile/features/auth/providers/auth_form_controller.dart';
import 'package:kallo_mobile/features/auth/widgets/auth_submit_button.dart';
import 'package:kallo_mobile/features/auth/widgets/email_auth_form.dart';

import '../../l10n_test_loader.dart';

final _provider =
    StateNotifierProvider.autoDispose<AuthFormController, AuthFormState>(
      AuthFormController.new,
    );

class _FakeWebView extends WebViewPlatform {
  late JavaScriptChannelParams channel;

  void post(String message) =>
      channel.onMessageReceived(JavaScriptMessage(message: message));

  @override
  PlatformWebViewController createPlatformWebViewController(
    PlatformWebViewControllerCreationParams params,
  ) => _FakeController(params, this);

  @override
  PlatformNavigationDelegate createPlatformNavigationDelegate(
    PlatformNavigationDelegateCreationParams params,
  ) => _FakeNavigationDelegate(params);

  @override
  PlatformWebViewWidget createPlatformWebViewWidget(
    PlatformWebViewWidgetCreationParams params,
  ) => _FakeWidget(params);
}

class _FakeController extends PlatformWebViewController {
  _FakeController(super.params, this.platform) : super.implementation();

  final _FakeWebView platform;

  @override
  Future<void> addJavaScriptChannel(JavaScriptChannelParams params) async =>
      platform.channel = params;

  @override
  Future<void> setJavaScriptMode(JavaScriptMode mode) async {}

  @override
  Future<void> setBackgroundColor(Color color) async {}

  @override
  Future<void> setPlatformNavigationDelegate(
    PlatformNavigationDelegate handler,
  ) async {}

  @override
  Future<void> loadRequest(LoadRequestParams params) async {}
}

class _FakeNavigationDelegate extends PlatformNavigationDelegate {
  _FakeNavigationDelegate(super.params) : super.implementation();

  @override
  Future<void> setOnNavigationRequest(
    NavigationRequestCallback onNavigationRequest,
  ) async {}

  @override
  Future<void> setOnWebResourceError(
    WebResourceErrorCallback onWebResourceError,
  ) async {}

  @override
  Future<void> setOnHttpError(HttpResponseErrorCallback onHttpError) async {}
}

class _FakeWidget extends PlatformWebViewWidget {
  _FakeWidget(super.params) : super.implementation();

  @override
  Widget build(BuildContext context) => const SizedBox.expand();
}

Widget _app() => ProviderScope(
  child: EasyLocalization(
    supportedLocales: const [Locale('en')],
    path: 'assets/l10n',
    fallbackLocale: const Locale('en'),
    assetLoader: const FsL10nLoader(),
    child: Builder(
      builder:
          (context) => MaterialApp(
            localizationsDelegates: context.localizationDelegates,
            supportedLocales: context.supportedLocales,
            locale: context.locale,
            home: Scaffold(body: EmailAuthForm(provider: _provider)),
          ),
    ),
  ),
);

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  late _FakeWebView web;

  setUpAll(() async {
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(
          const MethodChannel('plugins.flutter.io/shared_preferences'),
          (call) async => call.method == 'getAll' ? <String, Object>{} : null,
        );
    await EasyLocalization.ensureInitialized();
  });

  setUp(() => WebViewPlatform.instance = web = _FakeWebView());

  void expectButton(
    WidgetTester tester, {
    required String label,
    required bool spinner,
    required bool held,
  }) {
    final button = tester.widget<AuthSubmitButton>(
      find.byType(AuthSubmitButton),
    );
    expect(button.label, label);
    expect(button.busy, held);
    expect(
      find.byType(CupertinoActivityIndicator),
      spinner ? findsOneWidget : findsNothing,
    );
  }

  Future<void> open(WidgetTester tester, {String? email}) async {
    await tester.pumpWidget(_app());
    await tester.pumpAndSettle();
    if (email != null) {
      await tester.enterText(find.byType(TextField), email);
      await tester.pump();
    }
  }

  testWidgets('says it is checking while only the check holds the button', (
    tester,
  ) async {
    await open(tester);
    expectButton(tester, label: 'Send code', spinner: false, held: true);

    await tester.enterText(find.byType(TextField), 'khoi@example.com');
    await tester.pump();
    expectButton(tester, label: 'Checking…', spinner: true, held: true);

    web.post('{"type":"token","token":"tok-1"}');
    await tester.pump();
    expectButton(tester, label: 'Send code', spinner: false, held: false);
  });

  testWidgets('stops saying so when Cloudflare asks for a tap', (tester) async {
    await open(tester, email: 'khoi@example.com');
    web.post('{"type":"interactive","on":true}');
    await tester.pumpAndSettle();
    expectButton(tester, label: 'Send code', spinner: false, held: true);
  });

  testWidgets('never holds the App Review account', (tester) async {
    await open(tester, email: 'test@kallo.fit');
    expectButton(tester, label: 'Sign in', spinner: false, held: false);
  });
}
