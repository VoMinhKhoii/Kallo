import 'dart:math' as math;

import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../../models/social/chat_group.dart';
import '../../../../../models/social/circle.dart';
import '../../../../../services/billing/entitlement_state.dart';
import '../../../../../services/billing/feature_lock.dart';
import '../../../../../shared/widgets/badges/premium_chip.dart';
import '../../../../../shared/widgets/sheet/kallo_sheet_sub_header.dart';
import '../../../../../shared/widgets/sheet/sheet_capsule_button.dart';
import '../../../../../theme/calm_tokens.dart';
import '../../../../../theme/kallo_theme.dart';
import '../../../data/circle_providers.dart';
import '../../../data/local_blocks.dart';
import '../../../logic/groups/group_pick_draft.dart';
import '../../../logic/groups/group_picks.dart';
import '../friend_pick_row.dart';
import '../group_pick_error.dart';
import '../roster_status.dart';
import 'group_rows_card.dart';
import 'group_search_field.dart';

class GroupAddPage extends ConsumerWidget {
  const GroupAddPage({
    required this.group,
    required this.draft,
    required this.busy,
    required this.onToggle,
    required this.onBack,
    required this.onAdd,
    super.key,
  });

  final ChatGroupDetail group;
  final GroupPickDraft draft;
  final bool busy;
  final ValueChanged<String> onToggle;
  final VoidCallback onBack;
  final ValueChanged<List<String>> onAdd;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final gate = premiumGate(ref, PremiumFeature.unlimitedCircle);
    final friends = ref.watch(visibleCircleFriendsProvider);
    final list = friends.valueOrNull;
    final candidates =
        list == null ? <CircleMember>[] : addCandidates(list, group);
    final picks = eligiblePicks(draft.selected, candidates);
    final rejection = activeRejection(draft.rejection, picks);
    final ready = friends is AsyncData && !(rejection?.blocks ?? false);
    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        KalloSheetSubHeader(
          title: tr('groups.info.addMembers'),
          onBack: onBack,
          trailing: SheetCapsuleButton(
            label:
                picks.isEmpty
                    ? tr('groups.info.addCta')
                    : tr(
                      'groups.info.addCount',
                      namedArgs: {'count': '${picks.length}'},
                    ),
            onTap:
                picks.isEmpty
                    ? null
                    : gate.tap(
                      context,
                      busy || !ready ? null : () => onAdd(picks),
                    ),
          ),
        ),
        Flexible(
          child: LayoutBuilder(
            builder: (context, box) {
              final pad = EdgeInsets.fromLTRB(
                KalloSpacing.sp4,
                0,
                KalloSpacing.sp4,
                (list == null ? 0 : KalloSpacing.sp6) +
                    MediaQuery.paddingOf(context).bottom,
              );
              return SingleChildScrollView(
                physics: const ClampingScrollPhysics(),
                padding: pad,
                child:
                    list == null
                        ? ConstrainedBox(
                          constraints: BoxConstraints(
                            minHeight:
                                box.hasBoundedHeight
                                    ? math.max(0, box.maxHeight - pad.vertical)
                                    : 0,
                          ),
                          child: RosterStatus(
                            friends: friends,
                            onRetry:
                                () => ref.invalidate(circleFriendsProvider),
                          ),
                        )
                        : Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            if (rejection != null)
                              Padding(
                                key: draft.actionsKey,
                                padding: const EdgeInsets.fromLTRB(
                                  KalloSpacing.sp4,
                                  0,
                                  KalloSpacing.sp4,
                                  KalloSpacing.sp3,
                                ),
                                child: GroupPickError(
                                  rejection: rejection,
                                  members: candidates,
                                  failedKey: 'groups.info.addError',
                                ),
                              ),
                            _body(candidates, gate.locked),
                          ],
                        ),
              );
            },
          ),
        ),
      ],
    );
  }

  Widget _body(List<CircleMember> candidates, bool locked) {
    if (candidates.isEmpty) {
      return Padding(
        padding: const EdgeInsets.all(KalloSpacing.sp4),
        child: Text(
          tr('groups.info.everyoneIn'),
          textAlign: TextAlign.center,
          style: dashMeta(),
        ),
      );
    }
    return ValueListenableBuilder<TextEditingValue>(
      valueListenable: draft.search,
      builder: (context, value, _) {
        final query = value.text.trim().toLowerCase();
        final filtered =
            candidates
                .where((f) => f.profile.label.toLowerCase().contains(query))
                .toList();
        return Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            GroupSearchField(controller: draft.search),
            const SizedBox(height: KalloSpacing.sp5),
            if (filtered.isEmpty)
              Padding(
                padding: const EdgeInsets.all(KalloSpacing.sp4),
                child: Text(tr('groups.info.noMatches'), style: dashMeta()),
              )
            else
              GroupRowsCard(
                label: tr('groups.info.candidatesHeading'),
                labelTrailing: locked ? const PremiumChip() : null,
                rows: [
                  for (final friend in filtered)
                    FriendPickRow(
                      profile: friend.profile,
                      selected: draft.selected.contains(friend.profile.userId),
                      onTap: () => onToggle(friend.profile.userId),
                    ),
                ],
              ),
          ],
        );
      },
    );
  }
}
