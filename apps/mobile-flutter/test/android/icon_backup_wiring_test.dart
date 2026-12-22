import 'dart:io';
import 'dart:math';

import 'package:flutter_test/flutter_test.dart';

String read(String path) => File(path).readAsStringSync();

String find(String source, String pattern) =>
    RegExp(pattern).firstMatch(source)!.group(1)!;

double number(String source, String attribute) =>
    double.parse(find(source, 'android:$attribute="([0-9.]+)"'));

const androidMain = 'android/app/src/main';
const res = '$androidMain/res';
const brand = '../../docs/brand/kallo/assets';

void main() {
  final manifest = read('$androidMain/AndroidManifest.xml');
  final foreground = read('$res/drawable/ic_launcher_foreground.xml');
  final appIcon = read('$brand/app-icon.svg');

  test(
    'the launcher icon has all three layers, and PNGs for older Androids',
    () {
      expect(manifest, contains('android:icon="@mipmap/ic_launcher"'));
      final icon = read('$res/mipmap-anydpi-v26/ic_launcher.xml');
      for (final (layer, drawable) in [
        ('background', '@color/launcher_background'),
        ('foreground', '@drawable/ic_launcher_foreground'),
        ('monochrome', '@drawable/ic_launcher_foreground'),
      ]) {
        expect(icon, contains('<$layer android:drawable="$drawable"/>'));
      }
      for (final density in ['mdpi', 'hdpi', 'xhdpi', 'xxhdpi', 'xxxhdpi']) {
        expect(
          File('$res/mipmap-$density/ic_launcher.png').existsSync(),
          isTrue,
          reason: density,
        );
      }
    },
  );

  test('the layers are the brand K in the app icon colours', () {
    final mark = read('$brand/android-adaptive-foreground.svg');
    expect(
      find(foreground, r'android:pathData="([^"]+)"'),
      find(mark, r' d="([^"]+?)\s*"'),
    );
    expect(
      find(foreground, r'android:fillColor="([^"]+)"'),
      find(mark, r'fill="([^"]+)"'),
    );
    expect(
      find(
        read('$res/values/colors.xml'),
        r'name="launcher_background">([^<]+)<',
      ),
      find(appIcon, r'<rect[^>]+fill="([^"]+)"'),
    );
  });

  test('the K keeps its app icon size and stays inside the safe zone', () {
    const canvas = 108.0;
    const visible = 72.0;
    const safeRadius = 33.0;
    expect(number(foreground, 'viewportWidth'), canvas);
    expect(number(foreground, 'viewportHeight'), canvas);

    final scale = number(foreground, 'scaleX');
    expect(number(foreground, 'scaleY'), scale);
    final tileScale = double.parse(find(appIcon, r'scale\(([0-9.]+)\)'));
    expect(scale, closeTo(tileScale * visible / 1024, 1e-5));

    final width = 656 * scale;
    final height = 708 * scale;
    expect(
      number(foreground, 'translateX'),
      closeTo((canvas - width) / 2, .01),
    );
    expect(
      number(foreground, 'translateY'),
      closeTo((canvas - height) / 2, .01),
    );
    expect(sqrt(width * width + height * height) / 2, lessThan(safeRadius));
  });

  test('no app data goes to a Google backup or to a new device', () {
    expect(manifest, contains('android:allowBackup="false"'));
    expect(
      manifest,
      contains('android:dataExtractionRules="@xml/data_extraction_rules"'),
    );
    final rules = read('$res/xml/data_extraction_rules.xml');
    expect(rules, isNot(contains('<include')));
    final transfer = find(
      rules,
      r'<device-transfer>([\s\S]+)</device-transfer>',
    );
    expect(
      {
        for (final match in RegExp(
          r'<exclude domain="(\w+)" path="\."/>',
        ).allMatches(transfer))
          match.group(1),
      },
      {
        for (final storage in ['', 'device_'])
          for (final domain in ['root', 'file', 'database', 'sharedpref'])
            '$storage$domain',
        'external',
      },
    );
  });
}
