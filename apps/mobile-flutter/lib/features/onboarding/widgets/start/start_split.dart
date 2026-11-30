import 'package:flutter/widgets.dart';

import '../../../../shell/window/window_layout.dart';
import '../../../../shell/window/window_layout_scope.dart';
import '../../../../shell/window/window_regions.dart';
import '../narrative/start_task.dart';
import 'picture_level.dart';
import 'start_hero.dart';

/// `/start` on a short, wide window (the closed Duo or a phone on its side):
/// the picture in one half and the decision in the other, as beside the
/// fold, both on the picture's centre line.
///
/// Stacked there, the preview had to share 466pt of height with the
/// wordmark, the title and both ways in, and shrank to a 113pt thumbnail
/// whose screen text read as noise. Beside the task it takes the window's
/// whole height.
///
/// The two halves split the safe area evenly. The decision takes the side
/// of the control column, as the near pane does beside a fold.
class StartSplit extends StatelessWidget {
  const StartSplit({super.key});

  @override
  Widget build(BuildContext context) {
    final layout = WindowLayout.of(context);
    final safe = WindowRegions(layout).safe;
    final half = safe.width / 2;
    final left = Rect.fromLTWH(safe.left, 0, half, layout.size.height);
    final right = left.translate(half, 0);
    final (near, far) = layout.nearLeft ? (left, right) : (right, left);
    return Stack(
      children: [
        _half(context, layout, far, const StartHero()),
        _half(
          context,
          layout,
          near,
          PictureLevel(
            pictureWidth: far.width,
            footSlack: PictureLevel.quietFoot,
            child: const StartTask(),
          ),
        ),
      ],
    );
  }

  /// A half takes out its own side insets, as a pane does, and keeps the
  /// window's layout for the pieces inside.
  static Widget _half(
    BuildContext context,
    WindowLayout layout,
    Rect rect,
    Widget child,
  ) => Positioned(
    left: rect.left,
    width: rect.width,
    top: 0,
    bottom: 0,
    child: MediaQuery.removePadding(
      context: context,
      removeLeft: true,
      removeRight: true,
      child: MediaQuery.removeViewPadding(
        context: context,
        removeLeft: true,
        removeRight: true,
        child: WindowLayoutScope(layout: layout, child: child),
      ),
    ),
  );
}
