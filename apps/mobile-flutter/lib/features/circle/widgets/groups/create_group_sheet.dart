import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/cupertino.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../models/social/circle.dart';
import '../../../../services/billing/feature_lock.dart';
import '../../../../shared/widgets/surface/kallo_button.dart';
import '../../../../shared/widgets/sheet/kallo_sheet.dart';
import '../../../../shared/widgets/sheet/kallo_sheet_header.dart';
import '../../../../shared/widgets/toast/top_toast.dart';
import '../../../../theme/calm_tokens.dart';
import '../../../../theme/kallo_theme.dart';
import '../../data/chat_group_providers.dart';
import '../../data/circle_providers.dart';
import '../../data/feed_providers.dart';
import '../../data/local_blocks.dart';
import '../../logic/groups/group_pick_draft.dart';
import '../../logic/groups/group_picks.dart';
import '../invite/add_friend_sheet.dart';
import 'create_group_empty.dart';
import 'create_group_member_picker.dart';
import 'group_name_field.dart';
import 'group_pick_error.dart';
import 'roster_status.dart';

class CreateGroupSheet extends ConsumerStatefulWidget {
  const CreateGroupSheet({super.key});

  @override
  ConsumerState<CreateGroupSheet> createState() => _CreateGroupSheetState();
}

class _CreateGroupSheetState extends ConsumerState<CreateGroupSheet> {
  final _name = TextEditingController();
  final _draft = GroupPickDraft();
  bool _creating = false;
  @override
  void dispose() {
    _name.dispose();
    _draft.dispose();
    super.dispose();
  }

  Future<void> _submit(List<String> picks) async {
    if (_creating || _name.text.trim().isEmpty || picks.isEmpty) return;
    setState(() {
      _creating = true;
      _draft.rejection = null;
    });
    final sheetContext = context;
    final container = ProviderScope.containerOf(sheetContext, listen: false);
    try {
      final id = await createChatGroup(
        container,
        name: _name.text.trim(),
        memberUserIds: picks,
      );
      if (!sheetContext.mounted) return;
      container.read(circleSelectedViewProvider.notifier).state = id;
      showTopToast(sheetContext, tr('groups.createGroup.created'));
      Navigator.pop(sheetContext);
    } catch (error) {
      // Creating a group is `unlimited_circle`. The entry points show the
      // paywall up front once the plan is known, but the plan can still be
      // loading (or have failed to load) when the form opens — so the
      // server's 402 goes to the paywall too, over the sheet, keeping what was
      // typed. Never a "try again" for something that cannot succeed.
      if (handledFeatureLock(sheetContext, error)) return;
      if (sheetContext.mounted) {
        setState(() => _draft.rejection = rejectionFor(error, picks));
        _draft.revealActions();
      }
    } finally {
      if (sheetContext.mounted) setState(() => _creating = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final friends = ref.watch(visibleCircleFriendsProvider);
    final accepted =
        friends.valueOrNull?.where((friend) => friend.isAccepted).toList();
    final empty = accepted != null && accepted.isEmpty;
    final picks = eligiblePicks(_draft.selected, accepted ?? const []);
    final rejection = activeRejection(_draft.rejection, picks);
    final keyboard = MediaQuery.viewInsetsOf(context).bottom;
    final maxHeight = (MediaQuery.sizeOf(context).height - keyboard) * .9;
    final inline = maxHeight < 260;
    final submit = SafeArea(
      top: false,
      minimum: const EdgeInsets.all(kSheetContentInset),
      child:
          empty
              ? const SizedBox.shrink()
              : Column(
                key: _draft.actionsKey,
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  if (rejection != null) ...[
                    GroupPickError(
                      rejection: rejection,
                      members: accepted ?? const [],
                      failedKey: 'groups.createGroup.createError',
                    ),
                    const SizedBox(height: KalloSpacing.sp2),
                  ],
                  KalloButton(
                    title: tr('groups.createGroup.submit'),
                    loading: _creating,
                    disabled:
                        _name.text.trim().isEmpty ||
                        picks.isEmpty ||
                        friends is! AsyncData ||
                        (rejection?.blocks ?? false),
                    onPressed: () => _submit(picks),
                  ),
                ],
              ),
    );
    return KalloSheetSurface(
      color: kPage,
      constraints: BoxConstraints(maxHeight: maxHeight),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          KalloSheetHeader(
            title: tr('groups.createGroup.title'),
            closeEnabled: !_creating,
          ),
          Flexible(
            child: SingleChildScrollView(
              physics: const ClampingScrollPhysics(),
              keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Padding(
                    padding: const EdgeInsets.symmetric(
                      horizontal: kSheetContentInset,
                    ),
                    child: IgnorePointer(
                      ignoring: _creating,
                      child:
                          empty
                              ? CreateGroupEmpty(
                                onAddFriend: () => showAddFriendSheet(context),
                              )
                              : _form(friends, accepted, picks),
                    ),
                  ),
                  if (inline) submit,
                ],
              ),
            ),
          ),
          if (!inline) submit,
        ],
      ),
    );
  }

  Widget _form(
    AsyncValue<List<CircleMember>> friends,
    List<CircleMember>? accepted,
    List<String> picks,
  ) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      GroupNameField(controller: _name, onChanged: () => setState(() {})),
      const SizedBox(height: KalloSpacing.sp4),
      RosterStatus(
        friends: friends,
        onRetry: () => ref.invalidate(circleFriendsProvider),
        child:
            accepted == null
                ? null
                : CreateGroupMemberPicker(
                  friends: accepted,
                  searchController: _draft.search,
                  selected: picks.toSet(),
                  onToggle: (id) => setState(() => _draft.toggle(id)),
                ),
      ),
    ],
  );
}
