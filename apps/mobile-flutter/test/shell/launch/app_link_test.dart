import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:kallo_mobile/router.dart';
import 'package:kallo_mobile/router_redirect.dart';
import 'package:kallo_mobile/shell/launch/app_link.dart';

const _en = 'https://kallo.fit/en/logging';
const _vi = 'https://kallo.fit/vi/logging';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  final messenger =
      TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger;
  const messages = MethodChannel('com.llfbandit.app_links/messages');
  const events = EventChannel('com.llfbandit.app_links/events');
  late MockStreamHandlerEventSink stream;
  late Completer<String?> initial;
  late GoRouter router;
  late ProviderContainer container;
  var loading = true;
  var signedIn = true;
  var onboarding = false;

  test('localized email buttons resolve to the intended native route', () {
    for (final locale in ['en', 'vi']) {
      for (final path in ['dashboard', 'logging', 'circle']) {
        final url = 'https://kallo.fit/$locale/$path';
        for (final link in [url, '$url?utm_source=email#log']) {
          expect(appLinkDestination(Uri.parse(link)), '/$path', reason: link);
        }
      }
    }
  });

  test('unrelated URLs never open an app destination', () {
    for (final url in [
      'http://kallo.fit/en/logging',
      'https://kallo.fit.example/en/logging',
      'https://example@kallo.fit/en/logging',
      'https://kallo.fit:8443/en/logging',
      'https://kallo.fit/logging',
      'https://kallo.fit/fr/logging',
      'https://kallo.fit/en/logging-more',
      '$_en/',
      '$_vi/123',
      'https://kallo.fit/en/invite/logging',
      'https://kallo.fit/en/circle/invite/sam',
      'https://kallo.fit/vi/circle/123',
      'https://kallo.fit/en/dashboard/settings',
      'https://kallo.fit/fr/circle',
      'https://kallo.fit/dashboard',
      'https://kallo.fit/vi/circle/',
      'nham://invite/logging',
      'nham://today',
      'nham://auth-callback',
    ]) {
      expect(appLinkDestination(Uri.parse(url)), isNull, reason: url);
    }
  });

  Future<void> boot(WidgetTester tester) async {
    initial = Completer<String?>();
    messenger.setMockMethodCallHandler(messages, (_) => initial.future);
    messenger.setMockStreamHandler(
      events,
      MockStreamHandler.inline(
        onListen: (_, sink) {
          stream = sink;
        },
      ),
    );
    router = GoRouter(
      redirect:
          (_, state) => resolveRedirect(
            location: state.matchedLocation,
            sessionLoading: loading,
            signedIn: signedIn,
            draft: (loading: false, value: null),
            firstSession: onboarding,
            dismissed: false,
            onboarding: (force: onboarding, loading: false),
            pendingInvite: null,
          ),
      routes: [
        for (final path in [
          '/',
          '/dashboard',
          '/nutrition',
          '/circle',
          '/logging',
          '/start',
          '/sign-in',
          '/onboarding',
        ])
          GoRoute(path: path, builder: (_, _) => Text(path)),
      ],
    );
    container = ProviderContainer(
      overrides: [routerProvider.overrideWithValue(router)],
    );
    container.read(appLinkProvider);
    addTearDown(() async {
      container.dispose();
      router.dispose();
      await tester.pump();
      messenger.setMockStreamHandler(events, null);
      messenger.setMockMethodCallHandler(messages, null);
      loading = signedIn = true;
      onboarding = false;
    });
    await tester.pumpWidget(MaterialApp.router(routerConfig: router));
    await tester.pumpAndSettle();
  }

  testWidgets('cold launch waits for session and Back returns to Today', (
    tester,
  ) async {
    await boot(tester);
    initial.complete(_vi);
    await tester.pumpAndSettle();
    expect(router.state.matchedLocation, '/');
    loading = false;
    router.refresh();
    await tester.pumpAndSettle();
    expect(find.text('/logging'), findsOneWidget);
    stream.success(_vi);
    await tester.pumpAndSettle();
    router.pop();
    await tester.pumpAndSettle();
    expect(find.text('/dashboard'), findsOneWidget);
    expect(router.canPop(), isFalse);
  });

  testWidgets('warm taps preserve the tab and supersede a late launch link', (
    tester,
  ) async {
    loading = false;
    await boot(tester);
    router.go('/nutrition');
    await tester.pumpAndSettle();
    stream.success('nham://today');
    await tester.pumpAndSettle();
    initial.complete(_vi);
    await tester.pumpAndSettle();
    expect(find.text('/nutrition'), findsOneWidget);
    for (final link in [_en, _vi]) {
      stream.success(link);
      await tester.pumpAndSettle();
      expect(find.text('/logging'), findsOneWidget);
      router.pop();
      await tester.pumpAndSettle();
      expect(find.text('/nutrition'), findsOneWidget);
    }
  });

  testWidgets('cold Circle link waits for the session, then switches tabs', (
    tester,
  ) async {
    await boot(tester);
    initial.complete('https://kallo.fit/vi/circle');
    await tester.pumpAndSettle();
    expect(router.state.matchedLocation, '/');
    loading = false;
    router.refresh();
    await tester.pumpAndSettle();
    expect(find.text('/circle'), findsOneWidget);
    expect(router.canPop(), isFalse);
    stream.success('https://kallo.fit/en/dashboard');
    await tester.pumpAndSettle();
    expect(find.text('/dashboard'), findsOneWidget);
    expect(router.canPop(), isFalse);
  });

  testWidgets('the latest button wins during sign-in', (tester) async {
    loading = signedIn = false;
    await boot(tester);
    initial.complete('https://kallo.fit/vi/dashboard');
    await tester.pumpAndSettle();
    expect(find.text('/sign-in'), findsOneWidget);
    stream.success('https://kallo.fit/en/circle');
    await tester.pumpAndSettle();
    stream.success('nham://auth-callback?code=fixture');
    await tester.pumpAndSettle();
    signedIn = true;
    router.refresh();
    await tester.pumpAndSettle();
    expect(find.text('/circle'), findsOneWidget);
    expect(router.canPop(), isFalse);
  });

  testWidgets('signed out waits through the callback until sign-in', (
    tester,
  ) async {
    loading = signedIn = false;
    await boot(tester);
    initial.complete(_en);
    await tester.pumpAndSettle();
    expect(find.text('/sign-in'), findsOneWidget);
    stream.success('nham://auth-callback?code=fixture');
    await tester.pumpAndSettle();
    signedIn = true;
    router.refresh();
    await tester.pumpAndSettle();
    expect(find.text('/logging'), findsOneWidget);
  });

  testWidgets('backing out of sign-in cancels the request', (tester) async {
    loading = signedIn = false;
    await boot(tester);
    initial.complete(_vi);
    await tester.pumpAndSettle();
    router.pop();
    await tester.pumpAndSettle();
    expect(find.text('/start'), findsOneWidget);
    signedIn = true;
    router.refresh();
    await tester.pumpAndSettle();
    expect(find.text('/dashboard'), findsOneWidget);
  });

  testWidgets('a first session still goes through onboarding', (tester) async {
    onboarding = true;
    await boot(tester);
    stream.success(_en);
    await tester.pumpAndSettle();
    loading = false;
    router.refresh();
    await tester.pumpAndSettle();
    expect(find.text('/onboarding'), findsOneWidget);
    expect(router.canPop(), isFalse);
  });
}
