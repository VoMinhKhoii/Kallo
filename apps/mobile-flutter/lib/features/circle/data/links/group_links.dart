import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../services/auth/session_provider.dart';
import '../../../../services/http/api_client.dart';
import '../chat_group_providers.dart';

typedef GroupLinkKey = ({String viewer, String id});

const _timeout = Duration(seconds: 15);

class GroupApplicant {
  GroupApplicant.fromJson(Map<String, dynamic> json)
    : id = json['requestId'] as String,
      handle = json['handle'] as String,
      name = json['displayName'] as String?;

  final String id;
  final String handle;
  final String? name;
  String get label =>
      name == null || name!.isEmpty ? '@$handle' : '$name (@$handle)';
}

class GroupLinkState {
  GroupLinkState.fromJson(Map<String, dynamic> json)
    : link = (json['link'] as Map<String, dynamic>?)?['code'] as String?,
      expiresAt =
          json['link'] == null
              ? null
              : DateTime.parse(json['link']['expiresAt'] as String).toLocal(),
      requests =
          (json['requests'] as List)
              .cast<Map<String, dynamic>>()
              .map(GroupApplicant.fromJson)
              .toList();
  final String? link;
  final DateTime? expiresAt;
  final List<GroupApplicant> requests;
}

class GroupPreview {
  GroupPreview.fromJson(Map<String, dynamic> json)
    : name = json['name'] as String,
      declined = json['status'] == 'declined',
      groupId = json['status'] == 'member' ? json['groupId'] as String : null,
      requestId =
          json['status'] == 'pending' ? json['requestId'] as String : null;
  final String name;
  final String? groupId;
  final bool declined;
  final String? requestId;
}

String _owner(GroupLinkKey key) =>
    '/api/v1/chat-groups/${Uri.encodeComponent(key.id)}/link';
String _guest(GroupLinkKey key) =>
    '/api/v1/groups/join/${Uri.encodeComponent(key.id)}';

final groupLinkProvider = FutureProvider.autoDispose
    .family<GroupLinkState, GroupLinkKey>((ref, key) async {
      requireSignedInAs(ref, key.viewer);
      final api = ref.watch(apiClientProvider);
      return GroupLinkState.fromJson(
        await api.get<Map<String, dynamic>>(_owner(key)).timeout(_timeout),
      );
    });

final groupPreviewProvider = FutureProvider.autoDispose
    .family<GroupPreview, GroupLinkKey>((ref, key) async {
      requireSignedInAs(ref, key.viewer);
      final api = ref.watch(apiClientProvider);
      return GroupPreview.fromJson(
        await api.get<Map<String, dynamic>>(_guest(key)).timeout(_timeout),
      );
    });

Future<void> manageLink(
  ProviderContainer container,
  GroupLinkKey key,
  String action, {
  String? code,
  String? requestId,
}) async {
  if (container.read(signedInUserIdProvider) != key.viewer) return;
  try {
    await container
        .read(apiClientProvider)
        .post<Map<String, dynamic>>(_owner(key), {
          'action': action,
          if (code != null) 'code': code,
          if (requestId != null) 'requestId': requestId,
        })
        .timeout(_timeout);
  } finally {
    container.invalidate(groupLinkProvider(key));
    if (action == 'approve' &&
        container.read(signedInUserIdProvider) == key.viewer) {
      container.invalidate(chatGroupDetailProvider(key.id));
      container.invalidate(chatGroupsProvider);
    }
  }
}

Future<void> respondToLink(
  ProviderContainer container,
  GroupLinkKey key,
  String? requestId,
) async {
  if (container.read(signedInUserIdProvider) != key.viewer) return;
  try {
    await container
        .read(apiClientProvider)
        .post<Map<String, dynamic>>(_guest(key), {
          'action': requestId == null ? 'request' : 'withdraw',
          if (requestId != null) 'requestId': requestId,
        })
        .timeout(_timeout);
  } finally {
    container.invalidate(groupPreviewProvider(key));
  }
}
