import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';

import '../../../../theme/kallo_colors.dart';

class CheatMealShortcuts extends StatelessWidget {
  const CheatMealShortcuts({
    super.key,
    required this.child,
    required this.radius,
    this.onToggle,
    this.onRemove,
  });

  final Widget child;
  final BorderRadius radius;
  final VoidCallback? onToggle;
  final VoidCallback? onRemove;

  @override
  Widget build(BuildContext context) {
    if (onRemove == null && onToggle == null) return child;
    SingleActivator press(LogicalKeyboardKey key) =>
        SingleActivator(key, includeRepeats: false);
    return CallbackShortcuts(
      bindings: {
        if (onRemove case final remove?)
          press(LogicalKeyboardKey.delete): remove,
        if (onToggle case final toggle?) ...{
          press(LogicalKeyboardKey.enter): toggle,
          press(LogicalKeyboardKey.space): toggle,
        },
      },
      child: Focus(
        child: Builder(
          builder:
              (context) => DecoratedBox(
                position: DecorationPosition.foreground,
                decoration: BoxDecoration(
                  borderRadius: radius,
                  border:
                      Focus.of(context).hasPrimaryFocus
                          ? Border.all(color: KalloColors.textMuted)
                          : null,
                ),
                child: child,
              ),
        ),
      ),
    );
  }
}
