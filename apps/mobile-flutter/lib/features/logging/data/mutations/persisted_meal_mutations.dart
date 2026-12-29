import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uuid/uuid.dart';

import '../../../../services/auth/session_provider.dart';
import '../../../../services/billing/feature_lock.dart';
import '../../../../services/http/api_client.dart';
import '../../../../shared/widgets/toast/top_toast.dart';
import '../logging_keys.dart';
import '../logging_models.dart';
import '../logging_providers.dart';
import '../../../../services/push/ask_after_save.dart';
import 'log_again_attempts.dart';
import 'meal_outcome.dart';

const _uuid = Uuid();

Future<void> updatePersistedMeal(
  BuildContext context,
  WidgetRef ref, {
  required String userId,
  required String date,
  required String mealId,
  required List<Map<String, dynamic>> edits,
  required List<String> removeIds,
}) async {
  final res = await ref.read(apiClientProvider).patch<Map<String, dynamic>>(
    '/api/v1/meals/${Uri.encodeComponent(mealId)}',
    {
      if (edits.isNotEmpty) 'edits': edits,
      if (removeIds.isNotEmpty) 'removeIds': removeIds,
    },
  );
  final saved = PersistedMeal.fromJson(res['meal'] as Map<String, dynamic>);
  final grams = {
    for (final group in saved.mealItemGroups)
      for (final row in group.ingredients) row.id: row.estimatedGrams,
  };
  if (saved.id != mealId ||
      edits.any((e) => grams[e['id']] != e['newGrams']) ||
      removeIds.any(grams.containsKey)) {
    throw StateError('Meal edit was not confirmed');
  }
  if (!context.mounted) return;
  ref
      .read(loggingDayProvider(LoggingDayArgs(userId, date)).notifier)
      .reconcileMeal(saved);
  invalidateMealSurfaces(ref.invalidate, userId, date, includeDay: false);
  HapticFeedback.mediumImpact();
  showTopToast(context, 'logging.persistedMealCard.mealUpdated'.tr());
}

enum _LogAgainOutcome { saved, missing, unconfirmed, failed, locked, away }

Future<void> logMealAgain(
  BuildContext context, {
  required String userId,
  required String date,
  required String mealId,
}) async {
  final scope = ProviderScope.containerOf(context, listen: false);
  final key = (userId: userId, date: date, sourceId: mealId);
  final newMealId = beginLogAgain(scope, key, _uuid.v4);
  if (newMealId == null) return;

  var outcome = _LogAgainOutcome.unconfirmed;
  try {
    outcome = await _sendLogAgain(scope, key, newMealId);
    if (scope.read(signedInUserIdProvider) != userId) return;
    if (outcome == _LogAgainOutcome.saved) {
      await _refreshAfterLogAgain(scope, userId, date);
    }
  } finally {
    settleLogAgain(
      scope,
      key,
      keepId:
          outcome == _LogAgainOutcome.missing ||
          outcome == _LogAgainOutcome.unconfirmed ||
          outcome == _LogAgainOutcome.away,
    );
  }

  if (scope.read(signedInUserIdProvider) != userId) return;
  switch (outcome) {
    case _LogAgainOutcome.saved:
      if (context.mounted) {
        HapticFeedback.mediumImpact();
        showTopToast(context, 'logging.feedArea.savedMeal'.tr());
      }
    case _LogAgainOutcome.locked:
      if (context.mounted) openPaywall(context);
    case _LogAgainOutcome.away:
      return;
    case _LogAgainOutcome.unconfirmed:
      if (context.mounted) {
        showTopToast(
          context,
          'logging.persistedMealCard.logAgainUnconfirmed'.tr(),
          variant: TopToastVariant.error,
        );
      }
    case _LogAgainOutcome.missing || _LogAgainOutcome.failed:
      if (context.mounted) {
        showTopToast(
          context,
          'logging.persistedMealCard.logAgainError'.tr(),
          variant: TopToastVariant.error,
        );
      }
  }
}

Future<_LogAgainOutcome> _sendLogAgain(
  ProviderContainer scope,
  LogAgainKey key,
  String newMealId,
) async {
  final api = scope.read(apiClientProvider);
  try {
    await api.post<Map<String, dynamic>>(
      '/api/v1/meals/${Uri.encodeComponent(key.sourceId)}/duplicate',
      {
        'newMealId': newMealId,
        'loggedDate': key.date,
        'timezoneOffset': timezoneOffsetMinutes(),
      },
    );
    return _LogAgainOutcome.saved;
  } catch (error) {
    if (isFeatureLocked(error)) return _LogAgainOutcome.locked;
    if (!mealOutcomeUnknown(error)) return _LogAgainOutcome.failed;
  }
  bool sameAccount() => scope.read(signedInUserIdProvider) == key.userId;
  if (!sameAccount()) return _LogAgainOutcome.away;
  try {
    final present = await dayHoldsMeal(api, date: key.date, id: newMealId);
    if (!sameAccount()) return _LogAgainOutcome.away;
    return present ? _LogAgainOutcome.saved : _LogAgainOutcome.missing;
  } catch (_) {
    return _LogAgainOutcome.unconfirmed;
  }
}

Future<void> _refreshAfterLogAgain(
  ProviderContainer scope,
  String userId,
  String date,
) async {
  askForNotificationsAfterSave(scope.read);
  invalidateMealSurfaces(scope.invalidate, userId, date, includeDay: false);
  final day = loggingDayProvider(LoggingDayArgs(userId, date));
  try {
    await scope.read(day.notifier).refresh();
  } catch (_) {
    scope.invalidate(day);
  }
}
