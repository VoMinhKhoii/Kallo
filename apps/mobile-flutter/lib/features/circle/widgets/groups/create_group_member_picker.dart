import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/cupertino.dart';

import '../../../../models/social/circle.dart';
import '../../../../theme/calm_tokens.dart';
import '../../../../theme/kallo_theme.dart';
import 'friend_pick_row.dart';
import 'info/group_rows_card.dart';
import 'info/group_search_field.dart';

class CreateGroupMemberPicker extends StatelessWidget {
  const CreateGroupMemberPicker({
    required this.friends,
    required this.searchController,
    required this.selected,
    required this.onToggle,
    super.key,
  });

  final List<CircleMember> friends;
  final TextEditingController searchController;
  final Set<String> selected;
  final ValueChanged<String> onToggle;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      Row(
        children: [
          Expanded(
            child: Text(
              tr('groups.createGroup.membersLabel'),
              style: kGroupLabel(),
            ),
          ),
          Text(
            tr(
              'groups.createGroup.membersCount',
              namedArgs: {'count': '${selected.length}'},
            ),
            style: dashMeta(),
          ),
        ],
      ),
      const SizedBox(height: KalloSpacing.sp2),
      GroupSearchField(controller: searchController),
      const SizedBox(height: KalloSpacing.sp3),
      ValueListenableBuilder(
        valueListenable: searchController,
        builder: (context, value, _) {
          final query = value.text.trim().toLowerCase();
          final filtered = friends.where(
            (friend) => friend.profile.label.toLowerCase().contains(query),
          );
          if (filtered.isEmpty) {
            return Text(
              tr('groups.createGroup.noMatches'),
              textAlign: TextAlign.center,
              style: dashMeta(),
            );
          }
          return GroupRowsCard(
            rows: [
              for (final friend in filtered)
                FriendPickRow(
                  key: ValueKey(friend.profile.userId),
                  profile: friend.profile,
                  selected: selected.contains(friend.profile.userId),
                  onTap: () => onToggle(friend.profile.userId),
                ),
            ],
          );
        },
      ),
    ],
  );
}
