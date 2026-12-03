import 'package:flutter/widgets.dart';

/// Tells an `OverShellPage`'s route when the window gains or loses its
/// column, after the frame: the route's overlay entries cannot change during
/// a build.
class ColumnSync extends StatefulWidget {
  const ColumnSync({
    super.key,
    required this.besideColumn,
    required this.onChanged,
    required this.child,
  });

  final bool besideColumn;
  final ValueChanged<bool> onChanged;
  final Widget child;

  @override
  State<ColumnSync> createState() => ColumnSyncState();
}

class ColumnSyncState extends State<ColumnSync> {
  @override
  void didUpdateWidget(ColumnSync oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.besideColumn == widget.besideColumn) return;
    final value = widget.besideColumn;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) widget.onChanged(value);
    });
  }

  @override
  Widget build(BuildContext context) => widget.child;
}
