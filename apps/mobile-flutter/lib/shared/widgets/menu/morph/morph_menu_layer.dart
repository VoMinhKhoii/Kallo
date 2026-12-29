import 'dart:ui' show ImageFilter;

import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';

import '../kallo_menu_surface.dart';
import 'morph_box.dart';
import 'morph_menu_motion.dart';
import 'morph_menu_placement.dart';
import 'morph_menu_stage.dart';

class MorphMenuLayer extends StatelessWidget {
  const MorphMenuLayer({
    super.key,
    required this.label,
    required this.placement,
    required this.motion,
    required this.onDismiss,
    required this.root,
    this.nested,
    this.held,
  });

  static const double _pageShift = 28;

  final String? label;
  final MorphMenuPlacement placement;
  final MorphMenuMotion motion;
  final VoidCallback onDismiss;
  final Widget root;
  final Widget? nested;
  final Widget? held;

  @override
  Widget build(BuildContext context) {
    final still = MediaQuery.disableAnimationsOf(context);
    return IgnorePointer(
      ignoring: !motion.isOpen,
      child: ExcludeSemantics(
        excluding: !motion.isOpen,
        child: BlockSemantics(
          child: TextFieldTapRegion(
            child: Stack(
              fit: StackFit.expand,
              children: [
                if (held != null)
                  _faded(() => motion.backdropOpacity, const _Backdrop()),
                Semantics(
                  container: true,
                  label: tr('common.close'),
                  button: true,
                  onTap: onDismiss,
                  child: GestureDetector(
                    behavior: HitTestBehavior.opaque,
                    excludeFromSemantics: true,
                    onTap: onDismiss,
                  ),
                ),
                Flow.unwrapped(
                  clipBehavior: Clip.none,
                  delegate: MorphMenuStage(
                    motion: motion,
                    placement: placement,
                  ),
                  children: [
                    if (held case final held?)
                      IgnorePointer(
                        child: ExcludeSemantics(
                          child: _faded(
                            () => motion.heldOpacity,
                            Material(
                              type: MaterialType.transparency,
                              child: held,
                            ),
                          ),
                        ),
                      ),
                    AnimatedBuilder(
                      animation: motion.changes,
                      builder:
                          (context, _) => IgnorePointer(
                            ignoring: motion.opacity < 1,
                            child: Opacity(
                              opacity: motion.opacity,
                              child: KalloMenuSurface(child: _pages(still)),
                            ),
                          ),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _faded(double Function() opacity, Widget child) => AnimatedBuilder(
    animation: motion.changes,
    builder: (_, child) => Opacity(opacity: opacity(), child: child),
    child: child,
  );

  Widget _pages(bool still) => Semantics(
    scopesRoute: true,
    namesRoute: label != null,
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
              shown: !motion.showsNested,
              opacity: motion.rootOpacity,
              shift: still ? 0 : -_pageShift * motion.turn,
            ),
            if (nested case final nested?)
              _page(
                nested,
                shown: motion.showsNested,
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

class _Backdrop extends StatelessWidget {
  const _Backdrop();

  static const Color _scrim = Color(0x33141413);
  static const double _blur = 8;

  @override
  Widget build(BuildContext context) => IgnorePointer(
    child: BackdropFilter(
      filter: ImageFilter.blur(sigmaX: _blur, sigmaY: _blur),
      child: const ColoredBox(color: _scrim),
    ),
  );
}
