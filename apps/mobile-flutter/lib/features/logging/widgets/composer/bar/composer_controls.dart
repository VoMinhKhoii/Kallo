import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/widgets.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../../../../services/billing/feature_lock.dart';
import '../../../../../shared/widgets/menu/morph/kallo_morph_menu.dart';
import '../../../../../theme/kallo_colors.dart';
import '../../../../../theme/kallo_theme.dart';
import '../../../logic/composer/composer_modes.dart';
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
    final voice = modes.onVoice == null ? 0 : 1;
    return SizedBox(
      height: KalloIcons.hit,
      child: Stack(
        children: [
          Positioned(
            left: KalloIcons.hit,
            right: KalloIcons.hit * (1 + voice),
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
              right: KalloIcons.hit * growth,
              child: Reveal(
                shown: !analyzing,
                child: ComposerRoundButton(
                  quiet: true,
                  label: 'logging.voice.open'.tr(),
                  onTap: switch (modes.onLockedVoice) {
                    final onLocked? => () {
                      onLocked();
                      openPaywall(context);
                    },
                    null => onVoice,
                  },
                  child: Icon(
                    LucideIcons.mic300,
                    size: KalloIcons.action,
                    color: KalloColors.textSoft,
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
}
