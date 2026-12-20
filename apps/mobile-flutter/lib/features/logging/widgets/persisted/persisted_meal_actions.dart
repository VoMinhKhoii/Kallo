import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../../../services/billing/entitlement_state.dart';
import '../../../../services/billing/feature_lock.dart';
import '../../../circle/widgets/share/show_share_meal_sheet.dart';
import '../../data/logging_models.dart';
import '../../data/mutations/log_again_attempts.dart';
import '../actions/meal_action_icon_button.dart';
import 'persisted_meal_share_to_circle_button.dart';

/// Log again (`relog`) and share with friends (`copy_split`) are gated: while
/// the plan lacks one, its icon wears a [PremiumDot] and a tap opens the
/// paywall instead of the action.
class PersistedMealActions extends ConsumerWidget {
  const PersistedMealActions({super.key, required this.meal, this.onLogAgain});

  final PersistedMeal meal;

  /// Re-log this meal onto the current day — a deterministic server-side copy.
  final Future<void> Function()? onLogAgain;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final relog = premiumGate(ref, PremiumFeature.relog);
    final share = premiumGate(ref, PremiumFeature.copySplit);
    final loggingAgain = ref.watch(logAgainBusyProvider(meal.id));
    // Edit and Remove are not here: they live in the card's hold menu
    // (MealHoldMenu), so the row under a meal is only what you do WITH it —
    // log it again, send it, share it to your circle.
    return Row(
      children: [
        if (onLogAgain != null)
          _LogAgainButton(
            onLogAgain: onLogAgain!,
            locked: relog.locked,
            pending: loggingAgain,
          ),
        if (meal.mealItemGroups.isNotEmpty)
          MealActionIconButton(
            icon: LucideIcons.userPlus300,
            label: 'logging.persistedMealCard.shareWithFriends'.tr(),
            locked: share.locked,
            onTap: share.tap(context, () => showShareMealSheet(context, meal)),
          ),
        const Spacer(),
        PersistedMealShareToCircleButton(mealId: meal.id, share: meal.share),
      ],
    );
  }
}

class _LogAgainButton extends StatelessWidget {
  const _LogAgainButton({
    required this.onLogAgain,
    required this.locked,
    required this.pending,
  });

  final Future<void> Function() onLogAgain;

  /// The plan lacks `relog`: the glyph wears the dot and a tap opens the
  /// paywall instead of duplicating.
  final bool locked;

  final bool pending;

  @override
  Widget build(BuildContext context) {
    return MealActionIconButton(
      icon: LucideIcons.rotateCcw300,
      label: 'logging.persistedMealCard.logAgain'.tr(),
      pending: pending,
      locked: locked,
      onTap: PremiumGate(
        locked: locked,
      ).tap(context, pending ? null : () => onLogAgain()),
    );
  }
}
