import 'dart:ui' show AppLifecycleState;

import 'package:camera/camera.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart' show MissingPluginException;

import '../../label/image.dart';
import 'teardown.dart';

/// Owns the label branch's [CameraController] outright: built on [open], torn
/// down when the app leaves the foreground (iOS revokes the capture session
/// anyway), rebuilt on resume, and disposed with the sheet. Nothing outside
/// holds a reference — the preview watches [controller] and rebuilds off it.
///
/// Separated from the widget for the same reason `BarcodeCameraSession` is:
/// the lifetime rules (single-flight opens, the backgrounded-mid-initialize
/// race, one shot at a time) are camera logic, not layout.
class LabelCameraSession {
  LabelCameraSession({required this.onFailure, required this.onRecovered});

  /// A camera that would not open or would not shoot, mapped onto the same
  /// failures the picker path reports so one error card serves both.
  final ValueChanged<LabelImageFailure> onFailure;

  /// A camera is live again after this session reported a failure (a refused
  /// permission the user has since granted in Settings): that failure no
  /// longer holds. Not called after a clean open, so a failure the photo
  /// picker reported meanwhile stays up.
  final VoidCallback onRecovered;

  /// An open failed and was reported, and no open has succeeded since.
  final ValueNotifier<bool> openFailed = ValueNotifier<bool>(false);

  /// The live controller, or null while none is open. Listen to rebuild.
  final ValueNotifier<CameraController?> controller =
      ValueNotifier<CameraController?>(null);

  CameraDescription? _camera;
  AppLifecycleState? _lifecycle;
  bool _opening = false;
  bool _shooting = false;
  bool _disposed = false;

  /// Whether the screen wants this camera: set by [open], cleared by [close].
  /// A resume reopens only a wanted camera — in barcode mode it must stay shut,
  /// or it would hold the sensor beside the barcode scanner.
  bool _wanted = false;

  /// The in-flight teardown of the last live controller. `CameraController
  /// .dispose()` releases the device asynchronously, and opening a new
  /// controller on the same iOS camera before that completes races the
  /// hardware ("camera in use", a black preview) — so every open waits for it.
  Future<void>? _teardown;

  /// The open in flight, so [close] can wait for a controller it discards.
  Future<void>? _run;

  /// A resume arrived while an open was still running. On Android the
  /// permission dialog pauses the activity (`inactive`), and the grant lands
  /// before `resumed`: the open sees a backgrounded app and discards the
  /// controller, and the resume's own open is turned away as a second open.
  /// The finished open owes a reopen.
  bool _resumedMidOpen = false;

  /// The last open was refused permission, and the app has not left the
  /// foreground since. A system permission dialog only takes the app to
  /// `inactive`; reopening when it closes would ask a second time on Android
  /// right after a "Don't allow". Leaving (`paused`, e.g. for Settings)
  /// clears it, so coming back from a grant in Settings reopens.
  bool _deniedInPlace = false;

  /// A shot is being taken; the shutter waits for it.
  bool get isShooting => _shooting;

  bool get _isBackgrounded =>
      _lifecycle == AppLifecycleState.inactive ||
      _lifecycle == AppLifecycleState.paused;

  Future<void> open() async {
    _wanted = true;
    // A second open while the first `initialize()` is still pending would build
    // a rival CameraController on the same sensor (the resumed lifecycle path
    // can re-enter here); one at a time.
    if (_opening || _disposed) return;
    _opening = true;
    _resumedMidOpen = false;
    // Only a refusal from THIS open holds back the reopen when its dialog
    // closes; an earlier one must not leave a camera granted now black.
    _deniedInPlace = false;
    // Never rejects: [close] awaits it inside the screen's camera queue, and
    // a plugin error thrown past `_open`'s own catches (a PlatformException
    // from `availableCameras` or `dispose`) would stop the switch short.
    final run = reportingFailure(_open());
    _run = run;
    try {
      await run;
    } finally {
      _opening = false;
      _run = null;
      if (_resumedMidOpen &&
          _wanted &&
          !_disposed &&
          !_isBackgrounded &&
          !_deniedInPlace &&
          controller.value == null) {
        open();
      }
    }
  }

