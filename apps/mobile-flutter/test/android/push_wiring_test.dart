import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/services/push/push_channel.dart';

String read(String path) => File(path).readAsStringSync();

Set<String> all(String source, String pattern) => {
  for (final match in RegExp(pattern).allMatches(source)) match.group(1)!,
};

const androidMain = 'android/app/src/main';
const pushDir = '$androidMain/kotlin/fit/kallo/app/push';

void main() {
  final kotlin = {
    for (final file in Directory(pushDir).listSync(recursive: true))
      if (file is File) file.path.split('/').last: file.readAsStringSync(),
  };
  final manifest = read('$androidMain/AndroidManifest.xml');
  final swift = read('ios/Runner/AppDelegate.swift');

  test('Kotlin answers the channel Dart opens, method for method', () {
    final dart = read('lib/services/push/push_channel.dart');
    final plugin = kotlin['PushPlugin.kt']!;
    expect(plugin, contains('"${kPushMethodChannel.name}"'));
    expect(
      all(plugin, r'"(\w+)" ->'),
      all(dart, r"invokeMethod<[^(]+>\(\s*'(\w+)'"),
    );
    expect(
      all(kotlin.values.join(), r'PushEvents\.send\("(\w+)"'),
      all(dart, r"case '(\w+)':"),
    );
    expect(
      read('$androidMain/kotlin/fit/kallo/app/MainActivity.kt'),
      contains('flutterEngine.plugins.add(PushPlugin())'),
    );
  });

  test('the manifest registers private receivers and keeps Firebase quiet', () {
    expect(manifest, contains('android.permission.POST_NOTIFICATIONS'));
    for (final (tag, name) in [
      ('service', '.push.notice.PushMessagingService'),
      ('receiver', '.push.reminder.CloseDayReceiver'),
    ]) {
      expect(
        manifest,
        matches(
          RegExp(
            '<$tag\\s+android:name="${RegExp.escape(name)}"\\s+'
            'android:exported="false"',
          ),
        ),
      );
      expect(kotlin, contains('${name.split('.').last}.kt'));
    }
    expect(manifest, contains('com.google.firebase.MESSAGING_EVENT'));
    expect(
      manifest,
      matches(
        RegExp(
          r'"firebase_messaging_auto_init_enabled"\s+android:value="false"',
        ),
      ),
    );
  });

  test('the build carries Firebase Messaging alone, keyed from the env', () {
    final gradle = read('android/app/build.gradle.kts');
    expect(all(gradle, r'implementation\("([^:]+:[^:]+):'), {
      'com.google.firebase:firebase-messaging',
    });
    expect(gradle, contains('KALLO_FIREBASE_ANDROID_API_KEY'));
    expect(all(gradle, r'resValue\("string", "(\w+)"'), {
      'google_api_key',
      'google_app_id',
      'gcm_defaultSenderId',
      'project_id',
    });
    expect(gradle, isNot(contains('google-services')));
    expect(
      read('tool/build_android_release.sh'),
      contains('KALLO_FIREBASE_ANDROID_API_KEY'),
    );
  });

  test('reminder notices carry the same buttons as iOS', () {
    final buttons = {
      for (final match in RegExp(
        r'"(REMINDER_\w+)" to Buttons\(open = "(\w+)", closesDay = (\w+)\)',
      ).allMatches(kotlin['ReminderActions.kt']!))
        match.group(1)!: (match.group(2)!, match.group(3)! == 'true'),
    };
    final ios = {
      for (final match in RegExp(
        r'identifier: "(REMINDER_\w+)",\s+actions: \[open\("(\w+)"\)(, close\("closeDay"\))?\]',
      ).allMatches(swift))
        match.group(1)!: (match.group(2)!, match.group(3) != null),
    };
    expect(ios, hasLength(3));
    expect(buttons, ios);
    final registered =
        read(
          'lib/features/notifications/logic/reminder_categories.dart',
        ).split('for (final key in const [')[1].split('])')[0];
    final titles = all(registered, r"'(\w+)'");
    expect(titles, {for (final (open, _) in ios.values) open, 'closeDay'});
    expect(
      kotlin['ReminderActions.kt'],
      contains('title(context, "closeDay")'),
    );
    expect(
      kotlin['CloseDayReceiver.kt'],
      contains(r'"$base/api/v1/reminders/close-day"'),
    );
    expect(swift, contains('base + "/api/v1/reminders/close-day"'));
    expect(
      kotlin['ReminderActions.kt'],
      contains('Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q'),
      reason: 'kallo.fit needs TLS 1.3, which Android has from 10 on',
    );
  });

  test('the initials disc wears the in-app tints', () {
    final avatar = read('lib/shared/widgets/avatar/profile_avatar.dart');
    expect(
      RegExp(r'0x(\w{8}) to 0x(\w{8})')
          .allMatches(kotlin['InitialsDisc.kt']!)
          .map((m) => (m.group(1), m.group(2)))
          .toList(),
      RegExp(
        r'\[Color\(0x(\w{8})\), Color\(0x(\w{8})\)\]',
      ).allMatches(avatar).map((m) => (m.group(1), m.group(2))).toList(),
    );
  });

  test(
    'the small icon is the brand K, and the channels speak both languages',
    () {
      final mark = read('../../docs/brand/kallo/assets/kallo-mark-white.svg');
      final path = RegExp(r'd="([^"]+)"').firstMatch(mark)!.group(1)!.trim();
      expect(
        read('$androidMain/res/drawable/ic_notice.xml'),
        contains('"$path"'),
      );
      final used = all(kotlin.values.join(), r'R\.string\.(\w+)');
      expect(used, hasLength(4));
      for (final dir in ['values', 'values-vi']) {
        expect(
          all(read('$androidMain/res/$dir/push_strings.xml'), r'name="(\w+)"'),
          used,
        );
      }
    },
  );
}
