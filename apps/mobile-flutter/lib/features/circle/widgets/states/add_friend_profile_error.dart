import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/widgets.dart';

import '../../../../shared/widgets/feedback/inline_retry.dart';
import '../../../../theme/kallo_colors.dart';
import '../../../../theme/kallo_theme.dart';
import 'add_friend_skeleton.dart';

class AddFriendProfileError extends StatelessWidget {
  const AddFriendProfileError({
    super.key,
    required this.onRetry,
    this.busy = false,
  });

  final VoidCallback onRetry;
  final bool busy;

  @override
  Widget build(BuildContext context) {
    return ConstrainedBox(
      constraints: const BoxConstraints(
        minHeight: AddFriendProfileSkeleton.extent,
      ),
      child: DecoratedBox(
        decoration: BoxDecoration(
          color: KalloColors.track50,
          borderRadius: BorderRadius.circular(KalloRadii.containerLg),
        ),
        child: Padding(
          padding: const EdgeInsets.fromLTRB(
            KalloSpacing.sp4,
            13,
            KalloSpacing.sp4,
            3,
          ),
          child: Center(
            child: InlineRetry(
              message: tr('groups.invite.loadError'),
              busy: busy,
              onRetry: onRetry,
            ),
          ),
        ),
      ),
    );
  }
}
