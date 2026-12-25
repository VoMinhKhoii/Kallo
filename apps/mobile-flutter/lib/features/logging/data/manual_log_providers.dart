/// Riverpod state for the manual (Cronometer-style) logging sheet:
/// deterministic ingredient search + a picked-items list saved straight to
/// `POST /api/v1/meals/manual` — no AI pipeline, no pending analysis.
library;

import 'dart:async';
import 'dart:convert';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uuid/uuid.dart';

import '../../../services/http/api_client.dart';
import '../../../models/nutrition/ingredient.dart';
import '../logic/manual/manual_amount.dart';
import 'logging_keys.dart';
import 'logging_providers.dart';
import '../../../services/push/ask_after_save.dart';

const _uuid = Uuid();

typedef IngredientSearchArgs = ({String userId, String query, String language});

/// Deterministic ingredient search. An empty query returns the user's recent
/// foods (instant suggestions before typing). Results are cached per account
/// and query for a short while so backspacing through a word doesn't refetch.
final ingredientSearchProvider = FutureProvider.autoDispose.family<
  List<IngredientSearchResult>,
  IngredientSearchArgs
>((ref, args) async {
  // Mirror the meal-dates staleTime trick: keep entries alive briefly so
  // retyping a just-seen query (and the recents list) resolves instantly.
  final link = ref.keepAlive();
  Timer? timer;
  ref.onDispose(() => timer?.cancel());
  ref.onCancel(() {
    timer = Timer(const Duration(minutes: 5), link.close);
  });
  ref.onResume(() => timer?.cancel());

  final api = ref.watch(apiClientProvider);
  final q = args.query.trim();
  final path =
      q.isEmpty
          ? '/api/v1/ingredients/search?limit=10'
          : '/api/v1/ingredients/search?q=${Uri.encodeQueryComponent(q)}&limit=10';
  final json = await api.get<Map<String, dynamic>>(path);
  final results =
      (json['results'] as List<dynamic>? ?? const [])
          .cast<Map<String, dynamic>>()
          .map(
            (row) => IngredientSearchResult.fromJson(
              row,
              preferEnglish: args.language == 'en',
            ),
          )
          .toList();
  return results;
});

class ManualLogState {
  final List<ManualLogItem> items;
  final bool isSaving;

  const ManualLogState({this.items = const [], this.isSaving = false});

  ManualLogState copyWith({List<ManualLogItem>? items, bool? isSaving}) =>
      ManualLogState(
        items: items ?? this.items,
        isSaving: isSaving ?? this.isSaving,
      );

  bool get canSave => !isSaving && items.isNotEmpty;

  /// The plate holds [maxManualItems]: nothing more can go in, though what is
  /// there still updates.
  bool get isFull => items.length >= maxManualItems;

  IngredientMacrosPer100g get totals => totalsForManualItems(items);

  /// The meal's item for [ingredientId], if that food is already in it.
  ManualLogItem? itemFor(String ingredientId) {
    for (final item in items) {
      if (item.ingredient.id == ingredientId) return item;
    }
    return null;
  }
}

/// The picked-items list + save flow for one manual-log sheet session.
class ManualLogController extends AutoDisposeNotifier<ManualLogState> {
  @override
  ManualLogState build() => const ManualLogState();

  /// Add a food at the grams its food page settled on. Capped at the 30 items
  /// the save contract accepts.
  void addIngredient(
    IngredientSearchResult ingredient, {
    required double grams,
  }) {
    if (state.isFull) return;
    state = state.copyWith(
      items: [
        ...state.items,
        ManualLogItem(
          id: _uuid.v4(),
          ingredient: ingredient,
          grams: _inBounds(grams),
        ),
      ],
    );
  }

  void updateGrams(String itemId, double grams) {
    state = state.copyWith(
      items: [
        for (final item in state.items)
          if (item.id == itemId)
            item.copyWith(grams: _inBounds(grams))
          else
            item,
      ],
    );
  }

  /// The save contract's bounds, held here so no amount outside them is ever
  /// on the plate.
  static double _inBounds(double grams) =>
      grams.clamp(manualGramsMin, manualGramsMax).toDouble();

  void removeItem(String itemId) {
    state = state.copyWith(
      items: state.items.where((i) => i.id != itemId).toList(),
    );
  }

  /// Save the plate as one meal, then run the same cache cascade the
  /// confirm flow uses (day feed, timeline dots, dashboard bundle).
  ///
  /// [name] is the meal's own name; blank sends none, and the server titles
  /// the meal with its ingredient names joined by " + ".
  Future<void> save({
    required String userId,
    required String date,
    String? name,
  }) async {
    final items = state.items;
    if (items.isEmpty || state.isSaving) return;

    final api = ref.read(apiClientProvider);
    final trimmed = name?.trim() ?? '';
    final payload = <String, dynamic>{
      if (trimmed.isNotEmpty) 'name': trimmed,
      'items': [
        for (final item in items)
          {
            'foodCompositionId': item.ingredient.id,
            'grams': item.grams,
            if (item.ingredient.displayName != item.ingredient.namePrimary)
              'label': item.ingredient.displayName,
          },
      ],
      'loggedDate': date,
    };
    final key = jsonEncode([
      userId,
      [for (final item in items) item.id],
      payload,
    ]);
    if (_attempt?.key != key) _attempt = (key: key, mealId: _uuid.v4());
    final mealId = _attempt!.mealId;

    state = state.copyWith(isSaving: true);
    try {
      try {
        await api.post<Map<String, dynamic>>('/api/v1/meals/manual', {
          'mealId': mealId,
          ...payload,
          'timezoneOffset': timezoneOffsetMinutes(),
        });
      } catch (_) {
        if (!await _dayHolds(api, mealId: mealId, date: date)) rethrow;
      }
      _attempt = null;
      state = const ManualLogState();
      askForNotificationsAfterSave(ref.read);
      invalidateMealSurfaces(ref.invalidate, userId, date);
    } finally {
      if (state.isSaving) state = state.copyWith(isSaving: false);
    }
  }

  ({String key, String mealId})? _attempt;

  static const _dayCheckTimeout = Duration(seconds: 10);

  static Future<bool> _dayHolds(
    ApiClient api, {
    required String mealId,
    required String date,
  }) async {
    try {
      final meals = await api
          .get<List<dynamic>>(
            '/api/v1/meals?date=${Uri.encodeComponent(date)}'
            '&tz=${timezoneOffsetMinutes()}',
          )
          .timeout(_dayCheckTimeout);
      return meals.any((meal) => meal is Map && meal['id'] == mealId);
    } catch (_) {
      return false;
    }
  }
}

final manualLogProvider =
    AutoDisposeNotifierProvider<ManualLogController, ManualLogState>(
      ManualLogController.new,
    );
