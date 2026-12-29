import 'package:flutter/material.dart';

import '../../../../models/social/circle.dart';
import '../../../../shared/widgets/avatar/profile_avatar.dart';
import 'info/group_person_row.dart';
import 'pick_check.dart';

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
    trailing: PickCheck(selected: selected),
    onTap: onTap,
  );
}
