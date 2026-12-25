import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/cupertino.dart';
import 'package:flutter/services.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../../../models/nutrition/nutrition.dart';
import '../../../../shared/widgets/menu/morph/kallo_morph_menu.dart';
import '../../../../theme/calm_tokens.dart';
import '../../../../theme/kallo_motion.dart';
import '../../../../theme/kallo_theme.dart';

const List<NutritionRangeInput> _ranges = [
  NutritionRangeInput.d7,
  NutritionRangeInput.d30,
  NutritionRangeInput.d90,
];

class NutritionRangeMenu extends StatelessWidget {
  const NutritionRangeMenu({
    super.key,
    required this.range,
    required this.pending,
    required this.onChanged,
  });

  final NutritionRangeInput range;
  final bool pending;
  final ValueChanged<NutritionRangeInput> onChanged;

  static const double _chevronInset = KalloSpacing.sp1;

  static String _label(NutritionRangeInput range) =>
      tr('nutrition.range.${range.value}');

  @override
  Widget build(BuildContext context) {
    final shown =
        range == NutritionRangeInput.auto ? NutritionRangeInput.d7 : range;
    return KalloMorphMenu(
      label: tr('nutrition.range.label'),
      root: KalloMorphMenuPage(
        rows: [
          for (final option in _ranges)
            KalloMorphMenuRow(
              label: _label(option),
              checked: option == shown,
              onPick: () {
                if (option != shown) onChanged(option);
              },
            ),
        ],
      ),
      builder: (_, menu) {
        void open() {
          HapticFeedback.lightImpact();
          menu.toggle();
        }

        return Semantics(
          key: menu.triggerKey,
          button: true,
          expanded: menu.isOpen,
          label: tr('nutrition.range.label'),
          value: _label(shown),
          onTap: open,
          excludeSemantics: true,
          child: CupertinoButton(
            onPressed: open,
            padding: EdgeInsets.zero,
            minimumSize: const Size.square(KalloIcons.hit),
            child: Transform.translate(
              offset: const Offset(_chevronInset, 0),
              child: AnimatedOpacity(
                opacity: pending ? 0.6 : 1,
                duration: KalloMotion.quick,
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text(_label(shown), maxLines: 1, style: dashBody()),
                    const SizedBox(width: KalloSpacing.sp1),
                    Icon(
                      LucideIcons.chevronDown300,
                      size: KalloIcons.tertiary,
                      color: kInkMuted,
                    ),
                  ],
                ),
              ),
            ),
          ),
        );
      },
    );
  }
}
