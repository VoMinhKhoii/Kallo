import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../../models/social/circle.dart';
import '../../../data/circle_providers.dart';

class ProfileWrites {
  Future<void> _tail = Future<void>.value();

  Future<T> _enqueue<T>(Future<T> Function() write) {
    final next = _tail.then((_) => write());
    _tail = next.then<void>((_) {}, onError: (Object _) {});
    return next;
  }
}

final profileWritesProvider = Provider<ProfileWrites>((ref) => ProfileWrites());

Future<CircleProfile> saveInviteHandle(WidgetRef ref, String handle) {
  final container = ProviderScope.containerOf(ref.context, listen: false);
  return ref
      .read(profileWritesProvider)
      ._enqueue(() => saveCircleProfile(container, handle: handle));
}

Future<CircleProfile> saveInviteDisplayName(
  WidgetRef ref,
  String? displayName,
) {
  final container = ProviderScope.containerOf(ref.context, listen: false);
  return ref
      .read(profileWritesProvider)
      ._enqueue(() => renameCircleProfile(container, displayName));
}
