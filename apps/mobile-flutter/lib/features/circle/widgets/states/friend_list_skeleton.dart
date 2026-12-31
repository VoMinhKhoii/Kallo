import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';

import '../../../../shared/widgets/feedback/bones/text_bone.dart';
import '../../../../shared/widgets/feedback/loading/load_swap.dart';
import '../../../../shared/widgets/feedback/skeleton.dart';
import '../../../../theme/calm_tokens.dart';
import '../../../../theme/kallo_theme.dart';
import '../groups/info/group_person_row.dart';
import '../groups/info/group_rows_card.dart';
import '../manage/manage_row.dart';
import '../share/add_friend_row.dart';

class FriendListSkeleton extends StatelessWidget {
  const FriendListSkeleton({super.key})
    : padding = null,
      label = null,
      _disc = ManageRow.disc,
      _height = ManageRow.disc + KalloSpacing.sp3,
      _waitsFor = 'common.loading',
      _inCard = false;

  const FriendListSkeleton.page({super.key})
    : label = null,
      padding = const EdgeInsets.symmetric(
        horizontal: KalloSpacing.sp3,
        vertical: KalloSpacing.sp2,
      ),
      _disc = ManageRow.disc,
      _height = ManageRow.disc + KalloSpacing.sp3,
      _waitsFor = 'common.loading',
      _inCard = false;

  const FriendListSkeleton.card({super.key, this.label})
    : padding = null,
      _disc = GroupPersonRow.face,
      _height = GroupPersonRow.height,
      _waitsFor = 'common.loading',
      _inCard = true;

  const FriendListSkeleton.share({super.key})
    : padding = null,
      label = null,
      _disc = AddFriendRow.height - KalloSpacing.sp2 * 2,
      _height = AddFriendRow.height,
      _waitsFor = 'groups.shareMeal.loadingFriends',
      _inCard = false;

  final EdgeInsets? padding;
  final String? label;
  final double _disc;
  final double _height;
  final String _waitsFor;
  final bool _inCard;

  @override
  Widget build(BuildContext context) {
    final rows = [
      for (final width in const [0.45, 0.35, 0.4, 0.3]) _row(width),
    ];
    return Semantics(
      label: tr(_waitsFor),
      child: Padding(
        padding: padding ?? EdgeInsets.zero,
        child:
            _inCard
                ? GroupRowsCard(label: label, showDividers: true, rows: rows)
                : Column(mainAxisSize: MainAxisSize.min, children: rows),
      ),
    );
  }

  Widget _row(double width) => Container(
    height: _height,
    padding: EdgeInsets.symmetric(horizontal: _inCard ? KalloSpacing.sp4 : 0),
    child: SkeletonPulse(
      child: Row(
        children: [
          SkeletonCircle(size: _disc),
          const SizedBox(width: KalloSpacing.sp3),
          Expanded(child: TextBone(dashBody(), widthFactor: width)),
        ],
      ),
    ),
  );
}

class LaneSkeleton extends StatelessWidget {
  const LaneSkeleton({super.key});

  @override
  Widget build(BuildContext context) => const LoadSwap(
    placeholder: Align(
      alignment: Alignment.topCenter,
      child: FriendListSkeleton.share(),
    ),
    child: null,
  );
}
