import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/widgets.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../../../../shared/widgets/menu/morph/kallo_morph_menu.dart';
import '../../../../../theme/kallo_colors.dart';
import '../../../../../theme/kallo_theme.dart';
import '../../../logic/composer/composer_modes.dart';
import '../../../logic/meal_log_mode.dart';
import 'action_button.dart';
import 'bar_layout.dart';
import 'mode_label.dart';
import 'reveal.dart';
import 'round_button.dart';

class ComposerControls extends StatelessWidget {
  const ComposerControls({
    super.key,
    required this.modes,
    required this.menu,
    required this.modeKey,
    required this.layout,
    required this.grown,
    required this.typed,
    required this.analyzing,
    required this.canSubmit,
    required this.onSubmit,
    required this.onCancel,
  });

  final ComposerModes modes;
  final KalloMorphMenuHandle menu;
  final GlobalKey modeKey;
  final ComposerBarLayout layout;
  final bool grown;
  final bool typed;
  final bool analyzing;
  final bool canSubmit;
  final VoidCallback onSubmit;
  final VoidCallback? onCancel;

  @override
  Widget build(BuildContext context) {
    final stops = analyzing && !canSubmit && onCancel != null;
    return SizedBox(
      height: KalloIcons.hit,
      child: Stack(
        children: [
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
            child: _glyph(LucideIcons.plus300),
          ),
          Positioned(
            right: layout.labelRight,
            child: Transform.translate(
              offset: Offset(layout.shift, 0),
              child: Opacity(
                opacity: typed ? layout.secondRow : 1,
                child: Reveal(
                  shown: !analyzing && !menu.isOpen,
                  child: ComposerModeLabel(
                    key: modeKey,
                    modes: modes,
                    maxWidth: layout.labelMaxWidth,
                    levelShown: layout.secondRow,
                    expanded: menu.isOpen,
                    onTap: () => menu.toggle(from: modeKey),
                  ),
                ),
              ),
            ),
          ),
          if (modes.onCamera case final onCamera?)
            Positioned(
              right: 0,
              child: Transform.translate(
                offset: Offset(layout.shift, 0),
                child: Reveal(
                  shown: !analyzing,
                  child: ComposerRoundButton(
                    label: 'logging.barcode.title'.tr(),
                    onTap: onCamera,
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
