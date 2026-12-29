import 'dart:async';

import 'package:app_links/app_links.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../router.dart';
import '../nav/nav_actions.dart';
import 'route_settled.dart';

String? appLinkDestination(Uri uri) {
  if (uri.scheme != 'https' || uri.authority != 'kallo.fit') return null;
  return switch (uri.path) {
    '/en/dashboard' || '/vi/dashboard' => '/dashboard',
    '/en/logging' || '/vi/logging' => '/logging',
    '/en/circle' || '/vi/circle' => '/circle',
    _ => null,
  };
}

final appLinkProvider = Provider<void>((ref) {
  final router = ref.watch(routerProvider);
  final ready = ref.watch(launchReadyProvider);
  final links = AppLinks();
  ({String path, bool signingIn})? pending;
  var awaitingInitial = true;

  void openWhenReady() {
    final request = pending;
    if (request == null || !ready.value) return;
    final at = router.state.matchedLocation;
    if ((at == '/start' && !request.signingIn) ||
        at == '/sign-in' ||
        at == '/sign-in/email') {
      pending = (path: request.path, signingIn: true);
      if (at == '/start') router.push('/sign-in');
      return;
    }
    pending = null;
    if (request.signingIn && at != '/dashboard') return;
    if (at == '/onboarding' ||
        at == '/welcome' ||
        at == '/sign-up' ||
        at.startsWith('/save-plan') ||
        at.startsWith('/circle/invite/') ||
        (at == '/paywall' &&
            router.state.uri.queryParameters['onboarding'] == '1')) {
      return;
    }
    pushOverShell(router, base: '/dashboard', path: request.path);
  }

  void receive(Uri uri) {
    awaitingInitial = false;
    if (uri.scheme == 'nham' && uri.host == 'auth-callback') return;
    final path = appLinkDestination(uri);
    pending = path == null ? null : (path: path, signingIn: false);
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
