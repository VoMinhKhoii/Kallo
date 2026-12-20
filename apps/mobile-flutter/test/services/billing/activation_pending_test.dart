import 'dart:convert';

import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/services/billing/activation_pending.dart';

const _userA = '11111111-1111-1111-1111-111111111111';
const _userB = '22222222-2222-2222-2222-222222222222';
const _key = 'kallo.billing.activationPending.$_userA';

void main() {
  late DateTime now;
  late SecureActivationPendingStore store;

  setUp(() {
    FlutterSecureStorage.setMockInitialValues({});
    now = DateTime(2026, 12, 18, 9);
    store = SecureActivationPendingStore(now: () => now);
  });

  Future<Map<String, dynamic>?> raw() async {
    final value = await const FlutterSecureStorage().read(key: _key);
    return value == null ? null : jsonDecode(value) as Map<String, dynamic>;
  }

  test('a marker alone is recovery work, never an outcome', () async {
    await store.mark(_userA);

    expect(await store.isPending(_userA), isTrue);
    expect(await store.outcome(_userA), isNull);
  });

  test(
    'a legacy bare timestamp still recovers and carries no outcome',
    () async {
      FlutterSecureStorage.setMockInitialValues({
        _key: '${now.millisecondsSinceEpoch}',
      });

      expect(await store.isPending(_userA), isTrue);
      expect(await store.outcome(_userA), isNull);
    },
  );

  test('each outcome is kept for its own account only', () async {
    for (final outcome in ActivationOutcome.values) {
      await store.recordOutcome(_userA, outcome);
      expect(await store.outcome(_userA), outcome);
      expect(await store.outcome(_userB), isNull);
    }
  });

  test('a new attempt drops the previous outcome', () async {
    await store.recordOutcome(_userA, ActivationOutcome.unconfirmed);
    await store.mark(_userA);

    expect(await store.outcome(_userA), isNull);
    expect(await store.isPending(_userA), isTrue);
  });

  test('spent recovery budget retires a bare marker', () async {
    await store.mark(_userA);
    for (var i = 0; i < activationPendingMaxAttempts; i++) {
      await store.recordRecoveryAttempt(_userA);
    }

    expect(await raw(), isNull);
  });

  test(
    'spent recovery budget stops reconciles but keeps the outcome',
    () async {
      await store.recordOutcome(_userA, ActivationOutcome.paymentPending);
      for (var i = 0; i < activationPendingMaxAttempts + 1; i++) {
        await store.recordRecoveryAttempt(_userA);
      }

      expect(await store.isPending(_userA), isFalse);
      expect(await store.outcome(_userA), ActivationOutcome.paymentPending);
    },
  );

  test('past a day the outcome outlives the recovery window', () async {
    await store.recordOutcome(_userA, ActivationOutcome.confirmed);
    now = now.add(activationPendingMaxAge);

    expect(await store.isPending(_userA), isFalse);
    expect(await store.outcome(_userA), ActivationOutcome.confirmed);
  });

  test('an outcome expires after its own bound', () async {
    await store.recordOutcome(_userA, ActivationOutcome.unconfirmed);
    now = now.add(activationOutcomeMaxAge);

    expect(await store.outcome(_userA), isNull);
    expect(await raw(), isNull);
  });

  test('a lifecycle attempt racing an outcome write cannot erase it', () async {
    await store.mark(_userA);
    await Future.wait([
      store.recordRecoveryAttempt(_userA),
      store.recordOutcome(_userA, ActivationOutcome.unconfirmed),
      store.recordRecoveryAttempt(_userA),
    ]);

    expect(await store.outcome(_userA), ActivationOutcome.unconfirmed);
    expect((await raw())!['attempts'], 1);
  });

  test('clear removes the outcome with the marker', () async {
    await store.recordOutcome(_userA, ActivationOutcome.paymentPending);
    await store.clear(_userA);

    expect(await store.outcome(_userA), isNull);
    expect(await store.isPending(_userA), isFalse);
  });
}
