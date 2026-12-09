import 'package:flutter/material.dart';

class TurnstileSlot extends StatelessWidget {
  const TurnstileSlot({
    super.key,
    required this.interactive,
    required this.child,
  });

  static const double interactiveHeight = 72;
  static const double _paintedButUnseen = 0.01;

  final bool interactive;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    return AnimatedSize(
      duration: const Duration(milliseconds: 200),
      child: SizedBox(
        height: interactive ? interactiveHeight : 1,
        child: ExcludeSemantics(
          excluding: !interactive,
          child: Opacity(
            opacity: interactive ? 1 : _paintedButUnseen,
            child: child,
          ),
        ),
      ),
    );
  }
}
