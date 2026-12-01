import 'package:flutter/foundation.dart';

import 'over_shell_page.dart';

/// True from the moment a Log page is pushed over the tab shell until it
/// starts to leave.
///
/// The shell reads it twice: the side capsule marks Log as the current item,
/// and the branch under the page drops out of the semantics tree, since a
/// page beside the column no longer blocks what is beneath it.
final logOverShell = ValueNotifier<bool>(false);

/// The Log screen's page: an [OverShellPage] whose capsule item is Log
/// itself, so the side capsule beside it marks Log rather than the tab it
/// was opened from.
class LogPage extends OverShellPage {
  LogPage({required super.child, super.key}) : super(mark: logOverShell);
}
