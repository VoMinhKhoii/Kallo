import 'package:flutter/material.dart';

import '../../../../theme/calm_tokens.dart';
import '../../../../theme/kallo_colors.dart';
import '../../../../theme/kallo_theme.dart';

class TerminalTextAction extends StatefulWidget {
  const TerminalTextAction({
    super.key,
    required this.label,
    required this.onTap,
  });

  final String label;
  final VoidCallback onTap;

  @override
  State<TerminalTextAction> createState() => _TerminalTextActionState();
}

class _TerminalTextActionState extends State<TerminalTextAction> {
  bool _pressed = false;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      button: true,
      label: widget.label,
      excludeSemantics: true,
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTapDown: (_) => setState(() => _pressed = true),
        onTapUp: (_) => setState(() => _pressed = false),
        onTapCancel: () => setState(() => _pressed = false),
        onTap: widget.onTap,
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 150),
          constraints: const BoxConstraints(minHeight: 44),
          alignment: Alignment.center,
          padding: const EdgeInsets.symmetric(horizontal: KalloSpacing.sp2),
          decoration: BoxDecoration(
            color: _pressed ? KalloColors.hover : Colors.transparent,
            borderRadius: BorderRadius.circular(KalloRadii.xl),
          ),
          child: Text(
            widget.label,
            textAlign: TextAlign.center,
            style: dashBody(),
          ),
        ),
      ),
    );
  }
}
