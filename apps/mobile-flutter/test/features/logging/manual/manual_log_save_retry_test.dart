import 'dart:async';

import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:kallo_mobile/features/logging/data/manual_log_providers.dart';
import 'package:kallo_mobile/features/logging/widgets/sheets/manual/manual_log_sheet.dart';
import 'package:kallo_mobile/models/http/api_error.dart';
import 'package:kallo_mobile/models/nutrition/ingredient.dart';
import 'package:kallo_mobile/services/http/api_client.dart';
import 'package:kallo_mobile/theme/kallo_colors.dart';

import '../../../app_fonts.dart';
import 'manual_harness.dart' hide rice;

const _rice = IngredientSearchResult(
  id: 'fct-rice',
  namePrimary: 'Cơm trắng',
  nameEn: 'White rice',
  state: 'cooked',
  per100g: IngredientMacrosPer100g(caloriesKcal: 130, proteinG: 2.7),
);

const _unconfirmed = 'Couldn’t confirm the save. Your meal is still here.';

class _SaveApi extends ApiClient {
  final List<String> mealIds = [];
  final List<String> dayReads = [];
  Object? Function(String mealId)? onSave;
  Object? Function(String path)? onDayRead;
  Completer<void>? gate;

  @override
  Future<T> get<T>(String path) async {
    if (path.startsWith('/api/v1/meals?')) {
      dayReads.add(path);
      final answer = onDayRead?.call(path) ?? <dynamic>[];
      if (answer is Exception) throw answer;
      return answer as T;
    }
    if (path.startsWith('/api/v1/meals/dates')) return <dynamic>[] as T;
    return <String, dynamic>{} as T;
  }

  @override
  Future<T> post<T>(String path, [Object? body]) async {
    final mealId = (body! as Map<String, dynamic>)['mealId'] as String;
    mealIds.add(mealId);
    await gate?.future;
    final answer = onSave?.call(mealId);
    if (answer is Exception) throw answer;
    return <String, dynamic>{'mealId': mealId, 'meal': <String, dynamic>{}}
        as T;
  }
}

