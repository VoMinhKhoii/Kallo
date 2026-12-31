import 'dart:async';

import 'package:flutter/cupertino.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import 'package:kallo_mobile/features/logging/logic/label/image.dart';
import 'package:kallo_mobile/features/logging/widgets/sheets/scan/camera/window.dart';
import 'package:kallo_mobile/models/logging/scan_outcome.dart';
import 'package:kallo_mobile/shared/widgets/surface/kallo_button.dart';
import 'package:kallo_mobile/shared/widgets/toast/top_toast_pill.dart';

import 'harness.dart';

void main() {
  setUpScanTests();

  const code = '8938507849131';
  const other = '4006381333931';
  const search = '/api/v1/barcode/search?code=$code';
  const scan = '/api/v1/nutrition-label/scan';
  const typedError = 'Couldn’t look up this barcode.';

  Object? found(String method, String path, Object? body) =>
      path == search
          ? <String, dynamic>{'product': coconutWaterJson}
          : <String, dynamic>{};

  Object? broken(String method, String path, Object? body) =>
      path.startsWith('/api/v1/barcode/search')
          ? throw apiError('INTERNAL', 500)
          : <String, dynamic>{};

  Object? notFound(String method, String path, Object? body) =>
      path.startsWith('/api/v1/barcode/search')
          ? throw apiError('BARCODE_NOT_FOUND', 404)
          : <String, dynamic>{};

  List<String> buttonTitles(WidgetTester tester) => [
    for (final button in tester.widgetList<KalloButton>(
      find.byType(KalloButton),
    ))
      button.title,
  ];

  KalloButtonVariant variantOf(WidgetTester tester, String title) =>
      tester
          .widget<KalloButton>(find.widgetWithText(KalloButton, title))
          .variant;

  void answerCamera(Future<Object?> Function(MethodCall call) answer) {
    final messenger =
        TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger;
    const channel = MethodChannel('plugins.flutter.io/camera');
    messenger.setMockMethodCallHandler(channel, answer);
    addTearDown(
      () => messenger.setMockMethodCallHandler(
        channel,
        (call) async => throw MissingPluginException(call.method),
      ),
    );
  }

  Future<Object?> Function(MethodCall call) workingCamera({
    Object? Function()? shot,
  }) => (call) async {
    switch (call.method) {
      case 'availableCameras':
        return <Object?>[
          <String, Object?>{
            'name': 'back',
            'lensFacing': 'back',
            'sensorOrientation': 90,
          },
        ];
      case 'create':
        return <String, Object?>{'cameraId': 1};
      case 'initialize':
        scheduleMicrotask(
          () => TestDefaultBinaryMessengerBinding
              .instance
              .defaultBinaryMessenger
              .handlePlatformMessage(
                'flutter.io/cameraPlugin/camera1',
                const StandardMethodCodec().encodeMethodCall(
                  const MethodCall('initialized', <String, Object?>{
                    'previewWidth': 1920.0,
                    'previewHeight': 1080.0,
                    'exposureMode': 'auto',
                    'exposurePointSupported': false,
                    'focusMode': 'auto',
                    'focusPointSupported': false,
                  }),
                ),
                (_) {},
              ),
        );
        return null;
      case 'takePicture':
        return shot?.call();
    }
    return null;
  };

  Finder outline() => find.byWidgetPredicate(
    (widget) => widget is CustomPaint && widget.painter is ScanOutlinePainter,
  );

  void expectCameraTools({required bool shown}) {
    final matcher = shown ? findsOneWidget : findsNothing;
    expect(find.bySemanticsLabel('Take photo'), matcher);
    expect(find.bySemanticsLabel('Light'), matcher);
    expect(outline(), matcher);
    expect(find.text('Library'), findsOneWidget);
    expect(find.text('Enter manually'), findsOneWidget);
  }

  Future<void> leaveAndReturn(WidgetTester tester) async {
    for (final state in const [
      AppLifecycleState.inactive,
      AppLifecycleState.hidden,
      AppLifecycleState.paused,
      AppLifecycleState.hidden,
      AppLifecycleState.inactive,
      AppLifecycleState.resumed,
    ]) {
      tester.binding.handleAppLifecycleStateChanged(state);
      await tester.pump();
    }
    await tester.pumpAndSettle();
  }

  Future<ScanHarness> typing(WidgetTester tester, String digits) async {
    final h = ScanHarness(tester);
    await h.open();
    await h.tapText('Type barcode');
    await tester.enterText(find.byType(CupertinoTextField), digits);
    await tester.pumpAndSettle();
    return h;
  }

  group('a label camera that will not start', () {
    testWidgets('points to Library and hides the shutter, light and frame', (
      tester,
    ) async {
      answerCamera(
        (call) async => call.method == 'availableCameras' ? <Object?>[] : null,
      );
      final h = ScanHarness(tester);
      await h.open();
      await h.tapText('Nutrition');

      expect(
        find.text(
          'The camera couldn’t start.\nChoose a photo from your library.',
        ),
        findsOneWidget,
      );
      expect(find.bySemanticsLabel('Take photo'), findsNothing);
      expect(find.bySemanticsLabel('Light'), findsNothing);
      expect(outline(), findsNothing);
      expect(find.text('Library'), findsOneWidget);
      expect(find.text('Enter manually'), findsOneWidget);
      expect(find.text('Barcode'), findsOneWidget);
      expect(find.bySemanticsLabel('Close'), findsOneWidget);
      expect(find.byType(TopToastPill), findsNothing);

      await h.tapText('Library');
      expect(h.api.bodiesTo(scan), hasLength(1));
    });

    testWidgets('a refused permission keeps its own guidance', (tester) async {
      answerCamera(
        (_) async => throw PlatformException(code: 'CameraAccessDenied'),
      );
      final h = ScanHarness(tester);
      await h.open();
      await h.tapText('Nutrition');

      expect(
        find.textContaining('Camera and photo access are off.'),
        findsOneWidget,
      );
      expect(find.textContaining('couldn’t start'), findsNothing);
      expectCameraTools(shown: false);
    });

    testWidgets('a library photo that cannot be used leaves the dead tools '
        'hidden', (tester) async {
      answerCamera(
        (call) async => call.method == 'availableCameras' ? <Object?>[] : null,
      );
      final h = ScanHarness(tester);
      await h.open();
      await h.tapText('Nutrition');
      h.pickResult = const LabelImageResult.failure(
        LabelImageFailure.unsupported,
      );
      await h.tapText('Library');

      expect(
        find.text('Please upload a clear image of a nutrition facts table.'),
        findsOneWidget,
      );
      expectCameraTools(shown: false);
    });

    testWidgets('a refused permission, then a refused library photo, keeps '
        'the dead tools hidden', (tester) async {
      answerCamera(
        (_) async => throw PlatformException(code: 'CameraAccessDenied'),
      );
      final h = ScanHarness(tester);
      await h.open();
      await h.tapText('Nutrition');
      h.pickResult = const LabelImageResult.failure(LabelImageFailure.tooLarge);
      await h.tapText('Library');

      expect(find.textContaining('That photo is too large'), findsOneWidget);
      expectCameraTools(shown: false);
    });

    testWidgets('a permission granted in Settings brings the tools back', (
      tester,
    ) async {
      var granted = false;
      final camera = workingCamera();
      answerCamera(
        (call) async =>
            granted
                ? camera(call)
                : throw PlatformException(code: 'CameraAccessDenied'),
      );
      final h = ScanHarness(tester);
      await h.open();
      await h.tapText('Nutrition');
      expectCameraTools(shown: false);

      granted = true;
      await leaveAndReturn(tester);

      expect(
        find.textContaining('Camera and photo access are off.'),
        findsNothing,
      );
      expectCameraTools(shown: true);
    });

    testWidgets('leaving for Barcode and coming back opens afresh', (
      tester,
    ) async {
      answerCamera(
        (call) async => call.method == 'availableCameras' ? <Object?>[] : null,
      );
      final h = ScanHarness(tester);
      await h.open();
      await h.tapText('Nutrition');
      expectCameraTools(shown: false);

      await h.tapText('Barcode');
      expect(find.bySemanticsLabel('Light'), findsOneWidget);

      final opening = Completer<Object?>();
      answerCamera((_) => opening.future);
      await h.tapText('Nutrition');
      expectCameraTools(shown: true);
    });

    testWidgets('a working camera whose shot fails keeps its tools', (
      tester,
    ) async {
      answerCamera(
        workingCamera(shot: () => throw PlatformException(code: 'IOError')),
      );
      final h = ScanHarness(tester);
      await h.open();
      await h.tapText('Nutrition');
      expectCameraTools(shown: true);

      await h.tapLabel('Take photo');

      expect(
        find.text('Could not scan label. Please try again.'),
        findsOneWidget,
      );
      expectCameraTools(shown: true);
    });

    testWidgets('a working camera keeps its tools when only Library fails', (
      tester,
    ) async {
      answerCamera(workingCamera());
      final h = ScanHarness(tester);
      await h.open();
      await h.tapText('Nutrition');
      h.pickResult = const LabelImageResult.failure(
        LabelImageFailure.unsupported,
      );
      await h.tapText('Library');

      expect(
        find.text('Please upload a clear image of a nutrition facts table.'),
        findsOneWidget,
      );
      expectCameraTools(shown: true);
    });

    testWidgets('a camera still opening keeps the shutter', (tester) async {
      final opening = Completer<Object?>();
      answerCamera((_) => opening.future);
      final h = ScanHarness(tester);
      await h.open();
      await h.tapText('Nutrition');

      expect(find.bySemanticsLabel('Take photo'), findsOneWidget);
      expect(find.bySemanticsLabel('Light'), findsOneWidget);
      expect(outline(), findsOneWidget);
    });
  });

  group('a typed barcode that fails to load', () {
    testWidgets('keeps the digits, says so below them, and Look up retries '
        'the same code', (tester) async {
      final h = await typing(tester, code);
      h.api.handler = broken;
      await h.tapText('Look up');

      expect(find.text('8938 5078 4913 1'), findsOneWidget);
      expect(find.text(typedError), findsOneWidget);
      expect(find.text("Couldn't look it up"), findsNothing);
      expect(find.byType(TopToastPill), findsNothing);
      final field = tester.getRect(find.byType(CupertinoTextField));
      final error = tester.getRect(find.text(typedError));
      final lookUp = tester.getRect(
        find.widgetWithText(KalloButton, 'Look up'),
      );
      expect(error.top, greaterThan(field.bottom));
      expect(error.bottom, lessThan(lookUp.top));

      h.api.handler = found;
      await h.tapText('Look up');
      expect(h.api.bodiesTo(search), hasLength(2));
      expect(find.text('Coconut Water'), findsOneWidget);

      await h.tapLabel('Close');
      expect(h.cameraIsLive, isTrue);
      expect(find.text(typedError), findsNothing);
    });

    testWidgets('an edit clears the old error', (tester) async {
      final h = await typing(tester, code);
      h.api.handler = broken;
      await h.tapText('Look up');
      expect(find.text(typedError), findsOneWidget);

      await tester.enterText(find.byType(CupertinoTextField), '89385078');
      await tester.pumpAndSettle();
      expect(find.text(typedError), findsNothing);
      expect(find.text('8938 5078'), findsOneWidget);
    });

    testWidgets('sends one lookup while one is in flight', (tester) async {
      final reply = Completer<Object?>();
      final h = await typing(tester, code);
      h.api.handler = (_, path, _) => path == search ? reply.future : null;
      await tester.tap(find.text('Look up'));
      await tester.pump();
      await tester.tap(find.byType(KalloButton));
      await tester.pump();

      expect(h.api.bodiesTo(search), hasLength(1));
      expect(find.text('8938 5078 4913 1'), findsOneWidget);
      expect(find.text('Looking up'), findsNothing);

      reply.complete(<String, dynamic>{'product': coconutWaterJson});
      await tester.pumpAndSettle();
      expect(find.text('Coconut Water'), findsOneWidget);
    });

    testWidgets('back mid-lookup drops the late answer', (tester) async {
      final reply = Completer<Object?>();
      final h = await typing(tester, code);
      h.api.handler = (_, path, _) => path == search ? reply.future : null;
      await tester.tap(find.text('Look up'));
      await tester.pump();
      await h.tapLabel('Back');
      expect(h.cameraIsLive, isTrue);

      reply.complete(<String, dynamic>{'product': coconutWaterJson});
      await tester.pumpAndSettle();
      expect(find.text('Coconut Water'), findsNothing);
      expect(h.cameraIsLive, isTrue);

      h.api.handler = found;
      await h.detect(code);
      expect(find.text('Coconut Water'), findsOneWidget);
    });

    testWidgets('ignores the camera while the code is typed', (tester) async {
      final h = await typing(tester, '8938');
      await h.detect(other);

      expect(h.api.requests, isEmpty);
      expect(find.text('8938'), findsOneWidget);
    });

    testWidgets('a real miss still says which code', (tester) async {
      final h = await typing(tester, code);
      h.api.handler = notFound;
      await h.tapText('Look up');

      expect(find.text('No match found'), findsOneWidget);
      expect(
        find.text("Barcode $code isn't in our database yet."),
        findsOneWidget,
      );
      expect(find.byType(CupertinoTextField), findsNothing);
    });
  });

  group('a scanned barcode that fails to load', () {
    testWidgets('Try again looks up the same code without another scan', (
      tester,
    ) async {
      final h = ScanHarness(tester)..api.handler = broken;
      await h.open();
      await h.detect(code);

      expect(find.text("Couldn't look it up"), findsOneWidget);
      expect(buttonTitles(tester), ['Try again', 'Scan again']);
      expect(variantOf(tester, 'Try again'), KalloButtonVariant.primary);
      expect(variantOf(tester, 'Scan again'), KalloButtonVariant.ghost);
      expect(find.byType(TopToastPill), findsNothing);

      await h.detect(other);
      expect(h.api.requests, hasLength(1), reason: 'no read under the miss');

      final reply = Completer<Object?>();
      h.api.handler = (_, path, _) => path == search ? reply.future : null;
      await tester.tap(find.text('Try again'));
      await tester.pump();
      await tester.tap(find.text('Try again'), warnIfMissed: false);
      await tester.pump(const Duration(milliseconds: 400));
      expect(find.text('Try again'), findsNothing);
      expect(h.api.bodiesTo(search), hasLength(2));

      reply.complete(<String, dynamic>{'product': coconutWaterJson});
      await tester.pumpAndSettle();
      expect(find.text('Coconut Water'), findsOneWidget);
    });

    testWidgets('an unreadable code offers only another scan', (tester) async {
      final h = ScanHarness(tester)
        ..api.handler = (_, _, _) => throw apiError('VALIDATION_FAILED', 400);
      await h.open();
      await h.detect(code);

      expect(buttonTitles(tester), ['Scan again']);
    });
  });

  group('no match', () {
    testWidgets('on a free account puts Scan again first and marks '
        'nothing as Premium', (tester) async {
      final h = ScanHarness(tester, locked: true)..api.handler = notFound;
      await h.open();
      await h.detect(code);

      expect(
        find.text("Barcode $code isn't in our database yet."),
        findsOneWidget,
      );
      expect(buttonTitles(tester), ['Scan again', 'Scan nutrition label']);
      expect(variantOf(tester, 'Scan again'), KalloButtonVariant.primary);
      expect(
        variantOf(tester, 'Scan nutrition label'),
        KalloButtonVariant.ghost,
      );
      expect(find.byIcon(LucideIcons.lock300), findsNothing);
      expect(find.byIcon(LucideIcons.scanText300), findsOneWidget);
      expect(find.byIcon(LucideIcons.pencilLine300), findsOneWidget);
      expect(find.byType(TopToastPill), findsNothing);

      await h.tapText('Scan nutrition label');
      expect(find.text('paywall-route'), findsOneWidget);
    });

    testWidgets('on a free account Scan again goes back to the camera', (
      tester,
    ) async {
      final h = ScanHarness(tester, locked: true)..api.handler = notFound;
      await h.open();
      await h.detect(code);
      await h.tapText('Scan again');

      expect(h.cameraIsLive, isTrue);
      expect(find.text('No match found'), findsNothing);
    });

    testWidgets('on Premium keeps the label first, without locks', (
      tester,
    ) async {
      final h = ScanHarness(tester)..api.handler = notFound;
      await h.open();
      await h.detect(code);

      expect(buttonTitles(tester), ['Scan nutrition label', 'Scan again']);
      expect(find.byIcon(LucideIcons.lock300), findsNothing);
    });
  });

  group('a label the service could not read', () {
    Future<ScanHarness> failing(WidgetTester tester, String code) async {
      final h = ScanHarness(tester)
        ..api.handler =
            (_, path, _) =>
                path == scan ? throw apiError(code, 503) : <String, dynamic>{};
      await h.open();
      await h.tapText('Nutrition');
      await h.tapText('Library');
      return h;
    }

    testWidgets('keeps the photo, and Try again reads it again', (
      tester,
    ) async {
      final h = await failing(tester, 'INTERNAL');

      expect(find.text('Couldn’t read the photo'), findsOneWidget);
      expect(find.text('Try again with the same photo.'), findsOneWidget);
      expect(find.text('No nutrition numbers found'), findsNothing);
      expect(buttonTitles(tester), ['Try again', 'Retake photo']);
      expect(variantOf(tester, 'Retake photo'), KalloButtonVariant.ghost);
      expect(find.text('Enter manually'), findsOneWidget);
      expect(find.byType(TopToastPill), findsNothing);

      h.api.handler =
          (_, path, _) =>
              path == scan
                  ? <String, dynamic>{'label': biscuitLabelJson}
                  : <String, dynamic>{};
      await h.tapText('Try again');
      final bodies = h.api.bodiesTo(scan).cast<Map<String, Object?>>();
      expect(bodies, hasLength(2));
      expect(bodies.last['imageBase64'], bodies.first['imageBase64']);
      expect(find.text('Bánh quy Cosy'), findsOneWidget);
    });

    testWidgets('a busy service keeps its wait guidance', (tester) async {
      await failing(tester, 'OCR_RATE_LIMITED');

      expect(find.text('Couldn’t read the photo'), findsOneWidget);
      expect(
        find.text('The OCR service is busy. Please try again in a moment.'),
        findsOneWidget,
      );
    });

    for (final (code, copy) in const [
      (
        'OCR_INVALID_IMAGE',
        'Please upload a clear image of a nutrition facts table.',
      ),
      ('PAYLOAD_TOO_LARGE', 'That photo is too large to send.'),
    ]) {
      testWidgets('$code is a photo that could not be read, never offered '
          'again', (tester) async {
        final h = await failing(tester, code);

        expect(find.text('Couldn’t read the photo'), findsOneWidget);
        expect(find.textContaining(copy), findsOneWidget);
        expect(find.text('No nutrition numbers found'), findsNothing);
        expect(buttonTitles(tester), ['Retake photo', 'Scan barcode']);

        await h.tapText('Retake photo');
        expect(h.cameraIsLive, isTrue);
        expect(h.api.bodiesTo(scan), hasLength(1));
      });
    }
  });

  group('a save that cannot be confirmed', () {
    testWidgets('keeps the scan, says so above Add meal, and never resends '
        'by itself', (tester) async {
      final h = ScanHarness(tester)..api.handler = found;
      await h.open();
      await h.detect(code);
      h.api.handler =
          (_, path, _) =>
              path == '/api/v1/barcode/log'
                  ? throw apiError('INTERNAL', 500)
                  : <String, dynamic>{};
      await h.tapText('Add meal');

      const unconfirmed = 'Couldn’t confirm the save. Your scan is still here.';
      expect(find.text(unconfirmed), findsOneWidget);
      expect(find.text('Coconut Water'), findsOneWidget);
      expect(find.byType(TopToastPill), findsNothing);
      final line = tester.getRect(find.text(unconfirmed));
      final add = tester.getRect(find.widgetWithText(KalloButton, 'Add meal'));
      expect(line.bottom, lessThan(add.top));
      expect(line.center.dx, closeTo(add.center.dx, 1));
      await tester.pump(const Duration(seconds: 5));
      expect(h.api.bodiesTo('/api/v1/barcode/log'), hasLength(1));
      expect(h.closed, isFalse);
    });

    testWidgets('a Premium refusal keeps its own words', (tester) async {
      final h = ScanHarness(tester)..api.handler = found;
      await h.open();
      await h.detect(code);
      h.api.handler =
          (_, path, _) =>
              path == '/api/v1/barcode/log'
                  ? throw apiError('feature_locked', 402)
                  : <String, dynamic>{};
      await h.tapText('Add meal');

      expect(
        find.text('This is a Premium feature. Go Premium to keep scanning.'),
        findsOneWidget,
      );
      expect(find.textContaining('Couldn’t confirm'), findsNothing);
      expect(h.outcome, isNot(isA<ScanSaved>()));
    });
  });
}
