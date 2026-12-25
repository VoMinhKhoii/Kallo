import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../../../services/billing/entitlement_state.dart';
import '../../../../services/billing/feature_lock.dart';
import '../../../../shared/widgets/badges/premium_chip.dart';
import '../../../../shared/widgets/menu/morph/kallo_morph_menu.dart';
import '../../../../shared/widgets/sheet/kallo_sheet.dart';
import '../../../../theme/calm_tokens.dart';
import '../../../../theme/kallo_theme.dart';
import 'add_friend_sheet.dart';
import '../groups/create_group_sheet.dart';

Future<void> showCreateGroupSheet(BuildContext context) => showNhamSheet<void>(
  context,
  isScrollControlled: true,
  builder: (_) => const CreateGroupSheet(),
);

class CircleAddMenu extends ConsumerWidget {
  const CircleAddMenu({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final group = premiumGate(ref, PremiumFeature.unlimitedCircle);
    return KalloMorphMenu(
      label: tr('groups.page.addFriend'),
      root: KalloMorphMenuPage(
        rows: [
          KalloMorphMenuRow(
            label: tr('groups.page.addFriend'),
            icon: LucideIcons.userPlus300,
            onPick: () => showAddFriendSheet(context),
          ),
          KalloMorphMenuRow(
            label: tr('groups.page.createGroup'),
            icon: LucideIcons.users300,
            badge: group.locked ? const PremiumChip() : null,
            badgeLabel: group.locked ? tr('paywall.premiumChip') : null,
            onPick: group.tap(context, () => showCreateGroupSheet(context)),
          ),
        ],
      ),
      builder:
          (_, menu) => IconButton(
            key: menu.triggerKey,
            tooltip: tr('groups.page.addFriend'),
            onPressed: () {
              HapticFeedback.lightImpact();
              menu.toggle();
            },
            padding: EdgeInsets.zero,
            constraints: const BoxConstraints.tightFor(width: 44, height: 44),
            icon: Icon(
              LucideIcons.userPlus300,
              size: KalloIcons.size,
              color: kInk,
            ),
          ),
    );
  }
}
