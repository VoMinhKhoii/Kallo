import 'dart:convert';
import 'dart:io';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:path_provider/path_provider.dart';

import 'health_models.dart';

class HealthSettings {
  const HealthSettings({
    this.on = const {},
    this.owed = const {},
    this.weightCursor,
  });

  factory HealthSettings.fromJson(Map<String, dynamic> json) => HealthSettings(
    on: _kinds(json['on']),
    owed: _kinds(json['owed']),
    weightCursor: json['weightCursor'] as String?,
  );

  final Set<HealthKind> on;
  final Set<HealthKind> owed;
  final String? weightCursor;

  HealthSettings withKind(HealthKind kind, {required bool enabled}) =>
      HealthSettings(
        on: enabled ? {...on, kind} : on.difference({kind}),
        owed: enabled ? {...owed, kind} : owed.difference({kind}),
        weightCursor: weightCursor,
      );

  HealthSettings withFirstWindowSent(HealthKind kind) => HealthSettings(
    on: on,
    owed: owed.difference({kind}),
    weightCursor: weightCursor,
  );

  HealthSettings withCursor(String cursor) =>
      HealthSettings(on: on, owed: owed, weightCursor: cursor);

  static Set<HealthKind> _kinds(Object? names) => {
    for (final kind in HealthKind.values)
      if ((names as List<dynamic>? ?? const []).contains(kind.name)) kind,
  };

  Map<String, Object?> toJson() => {
    'on': [for (final kind in on) kind.name],
    'owed': [for (final kind in owed) kind.name],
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
      final draft = File('${file.path}.new');
      await draft.writeAsString(jsonEncode(next.toJson()), flush: true);
      await draft.rename(file.path);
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
