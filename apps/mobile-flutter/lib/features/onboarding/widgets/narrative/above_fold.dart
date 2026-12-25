import 'package:flutter/widgets.dart';

import '../../../../shell/window/window_layout.dart';

/// A short block (a title, a line under it, at most a button) in the middle
/// of a page with nothing else on it, inside the safe area.
///
/// Where a fold runs across the window (Duo's open display held tall) the
/// block ends above the fold's band instead: on the upright half when the
/// device is half folded like a laptop, and a little over the middle when it
/// lies flat. Centred there, the fold ran through the block's first line. A
/// block taller than the room above the fold keeps its top and runs past it.
class AboveFold extends StatelessWidget {
  const AboveFold({super.key, required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) {
    final layout = WindowLayout.of(context);
    final inset = MediaQuery.viewPaddingOf(context).top;
    // A window with no top inset (the closed Duo) still keeps the page off
    // its top edge.
    final top = inset == 0 ? 12.0 : inset;
    return SafeArea(
      minimum: EdgeInsets.only(top: top - inset),
      child:
          layout.foldAcross
              ? Align(
                alignment: Alignment.topCenter,
                child: ConstrainedBox(
                  constraints: BoxConstraints(
                    minHeight: layout.size.height / 2 - top - kFoldGutter / 2,
                  ),
                  child: Align(
                    alignment: Alignment.bottomCenter,
                    heightFactor: 1,
                    child: child,
                  ),
                ),
              )
              : Center(child: child),
    );
  }
}