void main() {
  late _SaveApi api;
  late ProviderContainer container;

  ManualLogController notifier() => container.read(manualLogProvider.notifier);
  ManualLogState state() => container.read(manualLogProvider);

  Future<void> saveFails({String user = 'u1', String date = '2026-06-12'}) =>
      expectLater(
        notifier().save(userId: user, date: date, name: 'Trưa'),
        throwsA(anything),
      );

  setUp(() {
    api = _SaveApi();
    container = ProviderContainer(
      overrides: [apiClientProvider.overrideWithValue(api)],
    );
    addTearDown(container.dispose);
    container.listen(manualLogProvider, (_, __) {});
    notifier().addIngredient(_rice, grams: 150);
  });

  group('one meal id per unsaved plate', () {
    test('an unchanged retry reuses the id', () async {
      api.onSave = (_) => Exception('lost');
      await saveFails();
      await saveFails();
      expect(api.mealIds, hasLength(2));
      expect(api.mealIds[1], api.mealIds[0]);
      expect(state().items, hasLength(1));
    });

    test(
      'an edited amount, name, plate, account or day starts a new id',
      () async {
        api.onSave = (_) => Exception('lost');
        await saveFails();
        notifier().updateGrams(state().items.single.id, 200);
        await saveFails();
        await expectLater(
          notifier().save(userId: 'u1', date: '2026-06-12', name: 'Tối'),
          throwsA(anything),
        );
        await saveFails(user: 'u2');
        await saveFails(user: 'u2', date: '2026-06-13');
        final item = state().items.single;
        notifier().removeItem(item.id);
        notifier().addIngredient(_rice, grams: 200);
        await saveFails(user: 'u2', date: '2026-06-13');
        expect(api.mealIds.toSet(), hasLength(6));
      },
    );

    test('a saved plate frees the id for the same meal again', () async {
      var calls = 0;
      api.onSave = (_) => ++calls == 1 ? Exception('lost') : null;
      await saveFails();
      await notifier().save(userId: 'u1', date: '2026-06-12', name: 'Trưa');
      expect(state().items, isEmpty);
      notifier().addIngredient(_rice, grams: 150);
      await notifier().save(userId: 'u1', date: '2026-06-12', name: 'Trưa');
      expect(api.mealIds[1], api.mealIds[0]);
      expect(api.mealIds[2], isNot(api.mealIds[1]));
    });

    test('a second tap while the save is out sends nothing', () async {
      api.gate = Completer<void>();
      final first = notifier().save(userId: 'u1', date: '2026-06-12');
      await notifier().save(userId: 'u1', date: '2026-06-12');
      api.gate!.complete();
      await first;
      expect(api.mealIds, hasLength(1));
    });
  });

  group('a write whose answer was lost', () {
    test('counts as saved when the day holds this exact meal id', () async {
      api.onSave = (_) => ApiError('CONFLICT', 409, false, 'x');
      api.onDayRead =
          (_) => <dynamic>[
            {'id': 'someone-else'},
            {'id': api.mealIds.single},
          ];

      await notifier().save(userId: 'u1', date: '2026-06-12');

      expect(api.dayReads.single, startsWith('/api/v1/meals?date=2026-06-12'));
      expect(state().items, isEmpty);
      expect(state().isSaving, isFalse);
    });

    test('a 409 alone stays a failure and keeps the plate', () async {
      api.onSave = (_) => ApiError('CONFLICT', 409, false, 'x');
      api.onDayRead =
          (_) => <dynamic>[
            {'id': 'meal-other'},
          ];
      await saveFails();
      expect(state().items, hasLength(1));
      expect(state().isSaving, isFalse);
    });

    test('a failed check keeps the failure and the same id', () async {
      api.onSave = (_) => Exception('lost');
      api.onDayRead = (_) => Exception('offline');
      await saveFails();
      await saveFails();
      expect(api.dayReads, hasLength(2));
      expect(api.mealIds[1], api.mealIds[0]);
      expect(state().items, hasLength(1));
    });
  });

  group('the sheet', () {
    setUpAll(() async {
      TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
          .setMockMethodCallHandler(
            const MethodChannel('plugins.flutter.io/shared_preferences'),
            (call) async => call.method == 'getAll' ? <String, Object>{} : null,
          );
      await EasyLocalization.ensureInitialized();
      await loadAppFonts();
    });

    testWidgets('says the meal is still here above Save, clears on retry', (
      tester,
    ) async {
      sizeTo(tester, const Size(390, 844));
      final api = FakeManualApi(failSaves: 1);
      await openManualSheet(tester, api, seed: seededItems(1));

      await tester.tap(find.text('Save'));
      await tester.pumpAndSettle();
      final notice = find.text(_unconfirmed);
      expect(notice, findsOne);
      expect(
        tester.getRect(notice).bottom,
        lessThan(tester.getRect(find.text('Save')).top),
      );
      expect(tester.widget<Text>(notice).style?.color, KalloColors.danger);
      expect(find.text('Couldn’t confirm the save.'), findsOne);
      expect(find.byType(ManualLogSheet), findsOneWidget);
      await tester.pump(const Duration(seconds: 3));
      await tester.pumpAndSettle();
      expect(find.text('Couldn’t confirm the save.'), findsNothing);
      expect(notice, findsOne);

      api.saveGate = Completer<void>();
      await tester.tap(find.text('Save'));
      await tester.pump();
      expect(find.text(_unconfirmed), findsNothing);
      api.saveGate!.complete();
      await tester.pumpAndSettle();
      expect(find.byType(ManualLogSheet), findsNothing);
      expect(api.posts, hasLength(2));
      final ids = {
        for (final (_, body) in api.posts)
          (body! as Map<String, dynamic>)['mealId'],
      };
      expect(ids, hasLength(1));
    });

    testWidgets('a new sheet starts without the notice', (tester) async {
      sizeTo(tester, const Size(390, 844));
      final api = FakeManualApi(failSaves: 1);
      await openManualSheet(tester, api, seed: seededItems(1));
      await tester.tap(find.text('Save'));
      await tester.pumpAndSettle();
      expect(find.text(_unconfirmed), findsOne);
      await tester.pump(const Duration(seconds: 3));
      await tester.pumpAndSettle();

      await tester.tap(find.bySemanticsLabel('Close'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('open'));
      await tester.pumpAndSettle();
      expect(find.byType(ManualLogSheet), findsOneWidget);
      expect(find.text(_unconfirmed), findsNothing);
    });

    testWidgets('reads in Vietnamese', (tester) async {
      sizeTo(tester, const Size(390, 844));
      await openManualSheet(
        tester,
        FakeManualApi(failSaves: 1),
        seed: seededItems(1),
        locale: const Locale('vi'),
      );
      await tester.tap(find.text('Lưu'));
      await tester.pumpAndSettle();
      expect(
        find.text('Chưa thể xác nhận đã lưu. Bữa ăn vẫn còn ở đây.'),
        findsOne,
      );
      expect(find.text('Chưa thể xác nhận đã lưu.'), findsOne);
      await tester.pump(const Duration(seconds: 3));
      await tester.pumpAndSettle();
    });
  });
}
