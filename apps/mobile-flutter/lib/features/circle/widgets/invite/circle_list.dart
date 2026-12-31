import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../shared/widgets/feedback/loading/async_load.dart';
import '../../../../theme/calm_tokens.dart';
import '../../../../theme/kallo_theme.dart';
import '../../data/circle_providers.dart';
import '../../data/local_blocks.dart';
import '../manage/friend_row.dart';
import '../states/circle_error.dart';
import '../states/friend_list_skeleton.dart';

class CircleListSection extends ConsumerWidget {
  const CircleListSection({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final friendsAsync = ref.watch(visibleCircleFriendsProvider);
    return friendsAsync.swap(
      placeholder: const FriendListSkeleton(),
      error:
          (_, __) => CircleErrorCard(
            compact: true,
            title: tr('groups.friendsLoadError'),
            isRetrying: friendsAsync.isLoading,
            onRetry: () => ref.invalidate(circleFriendsProvider),
          ),
      data: (members) {
        final circle = members.where((m) => m.isAccepted).toList();
        if (circle.isEmpty) {
          return Text(tr('groups.circle.empty'), style: dashMeta());
        }
        return Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // Group label, mixed case: the uppercase eyebrow is retired as a
            // section header (calm_tokens.dart, dashEyebrow).
            Text(
              tr(
                'groups.circle.title',
                namedArgs: {'count': '${circle.length}'},
              ),
              style: kGroupLabel(),
            ),
            const SizedBox(height: KalloSpacing.sp2),
            for (final member in circle)
              FriendRow(
                key: ValueKey(member.profile.userId),
                profile: member.profile,
              ),
          ],
        );
      },
    );
  }
}
