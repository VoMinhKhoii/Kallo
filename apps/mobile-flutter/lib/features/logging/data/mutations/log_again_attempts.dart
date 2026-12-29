import 'package:flutter_riverpod/flutter_riverpod.dart';

typedef LogAgainKey = ({String userId, String date, String sourceId});

typedef LogAgainAttempt = ({String newMealId, bool inFlight});

final logAgainAttemptsProvider =
    StateProvider<Map<LogAgainKey, LogAgainAttempt>>((ref) => const {});

final logAgainBusyProvider = Provider.autoDispose.family<bool, String>(
  (ref, sourceId) => ref.watch(
    logAgainAttemptsProvider.select(
      (attempts) => attempts.entries.any(
        (e) => e.key.sourceId == sourceId && e.value.inFlight,
      ),
    ),
  ),
);

String? beginLogAgain(
  ProviderContainer scope,
  LogAgainKey key,
  String Function() newId,
) {
  final attempts = scope.read(logAgainAttemptsProvider.notifier);
  final previous = attempts.state[key];
  if (previous != null && previous.inFlight) return null;
  final id = previous?.newMealId ?? newId();
  attempts.state = {...attempts.state, key: (newMealId: id, inFlight: true)};
  return id;
}

void settleLogAgain(
  ProviderContainer scope,
  LogAgainKey key, {
  required bool keepId,
}) {
  final attempts = scope.read(logAgainAttemptsProvider.notifier);
  final current = attempts.state[key];
  if (current == null) return;
  final next = {...attempts.state};
  if (keepId) {
    next[key] = (newMealId: current.newMealId, inFlight: false);
  } else {
    next.remove(key);
  }
  attempts.state = next;
}
