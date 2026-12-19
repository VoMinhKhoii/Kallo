import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/widgets.dart';

import '../../../logging/logic/timeline_utils.dart';
import '../../logic/dashboard_spacing.dart';
import '../chrome/week_day_cell.dart';

class PendingWeek extends StatelessWidget {
  const PendingWeek({super.key, required this.todayDate});

  final String todayDate;

  @override
  Widget build(BuildContext context) {
    final locale = context.locale.toString();
    return Padding(
      padding: const EdgeInsets.only(bottom: DashboardSpacing.block),
      child: SizedBox(
        height:
            WeekDayCell.height +
            MediaQuery.textScalerOf(context).scale(14) * 1.25 -
            14 * 1.25,
        child: IgnorePointer(
          child: Row(
            children: [
              for (final date in buildCenteredStripFromAnchor(todayDate).days)
                Expanded(
                  child: WeekDayCell(
                    date: date,
                    isToday: date == todayDate,
                    isSelected: date == todayDate,
                    isAfterToday: date.compareTo(todayDate) > 0,
                    cell: null,
                    locale: locale,
                    onSelectDay: (_) {},
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }
}
