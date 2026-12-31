import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../models/http/api_error.dart';
import '../../../../models/social/circle.dart';
import '../../../../services/auth/session_provider.dart';
import '../../../../shared/widgets/surface/kallo_small_button.dart';
import '../../../../shared/widgets/toast/top_toast.dart';
import '../../data/requests/friend_requests.dart';
import '../moderation/circle_action_sheet.dart';

class FriendRequestAction extends ConsumerStatefulWidget {
  const FriendRequestAction({
    required this.profile,
    this.groupId,
    this.edge,
    super.key,
  }) : assert((groupId == null) != (edge == null));

  final CircleProfile profile;
  final String? groupId;
  final CircleMember? edge;

  @override
  ConsumerState<FriendRequestAction> createState() =>
      _FriendRequestActionState();
}

class _FriendRequestActionState extends ConsumerState<FriendRequestAction> {
  bool _busy = false;

  String _text(String key, {String? name}) =>
      tr('groups.circle.$key', namedArgs: name == null ? null : {'name': name});

  Future<void> _choose() async {
    if (_busy) return;
    setState(() => _busy = true);
    final viewer = ref.read(signedInUserIdProvider);
    final profile = widget.profile;
    final edge = widget.edge;
    final groupId = widget.groupId;
    final incoming = edge?.direction == 'incoming';
    final name =
        profile.displayName?.trim().isNotEmpty == true &&
                profile.handle.isNotEmpty
            ? '${profile.label} (@${profile.handle})'
            : profile.label;
    try {
      final action = await showCircleActionSheet<FriendRequestChange>(
        context,
        title: _text(
          incoming
              ? 'requestIncoming'
              : edge == null
              ? 'requestSendTitle'
              : 'requestOutgoing',
          name: name,
        ),
        message: _text(
          incoming
              ? 'requestAcceptBody'
              : edge == null
              ? 'requestSendBody'
              : 'requestCancelBody',
        ),
        actions: [
          if (incoming) ...[
            CircleSheetAction(
              label: _text('requestAccept'),
              value: FriendRequestChange.accept,
            ),
            CircleSheetAction(
              label: _text('requestDecline'),
              value: FriendRequestChange.decline,
              destructive: true,
            ),
          ] else if (edge == null)
            CircleSheetAction(
              label: _text('requestSend'),
              value: FriendRequestChange.send,
            )
          else
            CircleSheetAction(
              label: _text('requestUndo'),
              value: FriendRequestChange.cancel,
              destructive: true,
            ),
        ],
      );
      if (!mounted ||
          action == null ||
          ref.read(signedInUserIdProvider) != viewer ||
          widget.edge?.friendshipId != edge?.friendshipId ||
          profile.userId != widget.profile.userId ||
          groupId != widget.groupId) {
        return;
      }
      final result = await changeFriendRequest(
        ProviderScope.containerOf(context, listen: false),
        action: action,
        targetUserId: profile.userId,
        groupId: groupId,
        friendshipId: edge?.friendshipId,
      );
      if (!mounted || ref.read(signedInUserIdProvider) != viewer) return;
      showTopToast(
        context,
        tr(switch (result) {
          'accepted' => 'groups.circle.requestFriends',
          'pending' => 'groups.circle.requestSent',
          _ =>
            action == FriendRequestChange.cancel
                ? 'groups.circle.requestCancelled'
                : 'groups.circle.requestDeclined',
        }),
      );
    } catch (error) {
      if (!mounted || ref.read(signedInUserIdProvider) != viewer) return;
      showTopToast(
        context,
        tr(switch (error) {
          ApiError(code: 'CIRCLE_LIMIT_REACHED') => 'groups.circle.requestFull',
          ApiError(status: 402) => 'groups.circle.requestMyLimit',
          ApiError(status: 429) => 'groups.circle.requestWait',
          _ => 'groups.circle.requestError',
        }),
        variant: TopToastVariant.error,
      );
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final edge = widget.edge;
    final label = _text(
      edge == null
          ? 'requestAdd'
          : edge.direction == 'incoming'
          ? 'requestRespond'
          : 'requestSent',
    );
    return ConstrainedBox(
      constraints: BoxConstraints(
        maxWidth: MediaQuery.sizeOf(context).width * .36,
      ),
      child: Semantics(
        label: widget.profile.label,
        child: KalloSmallButton(
          label: label,
          onPressed: _busy ? null : _choose,
        ),
      ),
    );
  }
}
