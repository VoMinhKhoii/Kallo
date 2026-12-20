import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/cupertino.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:kallo_mobile/features/feedback/screens/feedback_screen.dart';
import 'package:kallo_mobile/services/http/api_client.dart';
import 'package:kallo_mobile/shared/widgets/form/segmented/segmented_strip.dart';
import 'package:kallo_mobile/shared/widgets/surface/kallo_button.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../app_fonts.dart';
import '../../l10n_test_loader.dart';
import 'feedback_server.dart';

const _message = 'The yearly price is missing.';
const _tooLarge = 'Screenshot not attached. Choose an image up to 5 MB.';
const _uploadFailed = 'Couldn’t upload the screenshot. Try again or remove it.';
const _unconfirmed = 'Couldn’t confirm delivery. Your draft is still here.';
const _hourlyLimit =
    'You’ve reached the hourly feedback limit. Try again later.';
const _pixel =
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpL10nBinding();
  setUpAll(loadAppFonts);

  late Directory files;
  late FeedbackServer server;
  late Future<String?> Function() picker;

  String image(String name, {int? bytes}) {
    final file = File('${files.path}/$name')
      ..writeAsBytesSync(base64Decode(_pixel));
    if (bytes != null) {
      file.openSync(mode: FileMode.append)
        ..truncateSync(bytes)
        ..closeSync();
    }
    return file.path;
  }

  setUp(() {
    files = Directory.systemTemp.createTempSync('feedback');
    server = FeedbackServer();
    picker = () async => image('plan.png');
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(
          const MethodChannel('plugins.flutter.io/image_picker'),
          (call) => picker(),
        );
  });

  tearDown(() => files.deleteSync(recursive: true));

  Future<void> settle(WidgetTester tester) async {
    for (var i = 0; i < 5; i++) {
      await tester.runAsync(
        () => Future<void>.delayed(const Duration(milliseconds: 5)),
      );
      await tester.pump(const Duration(milliseconds: 50));
    }
  }

  Future<void> tapOn(WidgetTester tester, Finder finder) async {
    await tester.tap(finder, warnIfMissed: false);
    await settle(tester);
  }

  Finder send(String label) => find.widgetWithText(KalloButton, label);

  Future<void> open(
    WidgetTester tester, {
    Size size = const Size(390, 844),
    Locale locale = const Locale('en'),
  }) async {
    tester.view.physicalSize = size;
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(
      ProviderScope(
        overrides: [apiClientProvider.overrideWithValue(server.api)],
        child: EasyLocalization(
          supportedLocales: [locale],
          path: 'assets/l10n',
          fallbackLocale: locale,
          startLocale: locale,
          assetLoader: const FsL10nLoader(),
          child: Builder(
            builder:
                (context) => MaterialApp(
                  localizationsDelegates: context.localizationDelegates,
                  supportedLocales: context.supportedLocales,
                  locale: context.locale,
                  home: const FeedbackScreen(),
                ),
          ),
        ),
      ),
    );
    await settle(tester);
    await tester.enterText(find.byType(TextField), _message);
    await settle(tester);
  }

  testWidgets('a screenshot over 5 MB can be left out', (tester) async {
    picker = () async => image('large.png', bytes: 5 * 1024 * 1024 + 1);
    await open(tester);
    await tapOn(tester, find.text('Add a screenshot'));

    expect(find.text(_tooLarge), findsOneWidget);
    expect(find.text('Add a screenshot'), findsOneWidget);

    await tapOn(tester, send('Send without screenshot'));

    expect(server.uploaded, 0);
    expect(server.sent.single, isNot(contains('screenshotPath')));
  });

  testWidgets('a smaller image replaces one over 5 MB', (tester) async {
    picker = () async => image('large.png', bytes: 5 * 1024 * 1024 + 1);
    await open(tester);
    await tapOn(tester, find.text('Add a screenshot'));
    picker = () async => image('plan.png');
    await tapOn(tester, find.text('Add a screenshot'));

    expect(find.text(_tooLarge), findsNothing);
    await tapOn(tester, send('Send feedback'));
    expect(server.sent.single['screenshotPath'], 'me/1.png');
  });

  testWidgets('Send retries a failed upload with the draft intact', (
    tester,
  ) async {
    server.uploads.add(refuses(503, 'STORAGE_PAUSED'));
    await open(tester);
    await tapOn(tester, find.text('Add a screenshot'));
    await tapOn(tester, send('Send feedback'));

    expect(find.text(_uploadFailed), findsOneWidget);
    expect(find.text('server words'), findsNothing);
    expect(find.text('plan.png'), findsOneWidget);
    expect(find.text(_message), findsOneWidget);
    expect(server.sent, isEmpty);

    await tapOn(tester, send('Send feedback'));
    expect(server.uploaded, 2);
    expect(server.sent, hasLength(1));
  });

  testWidgets('removing the screenshot clears the upload error', (
    tester,
  ) async {
    server.uploads.add(drops);
    await open(tester);
    await tapOn(tester, find.text('Add a screenshot'));
    await tapOn(tester, send('Send feedback'));
    await tapOn(tester, find.byIcon(LucideIcons.x300));

    expect(find.text(_uploadFailed), findsNothing);
    expect(find.text('Add a screenshot'), findsOneWidget);
  });

  testWidgets('the draft is locked until the report is in', (tester) async {
    final release = Completer<http.Response>();
    server.uploads.add(() => release.future);
    await open(tester);
    await tapOn(tester, find.text('Add a screenshot'));
    final button = find.byType(KalloButton);
    await tapOn(tester, send('Send feedback'));

    expect(tester.widget<KalloButton>(button).loading, isTrue);
    expect(
      find.descendant(
        of: button,
        matching: find.byType(CupertinoActivityIndicator),
      ),
      findsOneWidget,
    );
    expect(find.byType(CupertinoActivityIndicator), findsOneWidget);
    expect(tester.widget<TextField>(find.byType(TextField)).enabled, isFalse);

    await tapOn(tester, find.text('Idea'));
    await tapOn(tester, find.byIcon(LucideIcons.x300));
    await tapOn(tester, button);

    expect(
      tester.widget<SegmentedStrip>(find.byType(SegmentedStrip)).activeIndex,
      0,
    );
    expect(find.text('plan.png'), findsOneWidget);

    release.complete(reply(200, {'path': 'me/1.png'}));
    await settle(tester);

    expect(server.uploaded, 1);
    expect(server.sent.single, containsPair('type', 'bug'));
    expect(server.sent.single, containsPair('message', _message));
  });

  testWidgets('a lost answer keeps the draft and retries the same report', (
    tester,
  ) async {
    server.reports.add(drops);
    await open(tester);
    await tapOn(tester, find.text('Add a screenshot'));
    await tapOn(tester, send('Send feedback'));

    expect(find.text(_unconfirmed), findsOneWidget);
    expect(find.text(_message), findsOneWidget);

    await tapOn(tester, send('Send feedback'));
    expect(server.uploaded, 1);
    expect(server.sent, hasLength(2));
    expect(server.sent.last, server.sent.first);
    expect(find.text('Thanks — we got it'), findsOneWidget);
  });

  testWidgets('the hourly limit leaves the draft editable', (tester) async {
    server.reports.add(refuses(429, 'RATE_LIMITED'));
    await open(tester);
    await tapOn(tester, send('Send feedback'));

    expect(find.text(_hourlyLimit), findsOneWidget);
    expect(tester.widget<TextField>(find.byType(TextField)).enabled, isTrue);
    await tapOn(tester, find.text('Idea'));
    expect(
      tester.widget<SegmentedStrip>(find.byType(SegmentedStrip)).activeIndex,
      2,
    );
  });

  testWidgets('Send waits while the photo picker is open', (tester) async {
    final picked = Completer<String?>();
    picker = () => picked.future;
    await open(tester);
    await tapOn(tester, find.text('Add a screenshot'));
    await tapOn(tester, send('Send feedback'));
    expect(server.sent, isEmpty);

    picked.complete(null);
    await settle(tester);
    await tapOn(tester, send('Send feedback'));
    expect(server.sent, hasLength(1));
  });

  testWidgets('the Vietnamese error and button fit a 320pt phone', (
    tester,
  ) async {
    picker = () async => image('large.png', bytes: 5 * 1024 * 1024 + 1);
    await open(tester, size: const Size(320, 568), locale: const Locale('vi'));
    await tapOn(tester, find.text('Thêm ảnh chụp màn hình'));

    expect(
      find.text('Chưa đính kèm ảnh. Chọn ảnh tối đa 5 MB.'),
      findsOneWidget,
    );
    final button = tester.getRect(send('Gửi không kèm ảnh'));
    expect(button.width, 320 - 24);
    expect(button.height, 50);
    expect(button.bottom, lessThanOrEqualTo(568));
    expect(tester.takeException(), isNull);
  });
}
