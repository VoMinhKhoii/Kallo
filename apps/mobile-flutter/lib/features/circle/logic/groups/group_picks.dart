import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/foundation.dart';

import '../../../../models/http/api_error.dart';
import '../../../../models/social/chat_group.dart';
import '../../../../models/social/circle.dart';

enum PickRejectionKind { limit, failed }

class PickRejection {
  PickRejection(this.kind, Iterable<String> picks, [this.memberId])
    : picks = List.unmodifiable([...picks]..sort());

  final PickRejectionKind kind;
  final List<String> picks;
  final String? memberId;

  bool get blocks => kind == PickRejectionKind.limit;

  bool matches(List<String> current) => listEquals(picks, [...current]..sort());
}

List<String> eligiblePicks(
  Set<String> selected,
  Iterable<CircleMember> eligible,
) {
  final ids = {for (final member in eligible) member.profile.userId};
  return [
    for (final id in selected)
      if (ids.contains(id)) id,
  ]..sort();
}

PickRejection rejectionFor(Object error, List<String> picks) {
  if (error is ApiError && error.code == 'CIRCLE_LIMIT_REACHED') {
    return PickRejection(PickRejectionKind.limit, picks, error.memberId);
  }
  return PickRejection(PickRejectionKind.failed, picks);
}

CircleProfile? limitedProfile(
  PickRejection rejection,
  Iterable<CircleMember> members,
) {
  final id = rejection.memberId;
  if (!rejection.blocks || id == null || !rejection.picks.contains(id)) {
    return null;
  }
  for (final member in members) {
    if (member.profile.userId == id) return member.profile;
  }
  return null;
}

String pickRejectionMessage(
  PickRejection rejection,
  Iterable<CircleMember> members, {
  required String failedKey,
}) {
  if (!rejection.blocks) return tr(failedKey);
  final profile = limitedProfile(rejection, members);
  if (profile == null) return tr('groups.circleLimit.memberGeneric');
  return tr(
    'groups.circleLimit.memberNamed',
    namedArgs: {'name': profile.label},
  );
}

PickRejection? activeRejection(PickRejection? rejection, List<String> picks) =>
    rejection != null && rejection.matches(picks) ? rejection : null;

List<CircleMember> addCandidates(
  Iterable<CircleMember> friends,
  ChatGroupDetail group,
) {
  final memberIds = {for (final member in group.members) member.userId};
  return [
    for (final friend in friends)
      if (friend.isAccepted && !memberIds.contains(friend.profile.userId))
        friend,
  ];
}