  Future<void> _open() async {
    await _teardown;
    _teardown = null;
    if (_disposed || _isBackgrounded || !_wanted || controller.value != null) {
      return;
    }
    try {
      final camera = _camera ??= await _backCamera();
      if (camera == null) {
        if (_disposed || !_wanted) return;
        _report(LabelImageFailure.cameraUnavailable);
        return;
      }
      // veryHigh is ~1080p: enough to read small print on a nutrition panel
      // without the memory spike a full-resolution still costs on the stage.
      final opened = CameraController(
        camera,
        ResolutionPreset.veryHigh,
        enableAudio: false,
      );
      await opened.initialize();
      // The app may have gone to the background while `initialize()` was in
      // flight. Adopting the controller now would leave a live camera in a
      // paused app, and `resumed` would then see a non-null controller and
      // never reopen it — so drop it and let the next resume start afresh.
      // Likewise a [close] that landed mid-initialize.
      if (_disposed || _isBackgrounded || !_wanted) {
        await reportingFailure(opened.dispose());
        return;
      }
      controller.value = opened;
      if (openFailed.value) {
        openFailed.value = false;
        onRecovered();
      }
    } on CameraException catch (error) {
      // An open that [close] already gave up on reports nothing: no one is
      // looking at it, and its flags would outlive the close.
      if (_disposed || !_wanted) return;
      final failure = labelFailureForCamera(error.code);
      _deniedInPlace = failure == LabelImageFailure.permissionDenied;
      _report(failure);
    } on MissingPluginException {
      // No camera plugin behind the channel (widget tests, unsupported host).
      // The stage stays dark and the library button is still the way in — this
      // is not something to report to the user as a failure.
    }
  }

  /// [reopen] false keeps a resume from opening the camera: the screen is
  /// showing a photo, not the camera, and opens it again when it goes back.
  void handleLifecycle(AppLifecycleState state, {bool reopen = true}) {
    _lifecycle = state;
    if (state == AppLifecycleState.paused) _deniedInPlace = false;
    final live = controller.value;
    if (state == AppLifecycleState.inactive ||
        state == AppLifecycleState.paused) {
      if (live == null) return;
      controller.value = null;
      _teardown = reportingFailure(live.dispose());
    } else if (state == AppLifecycleState.resumed &&
        reopen &&
        live == null &&
        _wanted &&
        !_deniedInPlace) {
      if (_opening) _resumedMidOpen = true;
      // `open()` awaits [_teardown] and re-checks the lifecycle after it, so
      // a resume that lands mid-teardown reopens only once the device is free.
      open();
    }
  }

  /// Hand the sensor back (the screen switched to the barcode scanner): the
  /// controller is torn down, and a resume leaves it shut until [open].
  ///
  /// Completes once the device is released, including a controller an open
  /// still in flight will discard. On Android the two camera plugins share
  /// one process-wide CameraX provider and each one's teardown unbinds
  /// everything bound to it, so the barcode scanner must not start before
  /// this completes.
  Future<void> close() async {
    _wanted = false;
    // A failure is the open's to recover from; the next open after a close is
    // a fresh start, and must not clear what the photo picker says meanwhile.
    openFailed.value = false;
    final live = controller.value;
    if (live != null) {
      controller.value = null;
      _teardown = reportingFailure(live.dispose());
    }
    await _run;
    await _teardown;
  }

  /// Take a still; resolves to its path, or null when there is no camera, a
  /// shot is already in flight, or the camera failed ([onFailure] was told).
  Future<String?> shoot() async {
    final live = controller.value;
    if (live == null || _shooting) return null;
    _shooting = true;
    try {
      final file = await live.takePicture();
      return _disposed ? null : file.path;
    } on CameraException catch (error) {
      // Not [_report]: the camera is still open, so no later open recovers
      // from this, and one that did must not clear a newer picker failure.
      if (!_disposed) onFailure(labelFailureForCamera(error.code));
      return null;
    } finally {
      _shooting = false;
    }
  }

  /// The light, for a table printed in a dim kitchen. Ignored while no camera
  /// is open; a device without a torch simply stays dark.
  Future<void> setTorch(bool on) async {
    final live = controller.value;
    if (live == null) return;
    try {
      await live.setFlashMode(on ? FlashMode.torch : FlashMode.off);
    } on CameraException {
      // No torch on this camera — nothing to turn on.
    }
  }

  void _report(LabelImageFailure failure) {
    openFailed.value = true;
    onFailure(failure);
  }

  /// Completes once the camera is released, including a controller an open
  /// still in flight will discard.
  Future<void> dispose() {
    _disposed = true;
    final live = controller.value;
    final run = _run;
    final teardown = _teardown;
    controller.dispose();
    openFailed.dispose();
    return Future.wait([
      if (live != null) reportingFailure(live.dispose()),
      if (run != null) run,
      // A close or a pause may still be letting go of the sensor.
      if (teardown != null) teardown,
    ]);
  }

  Future<CameraDescription?> _backCamera() async {
    final cameras = await availableCameras();
    if (cameras.isEmpty) return null;
    return cameras.firstWhere(
      (camera) => camera.lensDirection == CameraLensDirection.back,
      orElse: () => cameras.first,
    );
  }
}
