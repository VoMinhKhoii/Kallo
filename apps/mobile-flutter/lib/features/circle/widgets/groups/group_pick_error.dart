import 'package:flutter/widgets.dart';

import '../../../../models/social/circle.dart';
import '../../../../shared/widgets/feedback/error_note.dart';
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
  Widget build(BuildContext context) =>
      ErrorNote(pickRejectionMessage(rejection, members, failedKey: failedKey));
}
