import 'package:flutter/widgets.dart';

import '../../../../../shared/widgets/menu/morph/kallo_morph_menu.dart';
import '../../../../../shared/widgets/typography/painted_text_style.dart';
import '../../../../../theme/calm_tokens.dart';
import '../../../../../theme/kallo_colors.dart';
import '../../../../../theme/kallo_theme.dart';
import '../../../logic/composer/composer_modes.dart';
import '../../../logic/meal_log_mode.dart';

class ComposerModeLabel extends StatefulWidget {
  const ComposerModeLabel({
    super.key,
    required this.modes,
    required this.menu,
    required this.maxWidth,
    required this.levelShown,
  });

  static const EdgeInsets _padding = EdgeInsets.only(
    left: KalloSpacing.sp2,
    right: KalloSpacing.sp1_5,
  );
  static const double _iconGap = KalloSpacing.sp1_5;

  final ComposerModes modes;
  final KalloMorphMenuHandle menu;
  final double maxWidth;
  final double levelShown;

  static double widthOf(BuildContext context, ComposerModes modes) {
    final painter = TextPainter(
      text: TextSpan(
        text: mealModeLabel(modes.mode),
        style: paintedTextStyle(context, dashBody()),
      ),
      textDirection: Directionality.of(context),
      textScaler: MediaQuery.textScalerOf(context),
      maxLines: 1,
    )..layout();
    final width = painter.width;
    painter.dispose();
    return _padding.horizontal + KalloIcons.action + _iconGap + width;
  }

  @override
  State<ComposerModeLabel> createState() => _ComposerModeLabelState();
}

class _ComposerModeLabelState extends State<ComposerModeLabel> {
  final _button = GlobalKey();

  void _open() => widget.menu.toggle(from: _button);

  @override
  Widget build(BuildContext context) {
    final ComposerModeLabel(:modes, :maxWidth, :levelShown) = widget;
    return Semantics(
      key: _button,
      button: true,
      expanded: false,
      label: modes.spoken,
      excludeSemantics: true,
      onTap: _open,
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTap: _open,
        child: ConstrainedBox(
          constraints: BoxConstraints(maxWidth: maxWidth),
          child: SizedBox(
            height: KalloIcons.hit,
            child: FittedBox(
              fit: BoxFit.scaleDown,
              alignment: Alignment.centerRight,
              child: Padding(
                padding: ComposerModeLabel._padding,
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Icon(
                      mealModeIcon(modes.mode),
                      size: KalloIcons.action,
                      color: KalloColors.text,
                    ),
                    const SizedBox(width: ComposerModeLabel._iconGap),
                    Text(
                      mealModeLabel(modes.mode),
                      style: dashBody(),
                      maxLines: 1,
                    ),
                    if (modes.cheatOn && levelShown > 0)
                      ClipRect(
                        child: Align(
                          alignment: Alignment.centerLeft,
                          widthFactor: levelShown,
                          child: Opacity(
                            opacity: levelShown,
                            child: Text(
                              ' ${cheatIntensityLabel(modes.intensity)}',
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
