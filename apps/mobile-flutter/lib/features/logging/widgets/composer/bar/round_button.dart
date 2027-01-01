import 'package:flutter/widgets.dart';

import '../../../../../theme/kallo_colors.dart';
import '../../../../../theme/kallo_motion.dart';
import '../../../../../theme/kallo_theme.dart';

class ComposerRoundButton extends StatefulWidget {
  const ComposerRoundButton({
    super.key,
    required this.label,
    required this.onTap,
    required this.child,
    this.value,
    this.expanded,
    this.quiet = false,
  });

  static const double disc = 36;

  final String label;
  final String? value;
  final bool? expanded;
  final bool quiet;
  final VoidCallback? onTap;
  final Widget child;

  @override
  State<ComposerRoundButton> createState() => _ComposerRoundButtonState();
}

class _ComposerRoundButtonState extends State<ComposerRoundButton> {
  static const double _pressedScale = 0.92;

  static void _swallow() {}

  bool _pressed = false;

  Color? get _fill {
    if (!widget.quiet) return KalloColors.track;
    return _pressed ? KalloColors.hover : null;
  }

  void _press(bool pressed) {
    if (_pressed != pressed) setState(() => _pressed = pressed);
  }

  @override
  Widget build(BuildContext context) {
    final tappable = widget.onTap != null;
    return Semantics(
      button: true,
      enabled: tappable,
      label: widget.label,
      value: widget.value,
      expanded: widget.expanded,
      child: Listener(
        onPointerDown: tappable ? (_) => _press(true) : null,
        onPointerUp: (_) => _press(false),
        onPointerCancel: (_) => _press(false),
        child: GestureDetector(
          behavior: HitTestBehavior.opaque,
          onTap: widget.onTap ?? _swallow,
          child: SizedBox.square(
            dimension: KalloIcons.hit,
            child: Center(
              child: AnimatedScale(
                scale: _pressed ? _pressedScale : 1,
                duration: KalloMotion.press,
                curve: KalloEase.press,
                child: SizedBox.square(
                  dimension: ComposerRoundButton.disc,
                  child: DecoratedBox(
                    decoration: BoxDecoration(
                      color: _fill,
                      shape: BoxShape.circle,
                    ),
                    child: widget.child,
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
