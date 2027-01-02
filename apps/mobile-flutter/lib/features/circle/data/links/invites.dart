import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../services/auth/session_provider.dart';
import '../../../../services/http/api_client.dart';
import '../chat_group_providers.dart';
import '../circle_providers.dart';
import '../feed_providers.dart' show sharedMealFeedProvider;

typedef InvitationKey = ({String? viewer, String ref});

const _timeout = Duration(seconds: 15);

class InviteLink {
  InviteLink.fromJson(Map<String, dynamic> json)
    : code = json['code'] as String,
      expiresAt = DateTime.parse(json['expiresAt'] as String).toLocal();

  final String code;
  final DateTime expiresAt;
}

enum InvitationStatus { open, joined, own, full }

class Invitation {
  const Invitation({
    required this.status,
    required this.from,
    this.groupName,
    this.groupId,
  });

  Invitation.fromJson(Map<String, dynamic> json)
    : status = InvitationStatus.values.byName(json['status'] as String),
      from = json['from'] as String,
      groupName = json['name'] as String?,
      groupId = json['groupId'] as String?;

  final InvitationStatus status;
  final String from;
  final String? groupName;
  final String? groupId;

  Invitation get asFull => Invitation(
    status: InvitationStatus.full,
    from: from,
    groupName: groupName,
  );
}

String _invitationPath(String ref) =>
    '/api/v1/invites/${Uri.encodeComponent(ref)}';

String _groupLinkPath(String groupId) =>
    '/api/v1/chat-groups/${Uri.encodeComponent(groupId)}/link';

final friendLinkProvider = FutureProvider.autoDispose<InviteLink>((ref) async {
  requireSignedIn(ref);
  final api = ref.watch(apiClientProvider);
  return InviteLink.fromJson(
    await api.get<Map<String, dynamic>>('/api/v1/invites').timeout(_timeout),
  );
});

final groupLinkProvider = FutureProvider.autoDispose
    .family<InviteLink?, String>((ref, groupId) async {
      requireSignedIn(ref);
      final json = await ref
          .watch(apiClientProvider)
          .get<Map<String, dynamic>>(_groupLinkPath(groupId))
          .timeout(_timeout);
      final link = json['link'] as Map<String, dynamic>?;
      return link == null ? null : InviteLink.fromJson(link);
    });

final invitationProvider = FutureProvider.autoDispose
    .family<Invitation, InvitationKey>(
      (ref, key) async => Invitation.fromJson(
        await ref
            .watch(apiClientProvider)
            .get<Map<String, dynamic>>(_invitationPath(key.ref))
            .timeout(_timeout),
      ),
    );

Future<void> createGroupLink(ProviderContainer container, String groupId) =>
    _manageGroupLink(container, groupId, {'action': 'create'});

Future<void> disableGroupLink(
  ProviderContainer container,
  String groupId,
  String code,
) => _manageGroupLink(container, groupId, {'action': 'disable', 'code': code});

Future<void> _manageGroupLink(
  ProviderContainer container,
  String groupId,
  Map<String, Object> change,
) async {
  try {
    await container
        .read(apiClientProvider)
        .post<Map<String, dynamic>>(_groupLinkPath(groupId), change)
        .timeout(_timeout);
  } finally {
    container.invalidate(groupLinkProvider(groupId));
  }
}

Future<Invitation> acceptInvitation(
  ProviderContainer container,
  String ref,
) async {
  final accepted = Invitation.fromJson(
    await container
        .read(apiClientProvider)
        .post<Map<String, dynamic>>('${_invitationPath(ref)}/accept')
        .timeout(_timeout),
  );
  container
    ..invalidate(circleFriendsProvider)
    ..invalidate(circleFeedProvider)
    ..invalidate(sharedMealFeedProvider)
    ..invalidate(chatGroupsProvider);
  if (accepted.groupId case final id?) {
    container.invalidate(chatGroupDetailProvider(id));
  }
  return accepted;
}
