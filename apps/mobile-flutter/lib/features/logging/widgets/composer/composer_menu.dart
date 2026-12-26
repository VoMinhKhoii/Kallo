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

  final ComposerModes modes;
  final ValueChanged<bool>? onOpenChanged;
  final Widget Function(BuildContext context, KalloMorphMenuHandle menu)
  builder;

  @override
  Widget build(BuildContext context) => KalloMorphMenu(
    label: 'logging.modeSelector.title'.tr(),
    covers: true,
    onOpenChanged: onOpenChanged,
    root: KalloMorphMenuPage(
      rows: [
        _mode(
          context,
          MealLogMode.normal,
          checked: modes.mode == MealLogMode.normal,
          onPick: modes.onInstant,
        ),
        _mode(
          context,
          MealLogMode.cheat,
          checked: modes.cheatOn,
          then: MorphMenuThen.next,
        ),
        _mode(context, MealLogMode.manual, onPick: modes.onManual),
        if (modes.onScan case final onScan?)
          _mode(context, MealLogMode.barcode, onPick: onScan),
      ],
    ),
    nested: KalloMorphMenuPage(
      title: 'logging.cheatIntensity.label'.tr(),
      minWidth: 268,
      rows: [
        for (final level in CheatIntensity.values)
          _gated(
            context,
            MealLogMode.cheat,
            label: cheatIntensityLabel(level),
            checked: modes.cheatOn && level == modes.intensity,
            onPick: () => modes.onCheat(level),
          ),
      ],
    ),
    builder: builder,
  );

  KalloMorphMenuRow _mode(
    BuildContext context,
    MealLogMode mode, {
    bool? checked,
    MorphMenuThen then = MorphMenuThen.close,
    VoidCallback? onPick,
  }) => _gated(
    context,
    mode,
    label: mealModeLabel(mode),
    description: mealModeDescription(mode),
    icon: mealModeIcon(mode),
    checked: checked,
    then: then,
    onPick: onPick,
  );

  KalloMorphMenuRow _gated(
    BuildContext context,
    MealLogMode mode, {
    required String label,
    String? description,
    IconData? icon,
    bool? checked,
    MorphMenuThen then = MorphMenuThen.close,
    VoidCallback? onPick,
  }) {
    final locked = modes.locked.contains(mode);
    return KalloMorphMenuRow(
      label: label,
      description: description,
      icon: icon,
      checked: checked,
      badge: locked ? const PremiumChip() : null,
      badgeLabel: locked ? 'paywall.premiumChip'.tr() : null,
      then: locked ? MorphMenuThen.stay : then,
      onPick: locked ? () => openPaywall(context) : onPick,
    );
  }
}
