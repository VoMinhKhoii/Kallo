import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/widgets.dart';

import '../../../../shared/widgets/surface/kallo_button.dart';
import '../../../../theme/kallo_theme.dart';
import '../../data/logging_day.dart';
import 'awaiting_day_meals.dart';

class AwaitingDayActions extends StatelessWidget {
  const AwaitingDayActions({
    super.key,
    required this.meals,
    required this.pending,
    required this.onConfirm,
    required this.onAddMissed,
  });

  final List<PersistedMeal> meals;
  final bool pending;
  final VoidCallback onConfirm;
  final VoidCallback onAddMissed;

  @override
  Widget build(BuildContext context) => Column(
    mainAxisSize: MainAxisSize.min,
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      AwaitingDayTotal(meals: meals),
      const SizedBox(height: KalloSpacing.sp4),
      KalloButton(
        title: tr('logging.feedArea.partialDayNotice.confirmAccept'),
        loading: pending,
        onPressed: pending ? null : onConfirm,
      ),
      KalloButton(
        title: tr('dashboard.adherenceHeatmap.dayDialog.addMissed'),
        variant: KalloButtonVariant.ghost,
        disabled: pending,
        onPressed: onAddMissed,
      ),
    ],
  );
}
