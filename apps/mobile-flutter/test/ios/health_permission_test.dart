import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';

void main() {
  final plist = File('ios/Runner/Info.plist').readAsStringSync();
  final strings =
      (jsonDecode(File('ios/Runner/InfoPlist.xcstrings').readAsStringSync())
              as Map<String, dynamic>)['strings']
          as Map<String, dynamic>;

  for (final key in [
    'NSHealthShareUsageDescription',
    'NSHealthUpdateUsageDescription',
  ]) {
    test('$key is set, in both languages', () {
      expect(plist, contains('<key>$key</key>'));
      final languages =
          (strings[key] as Map<String, dynamic>)['localizations']
              as Map<String, dynamic>;
      for (final language in ['en', 'vi']) {
        final unit =
            (languages[language] as Map<String, dynamic>)['stringUnit']
                as Map<String, dynamic>;
        expect(unit['value'], contains('Apple Health'));
      }
    });
  }

  test('the app may use HealthKit but installs without it', () {
    expect(
      File('ios/Runner/Runner.entitlements').readAsStringSync(),
      contains('<key>com.apple.developer.healthkit</key>\n\t<true/>'),
    );
    expect(plist, isNot(contains('<string>healthkit</string>')));
  });

  test('Android asks Health Connect for four permissions and no more', () {
    final manifest =
        File('android/app/src/main/AndroidManifest.xml').readAsStringSync();
    expect(
      RegExp(
        r'android\.permission\.health\.(\w+)',
      ).allMatches(manifest).map((match) => match.group(1)),
      ['WRITE_NUTRITION', 'READ_WEIGHT', 'WRITE_WEIGHT', 'READ_STEPS'],
    );
  });
}
