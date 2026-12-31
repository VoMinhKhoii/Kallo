import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/widgets.dart';

import '../../../../models/social/circle.dart';
import '../../../../shared/widgets/avatar/profile_avatar.dart';
import '../../../../theme/calm_tokens.dart';
import '../../../../theme/kallo_theme.dart';
import '../moderation/friend_request_action.dart';
import 'manage_row.dart';

List<CircleMember> pendingFriendRequests(List<CircleMember> members) => [
  for (final edge in members)
    if (edge.status == 'pending' &&
        (edge.direction == 'incoming' || edge.direction == 'outgoing'))
      edge,
];

class FriendRequests extends StatelessWidget {
  const FriendRequests({required this.pending, super.key});
  final List<CircleMember> pending;
  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      Text(
        tr(
          'groups.circle.requestTitle',
          namedArgs: {'count': '${pending.length}'},
        ),
        style: kGroupLabel(),
      ),
      const SizedBox(height: KalloSpacing.sp2),
      for (final edge in pending)
        ManageRow(
          key: ValueKey(edge.friendshipId),
          leading: ProfileAvatarDisc(
            profile: edge.profile,
            size: ManageRow.disc,
          ),
          title: edge.profile.label,
          trailing: [FriendRequestAction(profile: edge.profile, edge: edge)],
        ),
      const SizedBox(height: KalloSpacing.sp3),
    ],
  );
}
