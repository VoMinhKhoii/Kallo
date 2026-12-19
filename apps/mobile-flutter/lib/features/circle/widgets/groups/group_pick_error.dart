import 'package:flutter/widgets.dart';

import '../../../../models/social/circle.dart';
import '../../../../theme/kallo_colors.dart';
import '../../../../theme/calm_tokens.dart';
import '../../logic/groups/group_picks.dart';

class GroupPickError extends StatelessWidget {
  const GroupPickError({
    required this.rejection,
    required this.members,
    required this.failedKey,
    super.key,
  });

  final PickRejection rejection;
  final List<CircleMember> members;
  final String failedKey;

  @override
  Widget build(BuildContext context) => Semantics(
    liveRegion: true,
    child: Text(
      pickRejectionMessage(rejection, members, failedKey: failedKey),
      style: dashMeta(color: KalloColors.danger),
    ),
  );
}
