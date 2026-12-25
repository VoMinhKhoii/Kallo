import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/widgets.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../../../../shared/widgets/menu/morph/kallo_morph_menu.dart';
import '../../../../../theme/kallo_colors.dart';
import '../../../../../theme/kallo_theme.dart';
import '../../../logic/composer/composer_modes.dart';
import '../../../logic/meal_log_mode.dart';
import 'action_button.dart';
import 'mode_label.dart';
import 'reveal.dart';
import 'round_button.dart';

class ComposerControls extends StatelessWidget {
  const ComposerControls({
    super.key,
    required this.modes,
    required this.menu,
    required this.grown,
    required this.growth,
    required this.analyzing,
    required this.canSubmit,
    required this.onScan,
    required this.onSubmit,
    required this.onCancel,
  });

  final ComposerModes modes;
  final KalloMorphMenuHandle menu;
  final bool grown;
  final double growth;
  final bool analyzing;
  final bool canSubmit;
  final VoidCallback? onScan;
  final VoidCallback onSubmit;
  final VoidCallback? onCancel;

  @override
  Widget build(BuildContext context) {
    final stops = analyzing && !canSubmit && onCancel != null;
    final cheatAtRest = modes.cheatOn && !grown;
    return SizedBox(
      height: KalloIcons.hit,
      child: Stack(
        children: [
          Positioned(
            left: KalloIcons.hit + KalloSpacing.sp1_5,
            right: KalloIcons.hit * 2 + KalloSpacing.sp2,
            child: Align(
              alignment: Alignment.centerLeft,
              child: Reveal(
                shown: modes.cheatOn && grown,
                child: ComposerModeLabel(modes: modes, onTap: menu.toggle),
              ),
            ),
          ),
          ComposerRoundButton(
            key: menu.triggerKey,
            label: 'logging.modeSelector.title'.tr(),
            value:
                modes.cheatOn
                    ? '${mealModeLabel(modes.mode)} '
                        '${cheatIntensityLabel(modes.intensity)}'
                    : mealModeLabel(modes.mode),
            expanded: menu.isOpen,
            onTap: menu.toggle,
            child: Stack(
              alignment: Alignment.center,
              children: [
                Reveal(shown: !cheatAtRest, child: _glyph(LucideIcons.plus300)),
                Reveal(
                  shown: cheatAtRest,
                  child: _glyph(mealModeIcon(MealLogMode.cheat)),
                ),
              ],
            ),
          ),
          if (onScan case final onScan?)
            Positioned(
              right: 0,
              child: Transform.translate(
                offset: Offset(-KalloIcons.hit * growth, 0),
                child: Reveal(
                  shown: !analyzing,
                  child: ComposerRoundButton(
                    label: 'logging.barcode.title'.tr(),
                    onTap: onScan,
                    child: _glyph(mealModeIcon(MealLogMode.barcode)),
                  ),
                ),
              ),
            ),
          Positioned(
            right: 0,
            child: Reveal(
              shown: grown || stops,
              child: ComposerActionButton(
                stops: stops,
                onTap:
                    stops
                        ? onCancel
                        : canSubmit
                        ? onSubmit
                        : null,
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _glyph(IconData icon) =>
      Icon(icon, size: KalloIcons.action, color: KalloColors.text);
}
