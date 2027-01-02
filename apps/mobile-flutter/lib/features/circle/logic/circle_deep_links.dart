import 'dart:async';

import 'package:app_links/app_links.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../router.dart';
import '../../../services/auth/session_provider.dart';
import '../data/circle_providers.dart';
import '../data/links/invites.dart';
import 'handle_validation.dart';

@visibleForTesting
String? inviteRefFrom(Uri uri) {
  final segments = [if (uri.scheme == 'nham') uri.host, ...uri.pathSegments];
  final at = segments.indexWhere((s) => s == 'invite' || s == 'i');
  if (at < 0 || at + 1 >= segments.length) return null;
  final ref = segments[at + 1].toLowerCase();
  return isValidHandleShape(ref) ? ref : null;
}

/// Listens for inbound invite deep links (cold-start + while-running) and routes
/// to the in-app invitation screen. Wraps the app so a single listener lives for
/// the whole session. Non-invite links (e.g. Supabase's `nham://auth-callback`,
/// handled by supabase_flutter's own listener) are ignored.
class CircleDeepLinkListener extends ConsumerStatefulWidget {
  const CircleDeepLinkListener({required this.child, super.key});

  final Widget child;

  @override
  ConsumerState<CircleDeepLinkListener> createState() =>
      _CircleDeepLinkListenerState();
}

class _CircleDeepLinkListenerState
    extends ConsumerState<CircleDeepLinkListener> {
  final AppLinks _appLinks = AppLinks();
  StreamSubscription<Uri>? _sub;

  @override
  void initState() {
    super.initState();
    // Cold start: the link that launched the app (if any).
    unawaited(
      _appLinks.getInitialLink().then((uri) {
        if (uri != null) _handle(uri);
      }),
    );
    // While running: subsequent links.
    _sub = _appLinks.uriLinkStream.listen(_handle, onError: (_) {});
  }

  void _handle(Uri uri) {
    final inviteRef = inviteRefFrom(uri);
    if (inviteRef == null) return;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      final router = ref.read(routerProvider);
      final destination = '/circle/invite/$inviteRef';
      final reopened =
          router.routeInformationProvider.value.uri.path == destination;
      ref.read(pendingInviteSlugProvider.notifier).state =
          reopened ? null : inviteRef;
      if (reopened) {
        ref.invalidate(
          invitationProvider((
            viewer: ref.read(signedInUserIdProvider),
            ref: inviteRef,
          )),
        );
      }
      router.go(destination);
    });
    WidgetsBinding.instance.ensureVisualUpdate();
  }

  @override
  void dispose() {
    _sub?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => widget.child;
}
