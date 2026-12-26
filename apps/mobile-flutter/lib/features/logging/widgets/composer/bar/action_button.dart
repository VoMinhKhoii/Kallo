import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/widgets.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../../../../theme/kallo_colors.dart';
import '../../../../../theme/kallo_motion.dart';
import '../../../../../theme/kallo_theme.dart';
import 'round_button.dart';
import 'send_fill.dart';

class ComposerActionButton extends StatelessWidget {
  const ComposerActionButton({
    super.key,
    required this.stops,
    required this.onTap,
  });

  final bool stops;
  final VoidCallback? onTap;

  bool get enabled => onTap != null;

  @override
  Widget build(BuildContext context) => ComposerRoundButton(
    label: stops ? 'common.cancel'.tr() : 'logging.submit'.tr(),
    onTap: onTap,
    child: Stack(
      fit: StackFit.expand,
      children: [
        _arrow(KalloColors.textMuted),
        AnimatedOpacity(
          opacity: enabled ? 1 : 0,
          duration: KalloMotion.press,
          child: DecoratedBox(
            decoration: SendFill.disc,
            child: AnimatedSwitcher(
              duration: KalloMotion.press,
              child:
                  stops
                      ? const _StopSquare(key: ValueKey('stop'))
                      : _arrow(SendFill.glyph),
            ),
          ),
        ),
      ],
    ),
  );

  Widget _arrow(Color color) => Icon(
    LucideIcons.arrowUp400,
    key: const ValueKey('send'),
    size: KalloIcons.action,
    color: color,
  );
}

class _StopSquare extends StatelessWidget {
  const _StopSquare({super.key});

  @override
  Widget build(BuildContext context) => Center(
    child: SizedBox.square(
      dimension: 11,
      child: DecoratedBox(
        decoration: BoxDecoration(
          color: SendFill.glyph,
          borderRadius: BorderRadius.circular(2),
        ),
      ),
    ),
  );
}
