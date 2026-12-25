import 'dart:math' as math;

import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';

import '../../../../shell/window/window_layout.dart';
import '../../../../theme/calm_tokens.dart';
import '../../../../theme/kallo_theme.dart';
import '../../sheet/kallo_sheet.dart' show kSheetRadius;
import '../anchored_menu_geometry.dart';
import '../kallo_menu_card.dart';
import 'morph_box.dart';
import 'morph_menu_motion.dart';

class MorphMenuLayer extends StatelessWidget {
  const MorphMenuLayer({
    super.key,
    required this.label,
    required this.anchor,
    required this.overlaySize,
    required this.mouth,
    required this.motion,
    required this.open,
    required this.showsNested,
    required this.onDismiss,
    required this.root,
    this.nested,
  });

  static const double overhang = KalloSpacing.sp1;
  static const double _pageShift = 28;

  final String label;
  final Rect anchor;
  final Size overlaySize;
  final Offset mouth;
  final MorphMenuMotion motion;
  final bool open;
  final bool showsNested;
  final VoidCallback onDismiss;
  final Widget root;
  final Widget? nested;

  @override
  Widget build(BuildContext context) {
    final layout = WindowLayout.of(context);
    final pane = menuPane(layout, anchor.center);
    final left = anchor.left - overhang;
    final bottom = anchor.bottom + overhang;
    final ceiling =
        math.max(pane.top, layout.viewPadding.top) + KalloSpacing.sp3;
    final still = MediaQuery.disableAnimationsOf(context);
    return IgnorePointer(
      ignoring: !open,
      child: ExcludeSemantics(
        excluding: !open,
        child: TextFieldTapRegion(
          child: Stack(
            children: [
              Positioned.fill(
                child: Semantics(
                  label: tr('common.close'),
                  button: true,
                  onTap: onDismiss,
                  child: GestureDetector(
                    behavior: HitTestBehavior.opaque,
                    excludeFromSemantics: true,
                    onTap: onDismiss,
                  ),
                ),
              ),
              Positioned(
                left: left,
                bottom: overlaySize.height - bottom,
                child: AnimatedBuilder(
                  animation: motion.changes,
                  builder:
                      (context, _) => Transform.scale(
                        scale: motion.scale,
                        alignment: Alignment.bottomLeft,
                        origin: Offset(
                          mouth.dx + overhang,
                          -mouth.dy - overhang,
                        ),
                        child: IgnorePointer(
                          ignoring: motion.opacity < 1,
                          child: Opacity(
                            opacity: motion.opacity,
                            child: KalloMenuSurface(
                              radius: kSheetRadius,
                              shadows: kCardShadows,
                              child: ConstrainedBox(
                                constraints: BoxConstraints(
                                  maxWidth: math.max(
                                    0,
                                    pane.right - KalloSpacing.sp2 - left,
                                  ),
                                  maxHeight: math.max(0, bottom - ceiling),
                                ),
                                child: _pages(still),
                              ),
                            ),
                          ),
                        ),
                      ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _pages(bool still) => Semantics(
    scopesRoute: true,
    namesRoute: true,
    explicitChildNodes: true,
    label: label,
    onDismiss: onDismiss,
    child: Listener(
      behavior: HitTestBehavior.opaque,
      child: Material(
        type: MaterialType.transparency,
        child: MorphBox(
          t: motion.turn,
          children: [
            _page(
              root,
              shown: !showsNested,
              opacity: motion.rootOpacity,
              shift: still ? 0 : -_pageShift * motion.turn,
            ),
            if (nested case final nested?)
              _page(
                nested,
                shown: showsNested,
                opacity: motion.nestedOpacity,
                shift: still ? 0 : _pageShift * (1 - motion.turn),
              ),
          ],
        ),
      ),
    ),
  );

  Widget _page(
    Widget child, {
    required bool shown,
    required double opacity,
    required double shift,
  }) => IgnorePointer(
    ignoring: !shown || opacity < 1,
    child: ExcludeSemantics(
      excluding: !shown,
      child: Opacity(
        opacity: opacity,
        child: Transform.translate(offset: Offset(shift, 0), child: child),
      ),
    ),
  );
}
