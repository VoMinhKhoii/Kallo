import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../models/social/circle.dart';
import '../../../../shared/widgets/feedback/loading/load_swap.dart';
import '../states/circle_error.dart';
import '../states/friend_list_skeleton.dart';

class RosterStatus extends StatelessWidget {
  const RosterStatus({
    required this.friends,
    required this.onRetry,
    required this.child,
    this.fills = 0,
    super.key,
  });

  final AsyncValue<List<CircleMember>> friends;
  final VoidCallback onRetry;
  final Widget? child;
  final double fills;

  static const double minHeight = 280;

  @override
  Widget build(BuildContext context) => LoadSwap(
    placeholder: _room(
      const Align(
        alignment: Alignment.topCenter,
        child: FriendListSkeleton.card(),
      ),
    ),
    child:
        child ??
        (friends.hasError
            ? _room(
              Center(
                child: CircleErrorCard(
                  compact: true,
                  title: tr('groups.friendsLoadError'),
                  isRetrying: friends.isLoading,
                  onRetry: onRetry,
                ),
              ),
            )
            : null),
  );

  Widget _room(Widget state) => ConstrainedBox(
    constraints: BoxConstraints(
      minHeight: fills > minHeight ? fills : minHeight,
    ),
    child: state,
  );
}
