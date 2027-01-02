import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';

void main() {
  test('iOS explains when recording starts and how to send a clip', () {
    const key = 'NSMicrophoneUsageDescription';
    final plist = File('ios/Runner/Info.plist').readAsStringSync();
    final fallback =
        RegExp(
          '<key>$key</key>\\s*<string>([^<]+)</string>',
        ).firstMatch(plist)![1];
    expect(fallback, contains('when you allow access'));
    expect(fallback, contains('checkmark'));

    final catalog = jsonDecode(
      File('ios/Runner/InfoPlist.xcstrings').readAsStringSync(),
    );
    final translations = catalog['strings'][key]['localizations'];
    String message(String locale) =>
        translations[locale]['stringUnit']['value'] as String;
    expect(message('en'), fallback);
    expect(message('vi'), contains('khi bạn cho phép'));
    expect(message('vi'), contains('dấu tích'));
    for (final locale in ['en', 'vi']) {
      expect(message(locale), contains('Google Gemini'));
    }
  });
}
