import 'package:flutter/widgets.dart';

import '../../../../../shared/widgets/menu/morph/kallo_morph_menu.dart';
import '../../../../../shared/widgets/typography/painted_text_style.dart';
import '../../../../../theme/calm_tokens.dart';
import '../../../../../theme/kallo_theme.dart';
import '../../../logic/composer/composer_modes.dart';
import '../../../logic/meal_log_mode.dart';

class ComposerModeLabel extends StatefulWidget {
  const ComposerModeLabel({super.key, required this.modes, required this.menu});

  static const double gap = KalloSpacing.sp1_5;

  final ComposerModes modes;
  final KalloMorphMenuHandle menu;

  @override
  State<ComposerModeLabel> createState() => _ComposerModeLabelState();
}

class _ComposerModeLabelState extends State<ComposerModeLabel> {
  final _button = GlobalKey();

  void _open() => widget.menu.toggle(from: _button);

  @override
  Widget build(BuildContext context) {
    final modes = widget.modes;
    return Semantics(
      key: _button,
      button: true,
      expanded: widget.menu.isOpen,
      label: modes.spoken,
      excludeSemantics: true,
      onTap: _open,
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTap: _open,
        child: Container(
          height: KalloIcons.hit,
          padding: const EdgeInsets.only(
            left: ComposerModeLabel.gap * 2 + KalloIcons.action,
            right: ComposerModeLabel.gap,
          ),
          child: LayoutBuilder(
            builder:
                (context, box) => FittedBox(
                  fit: BoxFit.scaleDown,
                  alignment: Alignment.centerLeft,
                  child: Text.rich(
                    _nameWithin(context, box.maxWidth),
                    maxLines: 1,
                  ),
                ),
          ),
        ),
      ),
    );
  }

  TextSpan _nameWithin(BuildContext context, double room) {
    final modes = widget.modes;
    TextSpan painted(String text, TextStyle style) =>
        TextSpan(text: text, style: paintedTextStyle(context, style));
    final name = painted(mealModeLabel(modes.mode), dashBody());
    if (!modes.cheatOn) return name;
    final withLevel = TextSpan(
      children: [
        name,
        painted(
          ' ${cheatIntensityLabel(modes.intensity)}',
          dashBody(color: kInkMuted),
        ),
      ],
    );
    final painter = TextPainter(
      text: withLevel,
      textDirection: Directionality.of(context),
      textScaler: MediaQuery.textScalerOf(context),
      maxLines: 1,
    )..layout();
    final width = painter.width;
    painter.dispose();
    return width <= room ? withLevel : name;
  }
}
