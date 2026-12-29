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

Future<CircleProfile> saveInviteHandle(WidgetRef ref, String handle) => ref
    .read(profileWritesProvider)
    ._enqueue(() => saveCircleProfile(ref, handle: handle));

Future<CircleProfile> saveInviteDisplayName(
  WidgetRef ref,
  String? displayName,
) => ref.read(profileWritesProvider)._enqueue(() async {
  final latest = await ref.read(myCircleProfileProvider.future);
  return saveCircleProfile(
    ref,
    handle: latest.handle,
    displayName: displayName,
  );
});
