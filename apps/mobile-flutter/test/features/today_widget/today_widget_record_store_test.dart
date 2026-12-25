import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/features/logging/data/logging_models.dart';
import 'package:kallo_mobile/features/today_widget/data/today_widget_day.dart';
import 'package:kallo_mobile/features/today_widget/data/today_widget_record_store.dart';
import 'package:kallo_mobile/models/nutrition/nutrition_enums.dart';

TodayWidgetRecord _record(String userId) => TodayWidgetRecord(
  profile: LoggingProfile(
    userId: userId,
    calorieTarget: 1932,
    proteinTargetG: 145,
    carbsTargetG: 169,
    fatTargetG: 75,
    goal: MacroGoal.cutting,
  ),
  stale: true,
  day: TodayWidgetDay(
    date: '2026-12-19',
    syncedAt: DateTime(2026, 12, 19, 12, 40),
    meals: const [
      (
        loggedAt: '2026-12-19T05:30:00.000Z',
        rawInput: 'phở bò',
        kcal: 450,
        protein: null,
        carbs: 0,
        fat: 12.5,
      ),
    ],
  ),
);

void main() {
  late Directory directory;
  TodayWidgetRecordStore store() =>
      TodayWidgetRecordStore(directory: () async => directory);

  setUp(() => directory = Directory.systemTemp.createTempSync('today-widget'));
  tearDown(() => directory.deleteSync(recursive: true));

  test('a saved day comes back whole after a restart', () async {
    await store().save(_record('u1'));
    final loaded = await store().load();
    expect(loaded!.toJson(), _record('u1').toJson());
    expect(loaded.profile.goal, MacroGoal.cutting);
    expect(loaded.day.meals.single.protein, isNull);
    expect(loaded.day.meals.single.carbs, 0);
  });

  test('a clear asked for after a save wins', () async {
    final records = store();
    final save = records.save(_record('u1'));
    final clear = records.clear();
    await Future.wait([save, clear]);
    expect(await store().load(), isNull);
  });

  test('the same day can be saved again after a clear', () async {
    final records = store();
    await records.save(_record('u1'));
    await records.clear();
    await records.save(_record('u1'));
    expect(await store().load(), isNotNull);
  });

  test('a record saved before goals were kept still loads', () async {
    await store().save(_record('u1'));
    final file = directory.listSync(recursive: true).whereType<File>().single;
    final json = jsonDecode(file.readAsStringSync()) as Map<String, dynamic>;
    file.writeAsStringSync(jsonEncode(json..remove('goal')));
    final loaded = await store().load();
    expect(loaded!.profile.goal, isNull);
    expect(loaded.profile.calorieTarget, 1932);
    expect(loaded.day.meals, hasLength(1));
  });

  test('a file it cannot read is no record', () async {
    await store().save(_record('u1'));
    directory
        .listSync(recursive: true)
        .whereType<File>()
        .single
        .writeAsStringSync('{"userId":"u1"');
    expect(await store().load(), isNull);
  });

  test('a disk that fails never throws', () async {
    final broken = TodayWidgetRecordStore(
      directory: () async => throw const FileSystemException('full'),
    );
    await broken.save(_record('u1'));
    await broken.clear();
    expect(await broken.load(), isNull);
  });
}
