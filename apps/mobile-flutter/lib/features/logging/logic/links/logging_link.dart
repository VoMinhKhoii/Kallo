import 'dart:async';

import 'package:app_links/app_links.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../router.dart';
import '../../../../shell/nav/nav_actions.dart';
import '../../../../shell/launch/route_settled.dart';

bool isLoggingLink(Uri uri) =>
    uri.scheme == 'https' &&
    uri.authority == 'kallo.fit' &&
    (uri.path == '/en/logging' || uri.path == '/vi/logging');

enum _Pending { launch, signIn }

final loggingLinkProvider = Provider<void>((ref) {
  final router = ref.watch(routerProvider);
  final ready = ref.watch(launchReadyProvider);
  final links = AppLinks();
  _Pending? pending;
  var awaitingInitial = true;

  void openWhenReady() {
    if (pending == null || !ready.value) return;
    final at = router.state.matchedLocation;
    if (at == '/start' && pending == _Pending.launch) {
      pending = _Pending.signIn;
      router.push('/sign-in');
      return;
    }
    if (at == '/sign-in' || at == '/sign-in/email') {
      pending = _Pending.signIn;
      return;
    }
    final afterSignIn = pending == _Pending.signIn;
    pending = null;
    if (afterSignIn && at != '/dashboard') return;
    if (at == '/onboarding' ||
        at == '/welcome' ||
        at == '/sign-up' ||
        at.startsWith('/save-plan') ||
        at.startsWith('/circle/invite/') ||
        (at == '/paywall' &&
            router.state.uri.queryParameters['onboarding'] == '1')) {
      return;
    }
    openLogging(router);
  }

  void receive(Uri uri) {
    awaitingInitial = false;
    if (uri.scheme == 'nham' && uri.host == 'auth-callback') return;
    pending = isLoggingLink(uri) ? _Pending.launch : null;
    openWhenReady();
  }

  router.routerDelegate.addListener(openWhenReady);
  final subscription = links.uriLinkStream.listen(receive, onError: (_) {});
  unawaited(
    links.getInitialLink().then((uri) {
      if (awaitingInitial && uri != null) receive(uri);
    }, onError: (_) {}),
  );
  ref.onDispose(() {
    awaitingInitial = false;
    router.routerDelegate.removeListener(openWhenReady);
    unawaited(subscription.cancel());
  });
});
