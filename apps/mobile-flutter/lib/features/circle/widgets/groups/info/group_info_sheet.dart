import 'package:flutter/cupertino.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../../models/social/chat_group.dart';
import '../../../../../services/auth/session_provider.dart';
import '../../../../../shared/widgets/sheet/kallo_sheet.dart';
import '../../../../../shared/widgets/sheet/sheet_page_swap.dart';
import '../../../../../theme/calm_tokens.dart';
import '../../../data/chat_group_providers.dart';
import '../../../logic/group_flows.dart';
import '../../../logic/group_permissions.dart';
import '../../../logic/groups/group_pick_draft.dart';
import '../../../logic/groups/transfer_group_flow.dart';
import '../../states/group_info_error.dart';
import '../../states/group_info_skeleton.dart';
import '../held_level.dart';
import 'group_add_page.dart';
import 'group_info_page.dart';
import 'group_rename_page.dart';

/// Where the group sheet opens: its info, or straight on a second level.
enum GroupSheetLevel { info, add, rename }

/// The group sheet: info first, with "Add members" and "Rename group" as
/// second levels sliding in inside the same sheet ([SheetPageSwap]). The
/// surface is the CANVAS colour: its body is white grouped cards, which
/// separate from the canvas as they do on a page.
class GroupInfoSheet extends ConsumerStatefulWidget {
  const GroupInfoSheet({
    required this.groupId,
    this.initial = GroupSheetLevel.info,
    this.initialName = '',
    super.key,
  });
  final String groupId;

  /// The long-press menu opens straight on add or rename; back is the info.
  final GroupSheetLevel initial;

  /// Prefills the rename field when [initial] is rename.
  final String initialName;
  @override
  ConsumerState<GroupInfoSheet> createState() => _GroupInfoSheetState();
}

class _GroupInfoSheetState extends ConsumerState<GroupInfoSheet> {
  late final _detail = chatGroupDetailProvider(widget.groupId);
  late GroupSheetLevel _level = widget.initial;
  bool _busy = false;
  late final _name = TextEditingController(text: widget.initialName);
  final _draft = GroupPickDraft();

  /// Removed here until a fresh detail reflects it: a dismissed
  /// [Dismissible] still in the tree is an assertion.
  final _removed = <String>{};

  @override
  void dispose() {
    _name.dispose();
    _draft.dispose();
    super.dispose();
  }

  /// Bumped on every level change. A page takes the value it was built at,
  /// so the departing copy `SheetPageSwap` keeps for its slide knows it is
  /// no longer current.
  int _swaps = 0;
  bool Function() _isCurrent(int swap) => () => mounted && _swaps == swap;

  void _go(GroupSheetLevel level) => setState(() {
    _swaps++;
    _level = level;
    if (level == GroupSheetLevel.info) _draft.clear();
  });

  /// Runs one of the sheet's mutations; on success it lands back on the info.
  Future<void> _submit(Future<bool> Function() flow) async {
    if (_busy) return;
    setState(() => _busy = true);
    final ok = await flow();
    if (!mounted) return;
    setState(() => _busy = false);
    if (ok) _go(GroupSheetLevel.info);
  }

  Future<void> _rename() => _submit(
    () => renameGroupFlow(
      context,
      groupId: widget.groupId,
      name: _name.text.trim(),
    ),
  );

  Future<void> _add(List<String> ids) => _submit(() async {
    final isCurrent = _isCurrent(_swaps);
    setState(() => _draft.rejection = null);
    final ok = await addMembersFlow(
      context,
      groupId: widget.groupId,
      userIds: ids,
      onRejected: (rejection) {
        if (!isCurrent()) return;
        setState(() => _draft.rejection = rejection);
        _draft.revealActions();
      },
    );
    // Re-added people come out of the removal mask at once.
    if (ok) _removed.removeAll(ids);
    return ok;
  });

  Future<bool> _remove(ChatGroupMember member) =>
      removeGroupMemberFlow(context, groupId: widget.groupId, member: member);

  Future<void> _leave(ChatGroupDetail group) async {
    final route = ModalRoute.of(context);
    final left = await exitGroupFlow(context, ref, group);
    final canPop = groupActionsFor(group).leave || route?.isCurrent == true;
    if (left && mounted && canPop) Navigator.pop(context);
  }

  Widget _page(ChatGroupDetail group) => switch (_level) {
    GroupSheetLevel.info => _info(group),
    GroupSheetLevel.add => HeldLevel(
      info: _info(group),
      child: GroupAddPage(
        group: group,
        draft: _draft,
        busy: _busy,
        onToggle: (id) => setState(() => _draft.toggle(id)),
        onBack: () => _go(GroupSheetLevel.info),
        onAdd: _add,
      ),
    ),
    GroupSheetLevel.rename => HeldLevel(
      info: _info(group),
      child: GroupRenamePage(
        controller: _name,
        busy: _busy,
        onBack: () => _go(GroupSheetLevel.info),
        onSave: _rename,
        isOpen: _isCurrent(_swaps),
      ),
    ),
  };

  Widget _info(ChatGroupDetail group) => GroupInfoPage(
    group: group,
    selfId: ref.watch(currentSessionProvider)?.user.id,
    onAdd: () => _go(GroupSheetLevel.add),
    onRename: () {
      _name.text = group.name ?? '';
      _go(GroupSheetLevel.rename);
    },
    onRemove: _remove,
    // A long-press removal can land after the sheet is closed.
    onRemoved: (id) {
      if (mounted) setState(() => _removed.add(id));
    },
    onLeave: () => _leave(group),
  );

  @override
  Widget build(BuildContext context) {
    ref.listen(_detail, (_, next) {
      final members = next.valueOrNull?.members;
      // A fresh detail without them has caught up; drop the entry.
      _removed.removeWhere(
        (id) => !(members?.any((m) => m.userId == id) ?? true),
      );
    });
    return KalloSheetSurface(
      color: kPage,
      constraints: BoxConstraints(
        // Off the height the keyboard LEAVES — `KalloSheetSurface` lifts the
        // sheet clear of it, and the rename and search fields both raise one.
        maxHeight:
            (MediaQuery.sizeOf(context).height -
                MediaQuery.viewInsetsOf(context).bottom) *
            .9,
      ),
      child: ref
          .watch(_detail)
          .when(
            loading: () => const GroupDetailSkeleton(),
            error:
                (_, __) =>
                    GroupDetailError(onRetry: () => ref.invalidate(_detail)),
            data:
                (group) => SheetPageSwap(
                  isSecondLevel: _level != GroupSheetLevel.info,
                  child: KeyedSubtree(
                    key: ValueKey(_level),
                    child: _page(group.withoutMembers(_removed)),
                  ),
                ),
          ),
    );
  }
}
