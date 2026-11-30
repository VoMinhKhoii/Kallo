import 'package:flutter/material.dart';

import '../../window/window_layout.dart';
import 'column_sync.dart';
import 'nav_column_shadow.dart';
import 'outside_column.dart';

/// True while any [OverShellPage] stands over the tab shell, from its push
/// until it starts to leave.
///
/// Beside the column such a page no longer blocks what is beneath it, so the
/// branch it covers should drop out of the semantics tree while the capsule
/// stays reachable.
final pageOverShell = ValueNotifier<bool>(false);

/// A page pushed over the tab shell that, in a window with a control column,
/// leaves the column to the shell, so the shell's own capsule stays where it
/// stands on the tabbed screens, with the tab the page was opened from still
/// marked.
///
/// Log, Settings and everything Settings drills into wear it. One capsule,
/// the shell's, in every window: these pages draw none. Where the window has
/// no control column the route is a plain opaque page, and renders as a
/// `MaterialPage` would.
class OverShellPage extends Page<void> {
  const OverShellPage({required this.child, this.mark, super.key});
  final Widget child;

  /// Raised while this page stands over the shell, for the capsule to mark
  /// the page's own item (Log). Null leaves the shell's tab marked.
  final ValueNotifier<bool>? mark;

  @override
  Route<void> createRoute(BuildContext context) => _OverShellRoute(this);
}

class _OverShellRoute extends PageRoute<void>
    with MaterialRouteTransitionMixin<void> {
  _OverShellRoute(OverShellPage page) : super(settings: page);

  /// Whether the window has a control column. Read off the navigator when the
  /// route is installed, then kept in step by [ColumnSync] as the window
  /// changes (a fold, a rotation).
  bool _besideColumn = false;

  /// The route under this one, the tab shell. Every way in pushes over a tab
  /// (`openLogging`, the header avatar); a bare `go` leaves none.
  Route<dynamic>? _below;

  /// Whether the column beside this page is the shell's to paint. With no
  /// shell underneath, an open column would show the window's black.
  bool get _overShell => _besideColumn && _below != null;

  OverShellPage get _page => settings as OverShellPage;

  @override
  Widget buildContent(BuildContext context) => _page.child;

  @override
  bool get maintainState => true;

  /// Beside the column the shell has to keep painting under this page, or
  /// the column would be empty.
  @override
  bool get opaque => !_overShell;

  /// Beside the column the shell stays put while the page slides in, as a
  /// tab switch leaves the capsule standing.
  @override
  bool canTransitionFrom(TransitionRoute<dynamic> previousRoute) =>
      !_besideColumn;

  /// Beside the column, taps on the column reach the shell's capsule. The
  /// page itself still takes every tap on it: `Screen` is an opaque target.
  @override
  Widget buildModalBarrier() =>
      _overShell ? const IgnorePointer() : super.buildModalBarrier();

  /// Pages standing over the shell, per mark. Sets, not flags: a page still
  /// leaving must not clear the mark for the next one already pushed.
  static final _standing = <ValueNotifier<bool>, Set<_OverShellRoute>>{};

  void _stand(bool standing) {
    for (final mark in [pageOverShell, if (_page.mark case final m?) m]) {
      final routes = _standing.putIfAbsent(mark, () => {});
      standing ? routes.add(this) : routes.remove(this);
      mark.value = routes.isNotEmpty;
    }
  }

  @override
  void install() {
    _besideColumn = WindowLayout.of(navigator!.context).hasControlColumn;
    super.install();
    _stand(true);
  }

  @override
  bool didPop(void result) {
    _stand(false);
    return super.didPop(result);
  }

  @override
  void dispose() {
    _stand(false);
    super.dispose();
  }

  @override
  void didChangePrevious(Route<dynamic>? previousRoute) {
    super.didChangePrevious(previousRoute);
    final had = _below != null;
    _below = previousRoute;
    if (had == (previousRoute != null)) return;
    // The navigator may be mid-build here, and an overlay entry cannot
    // change during one.
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!isActive) return;
      if (animation!.isCompleted) overlayEntries.first.opaque = opaque;
      changedInternalState();
    });
  }

  void _sync(bool besideColumn) {
    if (besideColumn == _besideColumn || !isActive) return;
    _besideColumn = besideColumn;
    if (animation!.isCompleted) overlayEntries.first.opaque = opaque;
    // The shell decided whether to slide away under this page when the page
    // was pushed, by asking [canTransitionFrom]. Without a column it slid a
    // third of the window aside and is parked there; with one it must stand
    // still. A window that gains or loses its column while the page is open
    // (a rotation, a fold) makes it ask again, as the navigator does when the
    // route over it changes.
    // ignore: invalid_use_of_protected_member
    if (_below?.isActive ?? false) _below!.didChangeNext(this);
    changedInternalState();
  }

  @override
  Widget buildPage(
    BuildContext context,
    Animation<double> animation,
    Animation<double> secondaryAnimation,
  ) {
    final column = WindowLayout.of(context).hasControlColumn;
    final shown = column && _below != null;
    return ColumnSync(
      besideColumn: column,
      onChanged: _sync,
      child: NavColumnShadow(
        show: shown,
        child: super.buildPage(context, animation, secondaryAnimation),
      ),
    );
  }

  /// Outside the transition, so the page slides in from behind the column
  /// rather than over it, and a tap on the column never lands on the page.
  @override
  Widget buildTransitions(
    BuildContext context,
    Animation<double> animation,
    Animation<double> secondaryAnimation,
    Widget child,
  ) {
    final layout = WindowLayout.of(context);
    return ClipRect(
      clipper: OutsideColumn(layout),
      clipBehavior: _overShell ? Clip.hardEdge : Clip.none,
      child: super.buildTransitions(
        context,
        animation,
        secondaryAnimation,
        child,
      ),
    );
  }
}
