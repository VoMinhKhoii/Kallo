import 'dart:async';

import 'package:flutter_test/flutter_test.dart';

import 'package:kallo_mobile/shared/logic/keyed_action_lock.dart';

enum _Action { next, skip }

void main() {
  test('marks only the started key pending and locks the group', () async {
    var changes = 0;
    final lock = KeyedActionLock<_Action>(onChange: () => changes++);
    final gate = Completer<void>();

    final run = lock.run(_Action.skip, () => gate.future);

    expect(lock.pending, _Action.skip);
    expect(lock.locked, isTrue);
    expect(lock.isPending(_Action.skip), isTrue);
    expect(lock.isPending(_Action.next), isFalse);
    expect(changes, 1);

    gate.complete();
    expect(await run, isTrue);
    expect(lock.pending, isNull);
    expect(lock.locked, isFalse);
    expect(changes, 2);
  });

  test('refuses a second action in the same tick, whatever its key', () async {
    final lock = KeyedActionLock<_Action>(onChange: () {});
    final gate = Completer<void>();
    var second = 0;

    final first = lock.run(_Action.next, () => gate.future);
    final again = lock.run(_Action.next, () async => second++);
    final other = lock.run(_Action.skip, () async => second++);

    expect(await again, isFalse);
    expect(await other, isFalse);
    expect(second, 0);
    expect(lock.pending, _Action.next);

    gate.complete();
    await first;
    expect(lock.locked, isFalse);
  });

  test(
    'releases the lock when the action throws and passes the error on',
    () async {
      var changes = 0;
      final lock = KeyedActionLock<_Action>(onChange: () => changes++);

      await expectLater(
        lock.run(_Action.next, () async => throw StateError('offline')),
        throwsStateError,
      );

      expect(lock.locked, isFalse);
      expect(changes, 2);
      var retried = false;
      expect(await lock.run(_Action.skip, () async => retried = true), isTrue);
      expect(retried, isTrue);
    },
  );
}
