import 'dart:convert';
import 'dart:io';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:path_provider/path_provider.dart';

import '../../../services/health/health_models.dart';

class HealthSettings {
  const HealthSettings({this.on = const {}, this.weightCursor});

  factory HealthSettings.fromJson(Map<String, dynamic> json) => HealthSettings(
    on: {
      for (final kind in HealthKind.values)
        if ((json['on'] as List<dynamic>).contains(kind.name)) kind,
    },
    weightCursor: json['weightCursor'] as String?,
  );

  final Set<HealthKind> on;
  final String? weightCursor;

  HealthSettings withKind(HealthKind kind, {required bool enabled}) =>
      HealthSettings(
        on: enabled ? {...on, kind} : on.difference({kind}),
        weightCursor: weightCursor,
      );

  HealthSettings withCursor(String cursor) =>
      HealthSettings(on: on, weightCursor: cursor);

  Map<String, Object?> toJson() => {
    'on': [for (final kind in on) kind.name],
    'weightCursor': weightCursor,
  };
}

class HealthSettingsStore {
  HealthSettingsStore({Future<Directory> Function()? directory})
    : _directory = directory ?? getApplicationSupportDirectory;

  final Future<Directory> Function() _directory;
  Future<void> _pending = Future.value();

  Future<HealthSettings> load(String userId) async {
    final file = await _file(userId);
    if (!await file.exists()) return const HealthSettings();
    try {
      return HealthSettings.fromJson(
        jsonDecode(await file.readAsString()) as Map<String, dynamic>,
      );
    } on FormatException {
      return const HealthSettings();
    }
  }

  Future<void> update(
    String userId,
    HealthSettings Function(HealthSettings settings) change,
  ) {
    final write = _pending.then((_) async {
      final next = change(await load(userId));
      final file = await _file(userId);
      await file.parent.create(recursive: true);
      await file.writeAsString(jsonEncode(next.toJson()), flush: true);
    });
    _pending = write.catchError((_) {});
    return write;
  }

  Future<File> _file(String userId) async =>
      File('${(await _directory()).path}/health/$userId.json');
}

final healthSettingsStoreProvider = Provider<HealthSettingsStore>(
  (ref) => HealthSettingsStore(),
);
