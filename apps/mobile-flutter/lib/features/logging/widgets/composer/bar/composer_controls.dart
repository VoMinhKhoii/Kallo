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
import 'mode_split.dart';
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
    required this.onSubmit,
    required this.onCancel,
  });

  final ComposerModes modes;
  final KalloMorphMenuHandle menu;
  final bool grown;
  final double growth;
  final bool analyzing;
  final bool canSubmit;
  final VoidCallback onSubmit;
  final VoidCallback? onCancel;

  @override
  Widget build(BuildContext context) {
    final stops = analyzing && !canSubmit && onCancel != null;
    final split = grown && !analyzing;
    final camera = modes.onCamera == null ? 0 : 1;
    final voice = modes.onVoice == null ? 0 : 1;
    return SizedBox(
      height: KalloIcons.hit,
      child: Stack(
        children: [
          Positioned(
            left: KalloIcons.hit,
            right: KalloIcons.hit * (1 + camera + voice),
            child: ModeSplitArrival(
              split: split,
              fromLeft: 10,
              child: Align(
                alignment: Alignment.centerLeft,
                child: ComposerModeLabel(modes: modes, menu: menu),
              ),
            ),
          ),
          ComposerRoundButton(
            key: menu.triggerKey,
            label: 'logging.modeSelector.title'.tr(),
            value: modes.spoken,
            expanded: menu.isOpen,
            onTap: menu.toggle,
            child: ModeSplitArrival(
              split: split,
              fromScale: Reveal.hiddenScale,
              child: Icon(
                LucideIcons.plus300,
                size: KalloIcons.action,
                color: KalloColors.text,
              ),
            ),
          ),
          Positioned(
            left: ComposerModeIcon.inCircle,
            top: ComposerModeIcon.inCircle,
            child: ComposerModeIcon(mode: modes.mode, split: split),
          ),
          if (modes.onVoice case final onVoice?)
            Positioned(
              right: KalloIcons.hit * (camera + growth),
              child: Reveal(
                shown: !analyzing,
                child: _tool(
                  'logging.voice.open'.tr(),
                  onVoice,
                  LucideIcons.mic300,
                ),
              ),
            ),
          if (modes.onCamera case final onCamera?)
            Positioned(
              right: 0,
              child: Transform.translate(
                offset: Offset(-KalloIcons.hit * growth, 0),
                child: Reveal(
                  shown: !analyzing,
                  child: _tool(
                    'logging.barcode.title'.tr(),
                    onCamera,
                    mealModeIcon(MealLogMode.barcode),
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

  Widget _tool(String label, VoidCallback onTap, IconData icon) =>
      ComposerRoundButton(
        label: label,
        quiet: true,
        onTap: onTap,
        child: Icon(icon, size: KalloIcons.action, color: KalloColors.textSoft),
      );
}
