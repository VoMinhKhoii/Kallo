import 'dart:convert';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

/// Web counterpart: `components/billing/activation-pending.ts`. Keep the two in
/// step.
///
/// Records that a store purchase completed while the server had not yet
/// projected a grant, so the launch/resume recovery path can force one provider
/// reconcile on a later run.
///
/// This exists because the server cannot infer the state.
/// `reconciliationRequired` is derived from existing grant rows (see
/// `lib/billing/entitlement/service.ts`), so a user whose FIRST purchase never
/// projected has no rows, no winning grant, and therefore no signal at all —
/// the one failure the automatic recovery path cannot see. Normally the signed
/// webhook writes that grant within seconds; if it is lost or dead-lettered,
/// this marker is what stops a paying customer sitting on the free tier.
///
/// Best-effort and never authoritative: it only ever buys ONE extra
/// authenticated reconcile. Access remains server-owned.
abstract class ActivationPendingStore {
  /// Call BEFORE handing control to the store, not after it returns: the
  /// likeliest interruption is a purchase whose app is backgrounded or killed
  /// before the SDK future completes.
  Future<void> mark(String userId);
  Future<void> clear(String userId);
  Future<bool> isPending(String userId);

  /// Count one provider recovery that did NOT yield premium. Retires the marker
  /// once the attempt budget is spent.
  Future<void> recordRecoveryAttempt(String userId);

  Future<void> recordOutcome(String userId, ActivationOutcome outcome);

  Future<ActivationOutcome?> outcome(String userId);
}

enum ActivationOutcome { unconfirmed, paymentPending, confirmed }

const activationOutcomeMaxAge = Duration(days: 7);

/// Long enough to survive a provider outage or a webhook replayed the next day;
/// short enough that an abandoned marker cannot spend reconcile budget forever.
const activationPendingMaxAge = Duration(hours: 24);

/// Bounded so a permanently unprojectable purchase cannot spend reconcile
/// budget indefinitely. Three attempts across a >=15-minute cadence outlives a
/// lagging provider while staying far below the 20/hr and 100/day ceilings.
const activationPendingMaxAttempts = 3;

class SecureActivationPendingStore implements ActivationPendingStore {
  SecureActivationPendingStore({
    FlutterSecureStorage? storage,
    DateTime Function()? now,
  }) : _storage = storage ?? const FlutterSecureStorage(),
       _now = now ?? DateTime.now;

  static const _keyPrefix = 'kallo.billing.activationPending.';

  final FlutterSecureStorage _storage;
  final DateTime Function() _now;
  Future<void> _queue = Future<void>.value();

  String _key(String userId) => '$_keyPrefix$userId';

  Future<T> _serial<T>(Future<T> Function() operation) {
    final run = _queue.then((_) => operation());
    _queue = run.then<void>((_) {}, onError: (_) {});
    return run;
  }

  @override
  Future<void> mark(String userId) =>
      _serial(() => _write(userId, _now().millisecondsSinceEpoch, 0, null));

  @override
  Future<void> recordOutcome(String userId, ActivationOutcome outcome) =>
      _serial(() => _write(userId, _now().millisecondsSinceEpoch, 0, outcome));

  @override
  Future<ActivationOutcome?> outcome(String userId) => _serial(() async {
    final record = await _read(userId);
    final outcome = record?.$3;
    if (record == null || outcome == null) return null;
    if (_age(record.$1) >= activationOutcomeMaxAge) {
      await _delete(userId);
      return null;
    }
    return outcome;
  });

  Duration _age(int markedAtMs) =>
      _now().difference(DateTime.fromMillisecondsSinceEpoch(markedAtMs));

  Future<void> _write(
    String userId,
    int markedAtMs,
    int attempts,
    ActivationOutcome? outcome,
  ) async {
    try {
      await _storage.write(
        key: _key(userId),
        value: jsonEncode({
          'at': markedAtMs,
          'attempts': attempts,
          if (outcome != null) 'outcome': outcome.name,
        }),
      );
    } catch (_) {
      // Storage unavailable — recovery degrades to the webhook.
    }
  }

  /// Returns `(markedAtMs, attempts, outcome)` or null. Tolerates the earlier
  /// bare timestamp format so an in-flight activation survives an app upgrade.
  Future<(int, int, ActivationOutcome?)?> _read(String userId) async {
    try {
      final raw = await _storage.read(key: _key(userId));
      if (raw == null) return null;
      if (raw.startsWith('{')) {
        final decoded = jsonDecode(raw);
        if (decoded is Map) {
          final at = decoded['at'];
          final attempts = decoded['attempts'];
          final outcome =
              ActivationOutcome.values
                  .where((value) => value.name == decoded['outcome'])
                  .firstOrNull;
          if (at is int) {
            return (at, attempts is int ? attempts : 0, outcome);
          }
        }
        return null;
      }
      final legacy = int.tryParse(raw);
      return legacy == null ? null : (legacy, 0, null);
    } catch (_) {
      return null;
    }
  }

  @override
  Future<void> clear(String userId) => _serial(() => _delete(userId));

  Future<void> _delete(String userId) async {
    try {
      await _storage.delete(key: _key(userId));
    } catch (_) {
      // Ignored; a stale marker expires on its own.
    }
  }

  @override
  Future<bool> isPending(String userId) => _serial(() async {
    final record = await _read(userId);
    if (record == null) return false;
    final (markedAtMs, attempts, outcome) = record;
    // A negative age means clock skew, not expiry — keep the marker.
    final age = _age(markedAtMs);
    if (age >= activationPendingMaxAge ||
        attempts >= activationPendingMaxAttempts) {
      if (outcome == null || age >= activationOutcomeMaxAge) {
        await _delete(userId);
      }
      return false;
    }
    return true;
  });

  @override
  Future<void> recordRecoveryAttempt(String userId) => _serial(() async {
    final record = await _read(userId);
    if (record == null) return;
    final (markedAtMs, attempts, outcome) = record;
    final next = attempts + 1;
    if (next >= activationPendingMaxAttempts && outcome == null) {
      await _delete(userId);
      return;
    }
    await _write(userId, markedAtMs, next, outcome);
  });
}

final activationPendingStoreProvider = Provider<ActivationPendingStore>(
  (ref) => SecureActivationPendingStore(),
);
