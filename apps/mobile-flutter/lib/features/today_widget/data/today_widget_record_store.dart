import 'dart:convert';
import 'dart:io';

import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:path_provider/path_provider.dart';

import 'today_widget_day.dart';

class TodayWidgetRecordStore {
  TodayWidgetRecordStore({Future<Directory> Function()? directory})
    : _directory = directory ?? getApplicationSupportDirectory;

  final Future<Directory> Function() _directory;
  Future<void> _pending = Future.value();
  String? _saved;

  Future<TodayWidgetRecord?> load() async {
    TodayWidgetRecord? record;
    await _inOrder('load', () async {
      final file = await _file();
      if (!await file.exists()) return;
      record = TodayWidgetRecord.fromJson(
        jsonDecode(await file.readAsString()) as Map<String, dynamic>,
      );
    });
    return record;
  }

  Future<void> save(TodayWidgetRecord record) {
    final json = jsonEncode(record.toJson());
    return _inOrder('save', () async {
      if (json == _saved) return;
      _saved = null;
      final file = await _file();
      await file.parent.create(recursive: true);
      await file.writeAsString(json, flush: true);
      _saved = json;
    });
  }

  Future<void> clear() => _inOrder('clear', () async {
    _saved = null;
    final file = await _file();
    if (await file.exists()) await file.delete();
  });

  Future<void> _inOrder(String action, Future<void> Function() run) =>
      _pending = _pending.then((_) async {
        try {
          await run();
        } catch (error) {
          debugPrint(
            'today widget record $action failed: ${error.runtimeType}',
          );
        }
      });

  Future<File> _file() async =>
      File('${(await _directory()).path}/today-widget/day.json');
}

final todayWidgetRecordStoreProvider = Provider<TodayWidgetRecordStore>(
  (ref) => TodayWidgetRecordStore(),
);
