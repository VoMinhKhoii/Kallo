import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';

import '../../../../models/nutrition/nutrition.dart';
import '../../../../shared/widgets/list/list_row.dart';
import '../../../../shared/widgets/menu/morph/kallo_morph_menu.dart';
import '../../../../theme/kallo_motion.dart';
import '../../../../theme/kallo_theme.dart';

class CountedDaysRow extends StatelessWidget {
  const CountedDaysRow({
    super.key,
    required this.counted,
    required this.total,
    required this.scope,
    required this.picked,
    required this.onScopeChange,
  });

  final int counted;
  final int total;
  final NutritionDayScope scope;
  final NutritionDayScope picked;
  final ValueChanged<NutritionDayScope> onScopeChange;

  static String _name(NutritionDayScope scope) =>
      tr('nutrition.days.${scope.value}');

  String get _reason =>
      scope == NutritionDayScope.all
          ? tr('nutrition.days.allNote')
          : counted == 0
          ? tr(
            'nutrition.days.noneNote',
            namedArgs: {'allLabel': _name(NutritionDayScope.all)},
          )
          : tr('nutrition.days.completeNote');

  @override
  Widget build(BuildContext context) => KalloMorphMenu(
    label: tr('nutrition.days.menu'),
    edge: MorphMenuEdge.left,
    root: KalloMorphMenuPage(
      minWidth: 240,
      rows: [
        for (final option in [
          NutritionDayScope.complete,
          NutritionDayScope.all,
        ])
          KalloMorphMenuRow(
            label: _name(option),
            checked: option == picked,
            onPick: () {
              if (option != picked) onScopeChange(option);
            },
          ),
      ],
    ),
    builder:
        (_, menu) => Padding(
          key: menu.triggerKey,
          padding: const EdgeInsets.symmetric(horizontal: KalloSpacing.sp2),
          child: AnimatedOpacity(
            opacity: picked == scope ? 1 : 0.6,
            duration: KalloMotion.quick,
            child: ListRow(
              label: plural(
                'nutrition.days.counted',
                total,
                namedArgs: {'counted': '$counted', 'total': '$total'},
              ),
              subline: _reason,
              showChevron: true,
              onTap: () {
                HapticFeedback.lightImpact();
                menu.toggle();
              },
            ),
          ),
        ),
  );
}
