import 'dart:ui' show lerpDouble;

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

  static const double _nameSlide = 10;
  static const double _plusFrom = 0.6;
  static const double _tappableFrom = 0.5;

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
    return SizedBox(
      height: KalloIcons.hit,
      child: Stack(
        children: [
          Positioned(
            left: KalloIcons.hit,
            right: KalloIcons.hit * (modes.onCamera == null ? 1 : 2),
            child: ModeSplitArrival(
              split: split,
              builder:
                  (_, shown, child) => IgnorePointer(
                    ignoring: !split || shown < _tappableFrom,
                    child: ExcludeSemantics(
                      excluding: !split,
                      child: Opacity(
                        opacity: shown,
                        child: Transform.translate(
                          offset: Offset(-_nameSlide * (1 - shown), 0),
                          child: child,
                        ),
                      ),
                    ),
                  ),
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
              builder:
                  (_, shown, child) => Opacity(
                    opacity: shown,
                    child: Transform.scale(
                      scale: lerpDouble(_plusFrom, 1, shown),
                      child: child,
                    ),
                  ),
              child: _glyph(LucideIcons.plus300),
            ),
          ),
          ComposerModeIcon(mode: modes.mode, split: split),
          if (modes.onCamera case final onCamera?)
            Positioned(
              right: 0,
              child: Transform.translate(
                offset: Offset(-KalloIcons.hit * growth, 0),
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
