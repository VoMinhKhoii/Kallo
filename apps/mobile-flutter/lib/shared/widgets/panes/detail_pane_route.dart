import 'package:flutter/material.dart';

import '../../../shell/nav/over_shell/outside_column.dart';
import '../../../shell/nav/over_shell/over_shell_marks.dart';
import '../../../shell/window/window_layout.dart';
import 'detail_pane_frame.dart';

/// Whether opening a detail should replace the one already shown rather than
/// push a second page on it.
///
/// Beside the list there is one detail at a time: picking another item swaps
/// the detail shown, it does not stack a second page on it. Stacked, going
/// back to the first Circle post left two live composers for it sharing one
/// focus node, and "back" walked through every item picked. In one column
/// each pick pushes over the list as usual. Circle (a go_router page) and
/// Settings (a nested Navigator) both ask here.
bool replacesDetail(BuildContext context, {required bool hasDetail}) =>
    WindowLayout.of(context).twoPane && hasDetail;

/// Transparent outside the detail so the existing list remains interactive.
/// Material transitions and back gestures still own compact-window pushes.
class DetailPaneRoute<T> extends PageRoute<T>
    with MaterialRouteTransitionMixin<T> {
  DetailPaneRoute({required this.builder, super.settings});
  final WidgetBuilder builder;

  @override
  bool get maintainState => true;

  @override
  Widget buildContent(BuildContext context) => builder(context);

  @override
  bool get opaque => false;

  // A visible list must stay on its rail while the detail arrives.
  @override
  bool canTransitionFrom(TransitionRoute<dynamic> previousRoute) => false;

  /// Whether this route hides what is beneath it from the semantics tree.
  /// A transparent route leaves it there, and in one column the detail
  /// covers its list.
  bool blocksSemantics(WindowLayout layout) => !layout.twoPane;

  @override
  Widget buildModalBarrier() => Builder(
    builder:
        (context) => BlockSemantics(
          blocking: blocksSemantics(WindowLayout.of(context)),
          child: const IgnorePointer(),
        ),
  );

  @override
  Widget buildPage(
    BuildContext context,
    Animation<double> animation,
    Animation<double> secondaryAnimation,
  ) => DetailPaneFrame(
    child: super.buildPage(context, animation, secondaryAnimation),
  );

  @override
  Widget buildTransitions(
    BuildContext context,
    Animation<double> animation,
    Animation<double> secondaryAnimation,
    Widget child,
  ) {
    if (WindowLayout.of(context).twoPane) return child;
    return super.buildTransitions(
      context,
      animation,
      secondaryAnimation,
      child,
    );
  }
}

/// The router keeps the same page identity in every window class.
class DetailPanePage<T> extends Page<T> {
  const DetailPanePage({required this.child, super.key});
  final Widget child;

  @override
  Route<T> createRoute(BuildContext context) => _PagedDetailPaneRoute<T>(this);
}

/// The route a [DetailPanePage] creates.
///
/// It reads its child from the CURRENT page, as Material's own page route
/// does: the navigator updates a route in place when its page is replaced by
/// one of the same type and key, and a child captured at creation would go on
/// showing the first thread after the router had moved to another.
///
/// In one column beside a control column it leaves the column to the tab
/// shell beneath, as an `OverShellPage` does: the route is already
/// transparent, so clipping it to the window outside the column is all it
/// takes for the shell's capsule to show there and take its taps.
class _PagedDetailPaneRoute<T> extends DetailPaneRoute<T> {
  _PagedDetailPaneRoute(DetailPanePage<T> page)
    : super(settings: page, builder: (_) => page.child);

  /// The route under this one, the tab shell (go_router seeds the branch a
  /// detail belongs to under it). Without one the column has nothing to show.
  bool _overShell = false;

  @override
  Widget buildContent(BuildContext context) =>
      (settings as DetailPanePage<T>).child;

  @override
  void didChangePrevious(Route<dynamic>? previousRoute) {
    super.didChangePrevious(previousRoute);
    _overShell = previousRoute != null;
  }

  /// Beside the column the shell's capsule has to stay reachable, so the
  /// shell hides the branch this page covers itself ([detailOverShell]).
  @override
  bool blocksSemantics(WindowLayout layout) =>
      super.blocksSemantics(layout) && !(_overShell && layout.hasControlColumn);

  void _stand(bool standing) =>
      standOverShell(this, [detailOverShell], standing: standing);

  @override
  void install() {
    super.install();
    _stand(true);
  }

  @override
  bool didPop(T? result) {
    _stand(false);
    return super.didPop(result);
  }

  @override
  void dispose() {
    _stand(false);
    super.dispose();
  }

  @override
  Widget buildTransitions(
    BuildContext context,
    Animation<double> animation,
    Animation<double> secondaryAnimation,
    Widget child,
  ) {
    final layout = WindowLayout.of(context);
    final besideColumn =
        _overShell && layout.hasControlColumn && !layout.twoPane;
    return ClipRect(
      clipper: OutsideColumn(layout),
      clipBehavior: besideColumn ? Clip.hardEdge : Clip.none,
      child: super.buildTransitions(
        context,
        animation,
        secondaryAnimation,
        child,
      ),
    );
  }
}
