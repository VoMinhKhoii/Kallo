import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../../../models/social/chat_group.dart';
import '../../../../models/social/moderation.dart';
import '../../../../shared/widgets/menu/morph/kallo_morph_menu.dart';
import '../../../../shared/widgets/surface/kallo_small_button.dart';
import '../../../../shared/widgets/toast/top_toast.dart';
import '../../../../theme/calm_tokens.dart';
import '../../../../theme/kallo_colors.dart';
import '../../../../theme/kallo_theme.dart';
import '../../data/chat_group_providers.dart';
import '../../data/feed_providers.dart';
import '../../logic/group_permissions.dart';
import '../../logic/groups/disband_group_flow.dart';
import '../../logic/groups/transfer_group_flow.dart';
import '../../logic/moderation_flows.dart';
import 'manage_row.dart';
import 'more_button.dart';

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
  /// True while the role loads for a `⋯` tap and while a picked action runs.
  /// Taps inside either window are ignored.
  bool _busy = false;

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

  Future<void> _run(Future<void> Function() flow) async {
    if (_busy) return;
    _busy = true;
    try {
      await flow();
    } finally {
      _busy = false;
    }
  }

  Future<void> _openMenu(KalloMorphMenuHandle menu) => _run(() async {
    final detail = await _detail();
    if (detail == null || !mounted) return;
    final rows = _rows(detail);
    if (rows.isNotEmpty) menu.toggle(page: KalloMorphMenuPage(rows: rows));
  });

  List<KalloMorphMenuRow> _rows(ChatGroupDetail detail) {
    final allowed = groupActionsFor(detail);
    return [
      if (allowed.report)
        KalloMorphMenuRow(
          label: tr('groups.moderation.reportGroup'),
          icon: LucideIcons.flag300,
          onPick:
              () => _run(
                () => reportFlow(
                  context,
                  ref,
                  kind: ReportTargetKind.chatGroup,
                  targetId: group.id,
                ),
              ),
        ),
      if (allowed.transfer)
        KalloMorphMenuRow(
          label: tr('groups.feed.transferLeave'),
          icon: LucideIcons.logOut300,
          destructive: true,
          onPick:
              () => _leaveWith(
                () =>
                    transferGroupFlow(context, ref, detail, closeSheet: false),
              ),
        ),
      if (allowed.leave)
        KalloMorphMenuRow(
          label: tr('groups.feed.leave'),
          icon: LucideIcons.logOut300,
          destructive: true,
          onPick:
              () => _leaveWith(() => leaveGroupFlow(context, ref, group.id)),
        ),
      if (allowed.disband)
        KalloMorphMenuRow(
          label: tr('groups.info.disband'),
          icon: LucideIcons.trash2300,
          destructive: true,
          onPick: () => _leaveWith(() => disbandGroupFlow(context, detail)),
        ),
    ];
  }

  Future<void> _leaveWith(Future<bool> Function() flow) => _run(() async {
    if (await flow() && mounted) setState(() => _left = true);
  });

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
        KalloMorphMenu(
          builder:
              (_, menu) => MoreButton(
                key: menu.triggerKey,
                name: group.title,
                onPressed: _left ? null : () => _openMenu(menu),
              ),
        ),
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
