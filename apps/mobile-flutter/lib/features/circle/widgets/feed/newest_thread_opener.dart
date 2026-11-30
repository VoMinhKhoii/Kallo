import 'package:flutter/widgets.dart';
import 'package:go_router/go_router.dart';

import '../../../../shell/window/window_layout.dart';
import '../../logic/circle_thread_route.dart';

/// Beside the feed the thread pane is never empty while there is a post: a
/// two-pane window on the bare Circle tab opens the newest post's thread, as
/// Log opens on today and Settings on its first row.
///
/// It is a real push (`/circle/<shareId>`), so the URL names the post shown
/// and the thread page is the same one a tap opens. Checked after the frame
/// whenever the window, the newest post or the route changes; a pop back to
/// the bare tab therefore lands on the newest post again. One column, and an
/// empty feed ([shareId] null), open nothing.
class NewestThreadOpener extends StatefulWidget {
  const NewestThreadOpener({
    super.key,
    required this.shareId,
    required this.scope,
    required this.child,
  });

  /// The newest post on the feed shown, null while it loads or when empty.
  final String? shareId;

  /// The feed it was read from, named in the thread URL.
  final String? scope;

  final Widget child;

  @override
  State<NewestThreadOpener> createState() => _NewestThreadOpenerState();
}

class _NewestThreadOpenerState extends State<NewestThreadOpener> {
  GoRouter? _router;
  bool _scheduled = false;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    // Read here so a window that becomes two panes asks again.
    WindowLayout.of(context);
    final router = GoRouter.of(context);
    if (router != _router) {
      _router?.routerDelegate.removeListener(_schedule);
      _router = router..routerDelegate.addListener(_schedule);
    }
    _schedule();
  }

  @override
  void didUpdateWidget(NewestThreadOpener oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.shareId != widget.shareId) _schedule();
  }

  @override
  void dispose() {
    _router?.routerDelegate.removeListener(_schedule);
    super.dispose();
  }

  /// The route over the shell this is waiting to see leave.
  Route<dynamic>? _waitingOn;

  void _schedule() {
    if (_scheduled) return;
    _scheduled = true;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      _scheduled = false;
      if (mounted) _open();
    });
  }

  void _open() {
    final shareId = widget.shareId;
    if (shareId == null || !WindowLayout.of(context).twoPane) return;
    // Only on the bare tab: a thread already open stays, and another tab or
    // a page over the shell is not this feed's to fill.
    if (_router?.state.uri.path != '/circle') return;
    // Nor while a page pushed inside the tab covers the feed (Edit circle):
    // the thread would open over it. Asked again when that page leaves.
    if (ModalRoute.of(context)?.isCurrent != true) return;
    // Nor under a sheet, a menu or a dialog over the whole shell (Add a
    // friend): the thread would open on top of it and bury it.
    final shell = ModalRoute.of(Navigator.of(context).context);
    if (shell != null && !shell.isCurrent) {
      Route<dynamic>? top;
      Navigator.of(context, rootNavigator: true).popUntil((route) {
        top = route;
        return true;
      });
      if (top != shell && top != _waitingOn) {
        _waitingOn = top;
        top?.popped.whenComplete(() {
          if (mounted) _schedule();
        });
      }
      return;
    }
    openCircleThread(context, shareId: shareId, scope: widget.scope);
  }

  @override
  Widget build(BuildContext context) => widget.child;
}
