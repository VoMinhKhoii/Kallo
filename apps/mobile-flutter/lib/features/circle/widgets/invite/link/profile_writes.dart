import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../../models/social/circle.dart';
import '../../../../../services/auth/session_provider.dart';
import '../../../data/circle_providers.dart';

class ProfileWrites {
  ProfileWrites(this._owner);

  final String? _owner;
  Future<void> _tail = Future<void>.value();

  Future<CircleProfile> _enqueue(
    WidgetRef ref,
    Future<CircleProfile> Function(ProviderContainer) write,
  ) {
    final container = ProviderScope.containerOf(ref.context, listen: false);
    final next = _tail.then((_) {
      if (_owner == null || container.read(signedInUserIdProvider) != _owner) {
        throw StateError('Profile owner changed');
      }
      return write(container);
    });
    _tail = next.then<void>((_) {}, onError: (Object _) {});
    return next;
  }
}

final profileWritesProvider = Provider<ProfileWrites>(
  (ref) => ProfileWrites(ref.watch(signedInUserIdProvider)),
);

Future<CircleProfile> saveInviteHandle(WidgetRef ref, String handle) => ref
    .read(profileWritesProvider)
    ._enqueue(ref, (container) => saveCircleProfile(container, handle: handle));

Future<CircleProfile> saveInviteDisplayName(
  WidgetRef ref,
  String? displayName,
) => ref
    .read(profileWritesProvider)
    ._enqueue(ref, (container) => renameCircleProfile(container, displayName));
