import 'dart:convert';
import 'dart:io';

import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:path_provider/path_provider.dart';

typedef AccountCountry = ({String userId, String? country, int? weekStartsOn});

class RegionalCountryStore {
  RegionalCountryStore({Future<Directory> Function()? directory})
    : _directory = directory ?? getApplicationSupportDirectory;

  final Future<Directory> Function() _directory;
  Future<void> _pending = Future.value();

  Future<AccountCountry?> load() async {
    try {
      final file = await _file();
      if (!await file.exists()) return null;
      final json = jsonDecode(await file.readAsString()) as Map;
      return (
        userId: json['userId'] as String,
        country: json['country'] as String?,
        weekStartsOn: json['weekStartsOn'] as int?,
      );
    } catch (error) {
      debugPrint('regional country load failed: ${error.runtimeType}');
      return null;
    }
  }

  Future<void> save(AccountCountry? saved) =>
      _pending = _pending.then((_) async {
        try {
          final file = await _file();
          if (saved != null) {
            await file.parent.create(recursive: true);
            await file.writeAsString(
              jsonEncode({
                'userId': saved.userId,
                'country': saved.country,
                'weekStartsOn': saved.weekStartsOn,
              }),
              flush: true,
            );
          } else if (await file.exists()) {
            await file.delete();
          }
        } catch (error) {
          debugPrint('regional country save failed: ${error.runtimeType}');
        }
      });

  Future<File> _file() async =>
      File('${(await _directory()).path}/regional-country.json');
}

final regionalCountryStoreProvider = Provider<RegionalCountryStore>(
  (ref) => RegionalCountryStore(),
);

final savedCountryProvider = Provider<AccountCountry?>((ref) => null);
