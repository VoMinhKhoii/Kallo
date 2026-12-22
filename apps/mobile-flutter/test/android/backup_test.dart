import 'dart:io';

import 'package:flutter_test/flutter_test.dart';

String read(String path) => File(path).readAsStringSync();

void main() {
  test('no app data goes to a Google backup or to a new device', () {
    final manifest = read('android/app/src/main/AndroidManifest.xml');
    expect(manifest, contains('android:allowBackup="false"'));
    expect(
      manifest,
      contains('android:dataExtractionRules="@xml/data_extraction_rules"'),
    );
    final rules = read(
      'android/app/src/main/res/xml/data_extraction_rules.xml',
    );
    expect(rules, isNot(contains('<include')));
    final transfer =
        RegExp(
          r'<device-transfer>([\s\S]+)</device-transfer>',
        ).firstMatch(rules)!.group(1)!;
    expect(
      {
        for (final match in RegExp(
          r'<exclude domain="(\w+)" path="\."/>',
        ).allMatches(transfer))
          match.group(1),
      },
      {
        'root',
        'file',
        'database',
        'sharedpref',
        'external',
        'device_root',
        'device_file',
        'device_database',
        'device_sharedpref',
      },
    );
  });
}
