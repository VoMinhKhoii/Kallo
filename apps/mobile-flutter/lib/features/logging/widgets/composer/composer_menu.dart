import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/widgets.dart';

import '../../../../models/logging/cheat.dart';
import '../../../../services/billing/feature_lock.dart';
import '../../../../shared/widgets/badges/premium_chip.dart';
import '../../../../shared/widgets/menu/morph/kallo_morph_menu.dart';
import '../../logic/composer/composer_modes.dart';
import '../../logic/meal_log_mode.dart';

class ComposerMenu extends StatelessWidget {
  const ComposerMenu({
    super.key,
    required this.modes,
    required this.builder,
    this.onOpenChanged,
  });

  static const Offset _plusCentre = Offset(26, 26);

  final ComposerModes modes;
  final ValueChanged<bool>? onOpenChanged;
  final Widget Function(BuildContext context, KalloMorphMenuHandle menu)
  builder;

  @override
  Widget build(BuildContext context) => KalloMorphMenu(
    label: 'logging.modeSelector.title'.tr(),
    mouth: _plusCentre,
    onOpenChanged: onOpenChanged,
    root: KalloMorphMenuPage(
      rows: [for (final mode in modes.offered) _modeRow(context, mode)],
    ),
    nested: KalloMorphMenuPage(
      title: 'logging.cheatIntensity.label'.tr(),
      rows: [
        for (final level in CheatIntensity.values)
          KalloMorphMenuRow(
            label: cheatIntensityLabel(level),
            checked: modes.cheatOn && level == modes.intensity,
            then:
                modes.locked.contains(MealLogMode.cheat)
                    ? MorphMenuThen.stay
                    : MorphMenuThen.close,
            onPick:
                modes.locked.contains(MealLogMode.cheat)
                    ? () => openPaywall(context)
                    : () => modes.onCheat(level),
          ),
      ],
    ),
    builder: builder,
  );

  KalloMorphMenuRow _modeRow(BuildContext context, MealLogMode mode) {
    final locked = modes.locked.contains(mode);
    final persistent = mode == MealLogMode.normal || mode == MealLogMode.cheat;
    return KalloMorphMenuRow(
      label: mealModeLabel(mode),
      description: mealModeDescription(mode),
      icon: mealModeIcon(mode),
      badge: locked ? const PremiumChip() : null,
      badgeLabel: locked ? 'paywall.premiumChip'.tr() : null,
      checked: persistent ? mode == modes.mode : null,
      then:
          locked
              ? MorphMenuThen.stay
              : mode == MealLogMode.cheat
              ? MorphMenuThen.next
              : MorphMenuThen.close,
      onPick:
          locked
              ? () => openPaywall(context)
              : switch (mode) {
                MealLogMode.normal => modes.onInstant,
                MealLogMode.cheat => _noop,
                MealLogMode.manual => modes.onManual,
                MealLogMode.barcode => modes.onScan ?? _noop,
              },
    );
  }

  static void _noop() {}
}
