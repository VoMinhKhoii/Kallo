import 'package:flutter/widgets.dart';

/// True while any `OverShellPage` stands over the tab shell, from its push
/// until it starts to leave.
///
/// Beside the column such a page no longer blocks what is beneath it, so the
/// branch it covers should drop out of the semantics tree while the capsule
/// stays reachable.
final pageOverShell = ValueNotifier<bool>(false);

/// True while a detail page (a Circle thread) stands over the tab shell. In
/// one column it covers its list as an `OverShellPage` does; in two panes it
/// stands beside the list and covers nothing.
final detailOverShell = ValueNotifier<bool>(false);

/// Routes standing over the shell, per mark. Sets, not flags: a page still
/// leaving must not clear the mark for the next one already pushed.
final _standing = <ValueNotifier<bool>, Set<Route<dynamic>>>{};

/// Records [route] on each of [marks] as standing over the shell, or as gone.
void standOverShell(
  Route<dynamic> route,
  Iterable<ValueNotifier<bool>> marks, {
  required bool standing,
}) {
  for (final mark in marks) {
    final routes = _standing.putIfAbsent(mark, () => {});
    standing ? routes.add(route) : routes.remove(route);
    mark.value = routes.isNotEmpty;
  }
}
