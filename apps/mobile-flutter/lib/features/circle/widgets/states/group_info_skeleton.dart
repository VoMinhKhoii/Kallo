import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';

import '../../../../shared/widgets/feedback/bones/text_bone.dart';
import '../../../../shared/widgets/feedback/skeleton.dart';
import '../../../../shared/widgets/sheet/kallo_sheet_header.dart';
import '../../../../theme/calm_tokens.dart';
import '../../../../theme/kallo_theme.dart';
import 'friend_list_skeleton.dart';

class GroupDetailSkeleton extends StatelessWidget {
  const GroupDetailSkeleton({super.key});

  @override
  Widget build(BuildContext context) => Column(
    mainAxisSize: MainAxisSize.min,
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      const KalloSheetHeader(
        titleWidget: Padding(
          padding: EdgeInsets.only(top: KalloSpacing.sp2),
          child: SkeletonPulse(child: SkeletonCircle(size: 56)),
        ),
      ),
      Flexible(
        child: SingleChildScrollView(
          physics: const ClampingScrollPhysics(),
          padding: EdgeInsets.fromLTRB(
            KalloSpacing.sp4,
            0,
            KalloSpacing.sp4,
            KalloSpacing.sp6 + MediaQuery.paddingOf(context).bottom,
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              SkeletonPulse(
                child: Column(
                  spacing: KalloSpacing.sp1,
                  children: [
                    TextBone(kPageTitle(), width: 160),
                    TextBone(dashMeta(), width: 80),
                  ],
                ),
              ),
              const SizedBox(height: KalloSpacing.sp6),
              FriendListSkeleton.card(label: tr('groups.info.membersHeading')),
            ],
          ),
        ),
      ),
    ],
  );
}
