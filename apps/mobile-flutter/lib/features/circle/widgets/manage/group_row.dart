import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../../../models/social/chat_group.dart';
import '../../../../models/social/moderation.dart';
import '../../../../shared/widgets/surface/kallo_small_button.dart';
import '../../../../shared/widgets/toast/top_toast.dart';
import '../../../../theme/calm_tokens.dart';
import '../../../../theme/kallo_colors.dart';
import '../../../../theme/kallo_theme.dart';
import '../../data/chat_group_providers.dart';
import '../../data/feed_providers.dart';
import '../../logic/group_permissions.dart';
import '../../logic/groups/transfer_group_flow.dart';
import '../../logic/moderation_flows.dart';
import '../moderation/circle_action_sheet.dart';
import 'manage_row.dart';
import 'more_button.dart';

enum _GroupAction { report, leave, transfer }

/// A group the viewer is in: a glyph disc, its name, "Go to circle", and the
/// quiet `⋯` holding Report group and Leave group — each only when the
/// viewer may take it ([groupActionsFor]).
///
/// "Go to circle" is the row's one positive action — a small outline squircle
/// ([KalloSmallButton]) — so the list reads as places to go, not things to
/// get rid of.
class GroupRow extends ConsumerStatefulWidget {
  const GroupRow({super.key, required this.group});

  final ChatGroupIdentity group;

  @override
  ConsumerState<GroupRow> createState() => _GroupRowState();
}

class _GroupRowState extends ConsumerState<GroupRow> {
  /// True from the `⋯` tap until its whole flow ends (role load, sheet, the
  /// chosen action). The role loads on the tap, so a slow request leaves a
  /// window where more taps would each await the same future and then each
  /// push a sheet — stacked copies, and a second chance to repeat the action.
  /// Taps inside the window are ignored.
  bool _menuOpen = false;

  /// True once the viewer has left. The row stays on screen while the group
  /// list refetches (the tab keeps its data through a refresh), and a live
  /// row there would open a group the viewer is no longer in — so it is off
  /// until the refreshed list drops it.
  bool _left = false;

  ChatGroupIdentity get group => widget.group;

  /// Opens the Circle tab on this group's feed. `go`, not `push`: the Circle
  /// tab is a shell branch, and this page sits on a root route above the
  /// shell, so going there replaces the settings stack rather than stacking a
  /// second shell on top of it. The selection is what `CircleScreen` reads.
  void _goToCircle() {
    ref.read(circleSelectedViewProvider.notifier).state = group.id;
    GoRouter.of(context).go('/circle');
  }

  /// The viewer's permissions for this group, loaded on the tap — never
  /// guessed, and never fetched for every row of the list up front (a list of
  /// N groups must not fan out into N detail requests nobody asked for). A
  /// load that fails is a toast and a fresh fetch on the next tap, not a menu
  /// that offers what the server will refuse.
  Future<ChatGroupDetail?> _detail() async {
    final provider = chatGroupDetailProvider(group.id);
    try {
      return await ref.read(provider.future);
    } catch (_) {
      ref.invalidate(provider);
      if (mounted) {
        showTopToast(
          context,
          tr('groups.manage.groupLoadError'),
          variant: TopToastVariant.error,
        );
      }
      return null;
    }
  }

  Future<void> _openMenu() async {
    if (_menuOpen) return;
    _menuOpen = true;
    try {
      await _runMenu();
    } finally {
      _menuOpen = false;
    }
  }

  Future<void> _runMenu() async {
    final detail = await _detail();
    if (detail == null || !mounted) return;
    final allowed = groupActionsFor(detail);
    final transfer =
        detail.kind == 'group' && detail.myRole == 'owner' && !allowed.leave;
    if (!allowed.report && !allowed.leave && !transfer) return;
    final action = await showCircleActionSheet<_GroupAction>(
      context,
      title: group.title,
      actions: [
        if (allowed.report)
          CircleSheetAction(
            label: tr('groups.moderation.reportGroup'),
            value: _GroupAction.report,
          ),
        if (transfer)
          CircleSheetAction(
            label: tr('groups.feed.transferLeave'),
            value: _GroupAction.transfer,
            destructive: true,
          ),
        if (allowed.leave)
          CircleSheetAction(
            label: tr('groups.feed.leave'),
            value: _GroupAction.leave,
            destructive: true,
          ),
      ],
    );
    if (action == null || !mounted) return;
    switch (action) {
      case _GroupAction.report:
        await reportFlow(
          context,
          ref,
          kind: ReportTargetKind.chatGroup,
          targetId: group.id,
        );
      case _GroupAction.transfer:
        final transferred = await transferGroupFlow(
          context,
          ref,
          detail,
          closeSheet: false,
        );
        if (transferred && mounted) setState(() => _left = true);
      case _GroupAction.leave:
        final left = await leaveGroupFlow(context, ref, group.id);
        if (left && mounted) setState(() => _left = true);
    }
  }

  @override
  Widget build(BuildContext context) {
    return ManageRow(
      leading: const _GroupDisc(),
      title: group.title,
      trailing: [
        const SizedBox(width: KalloSpacing.sp2),
        KalloSmallButton(
          label: tr('groups.manage.goToCircle'),
          onPressed: _left ? null : _goToCircle,
        ),
        MoreButton(name: group.title, onPressed: _left ? null : _openMenu),
      ],
    );
  }
}

/// A group's disc: the people glyph on the warm track, so a group never reads
/// as one person's initials.
class _GroupDisc extends StatelessWidget {
  const _GroupDisc();

  @override
  Widget build(BuildContext context) => DecoratedBox(
    decoration: BoxDecoration(color: KalloColors.track, shape: BoxShape.circle),
    child: Center(
      child: Icon(LucideIcons.users300, size: KalloIcons.action, color: kInk),
    ),
  );
}
