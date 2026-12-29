import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../data/requested_invite/requested_invite.dart';

class RequestedInviteScope extends ConsumerStatefulWidget {
  const RequestedInviteScope({required this.child, super.key});

  final Widget child;

  @override
  ConsumerState<RequestedInviteScope> createState() =>
      _RequestedInviteScopeState();
}

class _RequestedInviteScopeState extends ConsumerState<RequestedInviteScope> {
  GoRouter? _router;
  bool _inCircle = true;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final router = GoRouter.of(context);
    if (router == _router) return;
    _router?.routerDelegate.removeListener(_clearOnLeave);
    _router = router..routerDelegate.addListener(_clearOnLeave);
  }

  @override
  void dispose() {
    _router?.routerDelegate.removeListener(_clearOnLeave);
    super.dispose();
  }

  void _clearOnLeave() {
    final path = _router!.routerDelegate.currentConfiguration.uri.path;
    final inCircle = path == '/circle' || path.startsWith('/circle/');
    if (_inCircle && !inCircle) {
      ref.read(requestedInviteProvider.notifier).clear();
    }
    _inCircle = inCircle;
  }

  @override
  Widget build(BuildContext context) => widget.child;
}
