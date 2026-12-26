import 'package:flutter/widgets.dart';

import '../../../../../theme/calm_tokens.dart';
import '../../../../../theme/kallo_colors.dart';
import '../../../../../theme/kallo_theme.dart';
import '../../../logic/composer/composer_modes.dart';
import '../../../logic/meal_log_mode.dart';

class ComposerModeLabel extends StatelessWidget {
  const ComposerModeLabel({
    super.key,
    required this.modes,
    required this.onTap,
  });

  final ComposerModes modes;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final level = cheatIntensityLabel(modes.intensity);
    final name = mealModeLabel(MealLogMode.cheat);
    return Semantics(
      button: true,
      label: '$name $level',
      excludeSemantics: true,
      onTap: onTap,
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTap: onTap,
        child: SizedBox(
          height: KalloIcons.hit,
          child: FittedBox(
            fit: BoxFit.scaleDown,
            alignment: Alignment.centerLeft,
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Icon(
                  mealModeIcon(MealLogMode.cheat),
                  size: KalloIcons.action,
                  color: KalloColors.text,
                ),
                const SizedBox(width: KalloSpacing.sp1_5),
                Text.rich(
                  TextSpan(
                    children: [
                      TextSpan(text: name, style: dashBody()),
                      TextSpan(
                        text: ' $level',
                        style: dashBody(color: kInkMuted),
                      ),
                    ],
                  ),
                  maxLines: 1,
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
