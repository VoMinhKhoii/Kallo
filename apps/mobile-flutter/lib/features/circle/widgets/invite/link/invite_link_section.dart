import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../data/links/invites.dart';
import '../../links/share_link.dart';
import '../../states/add_friend_profile_error.dart';
import '../../states/add_friend_skeleton.dart';

class InviteLinkSection extends ConsumerWidget {
  const InviteLinkSection({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final link = ref.watch(friendLinkProvider);
    return link.when(
      loading: () => const AddFriendProfileSkeleton(),
      error:
          (_, __) => AddFriendProfileError(
            busy: link.isLoading,
            onRetry: () => ref.invalidate(friendLinkProvider),
          ),
      data:
          (link) => ShareLink(
            link: link,
            label: tr('groups.invite.yourLink'),
            text: tr('groups.invite.shareText'),
          ),
    );
  }
}
