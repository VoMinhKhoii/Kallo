import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../../../models/social/circle.dart';
import '../../../../shared/widgets/avatar/profile_avatar.dart';
import '../../../../theme/kallo_colors.dart';
import '../../../../theme/calm_tokens.dart';
import '../../../../theme/kallo_motion.dart';
import '../../../../theme/kallo_theme.dart';
import 'info/group_person_row.dart';

class FriendPickRow extends StatelessWidget {
  const FriendPickRow({
    required this.profile,
    required this.selected,
    required this.onTap,
    super.key,
  });

  final CircleProfile profile;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => GroupPersonRow(
    leading: ProfileAvatarDisc(profile: profile, size: GroupPersonRow.face),
    label: profile.label,
    selected: selected,
    trailing: _Check(selected: selected),
    onTap: onTap,
  );
}

class _Check extends StatelessWidget {
  const _Check({required this.selected});

  final bool selected;

  @override
  Widget build(BuildContext context) => AnimatedContainer(
    duration: KalloMotion.press,
    width: 24,
    height: 24,
    decoration: BoxDecoration(
      color: selected ? kInk : null,
      shape: BoxShape.circle,
      border:
          selected ? null : Border.all(color: KalloColors.border, width: 1.5),
    ),
    child:
        selected
            ? Icon(
              LucideIcons.check300,
              size: KalloIcons.data,
              color: KalloColors.elev,
            )
            : null,
  );
}
