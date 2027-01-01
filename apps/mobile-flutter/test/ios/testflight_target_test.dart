import 'dart:io';

import 'package:flutter_test/flutter_test.dart';

void main() {
  test(
    'TestFlight checks the destination before signing and uploading',
    () async {
      final result = await Process.run('ruby', [
        'test/ios/testflight_target_check.rb',
        '../../.github/workflows/ios-testflight.yml',
      ]);
      expect(result.exitCode, 0, reason: '${result.stdout}${result.stderr}');
    },
  );
}
