import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';

import '../../../../theme/calm_tokens.dart';
import '../../../../theme/kallo_colors.dart';
import '../../../../theme/kallo_theme.dart';
import '../../logic/meal_log_mode.dart';

/// Centered time divider that sits on top of a meal card: a hairline, the time
/// (── 1:04 AM ──), and a hairline — replacing the old left-rail time label.
///
/// Shared by every card in the feed, saved or not. A persisted card passes its
/// `loggedAt`; an unconfirmed one passes the moment it was entered, so the feed
/// reads as one continuous timeline instead of losing its rhythm at the card
/// the user is currently working on.
class MealTimeDivider extends StatelessWidget {
  const MealTimeDivider({super.key, required this.time, this.isCheat = false});

  final String time;
  final bool isCheat;

  @override
  Widget build(BuildContext context) {
    final line = Expanded(
      child: Divider(color: KalloColors.borderFaint, height: 1, thickness: 1),
    );
    return Row(
      children: [
        line,
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: KalloSpacing.sp3),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(time, style: dashMeta()),
              if (isCheat) ...[
                const SizedBox(width: KalloSpacing.sp3),
                Icon(
                  mealModeIcon(MealLogMode.cheat),
                  size: 16,
                  color: KalloColors.textMuted,
                ),
                const SizedBox(width: KalloSpacing.sp1),
                Text('logging.cheatMealCard.badge'.tr(), style: dashMeta()),
              ],
            ],
          ),
        ),
        line,
      ],
    );
  }
}
