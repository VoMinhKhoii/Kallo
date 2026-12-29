import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/widgets.dart';

import '../../../../models/nutrition/nutrition.dart';
import '../../../../shared/widgets/panes/pane_insets.dart';
import '../../../../shared/widgets/panes/pane_slot.dart';
import '../../../../theme/calm_tokens.dart';
import '../../../../theme/kallo_theme.dart';
import 'range_menu.dart';

class NutritionChartHeader extends StatelessWidget {
  const NutritionChartHeader({
    super.key,
    required this.slot,
    required this.oneDay,
    required this.range,
    required this.pending,
    required this.onRangeChanged,
  });

  static const double gap = KalloSpacing.sp1;

  final PaneSlot slot;
  final bool oneDay;
  final NutritionRangeInput range;
  final bool pending;
  final ValueChanged<NutritionRangeInput> onRangeChanged;

  @override
  Widget build(BuildContext context) => SliverPadding(
    padding: paneInsets(context, slot: slot, bottom: gap),
    sliver: SliverToBoxAdapter(
      child: Row(
        children: [
          Expanded(
            child: Text(
              tr('nutrition.chart.${oneDay ? 'day' : 'average'}'),
              style: kSectionHeader(),
            ),
          ),
          NutritionRangeMenu(
            range: range,
            pending: pending,
            onChanged: onRangeChanged,
          ),
        ],
      ),
    ),
  );
}
