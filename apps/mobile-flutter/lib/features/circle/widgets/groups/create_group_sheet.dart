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
import '../invite/add_friend_sheet.dart';
import '../states/circle_error.dart';
import '../states/friend_list_skeleton.dart';
import 'create_group_empty.dart';
import 'create_group_member_picker.dart';

class CreateGroupSheet extends ConsumerStatefulWidget {
  const CreateGroupSheet({super.key});

  @override
  ConsumerState<CreateGroupSheet> createState() => _CreateGroupSheetState();
}

class _CreateGroupSheetState extends ConsumerState<CreateGroupSheet> {
  final _name = TextEditingController();
  final _search = TextEditingController();
  final _selected = <String>{};
  bool _creating = false;
  @override
  void dispose() {
    _name.dispose();
    _search.dispose();
    super.dispose();
  }

  Future<void> _submit(Set<String> selected) async {
    if (_creating || _name.text.trim().isEmpty || selected.isEmpty) return;
    setState(() => _creating = true);
    final sheetContext = context;
    final container = ProviderScope.containerOf(sheetContext, listen: false);
    try {
      final id = await createChatGroup(
        container,
        name: _name.text.trim(),
        memberUserIds: selected.toList(),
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
        showTopToast(
          sheetContext,
          tr('groups.createGroup.createError'),
          variant: TopToastVariant.error,
        );
      }
    } finally {
      if (sheetContext.mounted) setState(() => _creating = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final friends = ref.watch(visibleCircleFriendsProvider);
    final accepted =
        friends.asData?.value.where((friend) => friend.isAccepted).toList() ??
        const <CircleMember>[];
    final selected = _selected.intersection({
      for (final friend in accepted) friend.profile.userId,
    });
    final keyboard = MediaQuery.viewInsetsOf(context).bottom;
    final maxHeight = (MediaQuery.sizeOf(context).height - keyboard) * .9;
    final inline = maxHeight < 260;
    final submit = SafeArea(
      top: false,
      minimum: const EdgeInsets.all(kSheetContentInset),
      child:
          accepted.isEmpty
              ? const SizedBox.shrink()
              : KalloButton(
                title: tr('groups.createGroup.submit'),
                loading: _creating,
                disabled: _name.text.trim().isEmpty || selected.isEmpty,
                onPressed: () => _submit(selected),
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
                      child: friends.when(
                        loading:
                            () => FriendListSkeleton(
                              semanticsLabel: tr('common.loading'),
                            ),
                        error:
                            (_, __) => CircleErrorCard(
                              compact: true,
                              onRetry:
                                  () => ref.invalidate(circleFriendsProvider),
                            ),
                        data:
                            (_) =>
                                accepted.isEmpty
                                    ? CreateGroupEmpty(
                                      onAddFriend:
                                          () => showAddFriendSheet(context),
                                    )
                                    : _form(accepted, selected),
                      ),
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

  Widget _form(List<CircleMember> friends, Set<String> selected) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      Text(tr('groups.createGroup.nameLabel'), style: kGroupLabel()),
      const SizedBox(height: KalloSpacing.sp2),
      CupertinoTextField(
        controller: _name,
        maxLength: 60,
        textCapitalization: TextCapitalization.sentences,
        textInputAction: TextInputAction.next,
        onChanged: (_) => setState(() {}),
        placeholder: tr('groups.createGroup.namePlaceholder'),
        style: dashBody(),
        placeholderStyle: dashBody(color: kInkMuted),
        cursorColor: kInk,
        padding: const EdgeInsets.all(KalloSpacing.sp3),
        decoration: BoxDecoration(
          color: kCardSurface,
          borderRadius: BorderRadius.circular(KalloRadii.containerLg),
        ),
      ),
      const SizedBox(height: KalloSpacing.sp4),
      CreateGroupMemberPicker(
        friends: friends,
        searchController: _search,
        selected: selected,
        onToggle:
            (id) => setState(() {
              if (!_selected.remove(id)) _selected.add(id);
            }),
      ),
    ],
  );
}
