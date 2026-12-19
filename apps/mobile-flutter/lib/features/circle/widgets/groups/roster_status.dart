import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../models/social/circle.dart';
import '../states/circle_error.dart';
import '../states/friend_list_skeleton.dart';

class RosterStatus extends StatelessWidget {
  const RosterStatus({required this.friends, required this.onRetry, super.key});

  final AsyncValue<List<CircleMember>> friends;
  final VoidCallback onRetry;

  static const double minHeight = 280;

  @override
  Widget build(BuildContext context) => ConstrainedBox(
    constraints: const BoxConstraints(minHeight: minHeight),
    child:
        friends.hasError
            ? Center(
              child: CircleErrorCard(
                compact: true,
                title: tr('groups.friendsLoadError'),
                isRetrying: friends.isLoading,
                onRetry: onRetry,
              ),
            )
            : Align(
              alignment: Alignment.topCenter,
              child: FriendListSkeleton(semanticsLabel: tr('common.loading')),
            ),
  );
}
