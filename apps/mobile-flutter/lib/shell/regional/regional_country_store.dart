import 'dart:io';

import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:path_provider/path_provider.dart';

class RegionalCountryStore {
  RegionalCountryStore({Future<Directory> Function()? directory})
    : _directory = directory ?? getApplicationSupportDirectory;

  final Future<Directory> Function() _directory;
  Future<void> _pending = Future.value();

  Future<String?> load() async {
    try {
      final file = await _file();
      return await file.exists() ? await file.readAsString() : null;
    } catch (error) {
      debugPrint('regional country load failed: ${error.runtimeType}');
      return null;
    }
  }

  Future<void> save(String? country) =>
      _pending = _pending.then((_) async {
        try {
          final file = await _file();
          if (country != null) {
            await file.parent.create(recursive: true);
            await file.writeAsString(country, flush: true);
          } else if (await file.exists()) {
            await file.delete();
          }
        } catch (error) {
          debugPrint('regional country save failed: ${error.runtimeType}');
        }
      });

  Future<File> _file() async =>
      File('${(await _directory()).path}/regional-country');
}

final regionalCountryStoreProvider = Provider<RegionalCountryStore>(
  (ref) => RegionalCountryStore(),
);

final savedCountryProvider = Provider<String?>((ref) => null);
