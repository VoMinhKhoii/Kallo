import 'package:flutter/widgets.dart';

import '../../../../../shared/widgets/typography/painted_text_style.dart';
import '../../../../../theme/calm_tokens.dart';
import '../../../../../theme/kallo_colors.dart';
import '../../../../../theme/kallo_theme.dart';
import '../../../logic/composer/composer_modes.dart';
import '../../../logic/meal_log_mode.dart';

class ComposerModeLabel extends StatelessWidget {
  const ComposerModeLabel({
    super.key,
    required this.modes,
    required this.maxWidth,
    required this.levelShown,
    required this.expanded,
    required this.onTap,
  });

  static const EdgeInsets _padding = EdgeInsets.only(
    left: KalloSpacing.sp2,
    right: KalloSpacing.sp1_5,
  );
  static const double _iconGap = KalloSpacing.sp1_5;

  final ComposerModes modes;
  final double maxWidth;
  final double levelShown;
  final bool expanded;
  final VoidCallback onTap;

  static double widthOf(BuildContext context, String name) {
    final painter = TextPainter(
      text: TextSpan(text: name, style: paintedTextStyle(context, dashBody())),
      textDirection: Directionality.of(context),
      textScaler: MediaQuery.textScalerOf(context),
      maxLines: 1,
    )..layout();
    final width = painter.width;
    painter.dispose();
    return _padding.horizontal + KalloIcons.action + _iconGap + width;
  }

  @override
  Widget build(BuildContext context) {
    final name = mealModeLabel(modes.mode);
    final level = modes.cheatOn ? cheatIntensityLabel(modes.intensity) : null;
    return Semantics(
      button: true,
      expanded: expanded,
      label: level == null ? name : '$name $level',
      excludeSemantics: true,
      onTap: onTap,
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTap: onTap,
        child: ConstrainedBox(
          constraints: BoxConstraints(maxWidth: maxWidth),
          child: SizedBox(
            height: KalloIcons.hit,
            child: FittedBox(
              fit: BoxFit.scaleDown,
              alignment: Alignment.centerRight,
              child: Padding(
                padding: _padding,
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Icon(
                      mealModeIcon(modes.mode),
                      size: KalloIcons.action,
                      color: KalloColors.text,
                    ),
                    const SizedBox(width: _iconGap),
                    Text(name, style: dashBody(), maxLines: 1),
                    if (level != null && levelShown > 0)
                      ClipRect(
                        child: Align(
                          alignment: Alignment.centerLeft,
                          widthFactor: levelShown,
                          child: Opacity(
                            opacity: levelShown,
                            child: Text(
                              ' $level',
                              style: dashBody(color: kInkMuted),
                              maxLines: 1,
                            ),
                          ),
                        ),
                      ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
