import 'dart:io';

import 'package:flutter_test/flutter_test.dart';

String read(String path) => File(path).readAsStringSync();

Map<String, String> settings(String path) => {
  for (final m in RegExp(
    r'^(\w+) = (.+)$',
    multiLine: true,
  ).allMatches(read(path)))
    m.group(1)!: m.group(2)!,
};

void main() {
  final app = settings('ios/Flutter/App.xcconfig');
  final beta = settings('ios/Flutter/Beta.xcconfig');

  test(
    'Kallo Beta shares no name, icon, storage or link scheme with Kallo',
    () {
      expect(app, {
        'KALLO_APP_NAME': 'Kallo',
        'KALLO_APP_ICON': 'AppIcon',
        'KALLO_APP_GROUP': 'group.com.khoivo.nham',
        'KALLO_URL_SCHEME': 'nham',
      });
      expect(beta.keys, app.keys);
      for (final key in app.keys) {
        expect(beta[key], isNot(app[key]), reason: key);
      }
    },
  );

  test('the Dart widget store writes to the App Group each app declares', () {
    expect(
      read('lib/features/today_widget/data/today_widget_store.dart'),
      contains(
        "Env.isBeta ? '${beta['KALLO_APP_GROUP']}' : "
        "'${app['KALLO_APP_GROUP']}'",
      ),
    );
  });

  test('account linking returns to the app that started it', () {
    expect(
      read('lib/features/settings/screens/account_section.dart'),
      contains(
        "Env.isBeta ? '${beta['KALLO_URL_SCHEME']}://auth-callback' : "
        "'${app['KALLO_URL_SCHEME']}://auth-callback'",
      ),
    );
  });

  test('the app and its widget read the settings', () {
    for (final path in [
      'ios/Flutter/Debug.xcconfig',
      'ios/Flutter/Release.xcconfig',
      'ios/TodayWidget/TodayWidget.xcconfig',
    ]) {
      expect(read(path), contains('App.xcconfig"'), reason: path);
    }
    for (final path in [
      'ios/Runner/Info.plist',
      'ios/TodayWidget/Info.plist',
    ]) {
      expect(read(path), contains(r'$(KALLO_APP_NAME)'), reason: path);
    }
    expect(read('ios/Runner/Info.plist'), contains(r'$(KALLO_URL_SCHEME)'));
    final pbxproj = read('ios/Runner.xcodeproj/project.pbxproj');
    expect(
      r'ASSETCATALOG_COMPILER_APPICON_NAME = "$(KALLO_APP_ICON)";'.allMatches(
        pbxproj,
      ),
      hasLength(3),
    );
    for (final icon in [app['KALLO_APP_ICON'], beta['KALLO_APP_ICON']]) {
      expect(File('ios/Runner/$icon.icon/icon.json').existsSync(), isTrue);
      expect(pbxproj, contains('$icon.icon in Resources'));
    }
  });

  test(
    'the release lane builds Beta under its own id, signed and labelled',
    () {
      final fastfile = read('ios/fastlane/Fastfile');
      expect(fastfile, contains('"app_store_release" => "com.khoivo.nham"'));
      expect(
        fastfile,
        contains('"kallo_beta"        => "com.khoivo.nham.beta"'),
      );
      expect(fastfile, contains('--dart-define=KALLO_BETA=#{KALLO_BETA}'));
      expect(
        fastfile,
        contains("'-xcconfig Flutter/Beta.xcconfig ' if KALLO_BETA"),
      );
      final export = read('ios/ExportOptions.plist');
      for (final bundle in ['', '.NotificationService', '.TodayWidget']) {
        final id = 'com.khoivo.nham.beta$bundle';
        expect(
          export,
          contains('<key>$id</key>\n\t\t<string>match AppStore $id</string>'),
        );
      }
    },
  );
}
