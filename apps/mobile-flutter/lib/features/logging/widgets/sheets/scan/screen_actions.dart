import 'dart:typed_data';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:image_picker/image_picker.dart';
import 'package:mobile_scanner/mobile_scanner.dart';

import '../../../../privacy/logic/ai_consent_gate.dart';
import '../../../../privacy/widgets/ai_consent_dialog.dart';
import '../../../data/barcode_providers.dart';
import '../../../data/label_scan_providers.dart';
import 'camera/mode_chip.dart';
import 'camera_handover.dart';
import 'result_actions.dart';
import 'screen.dart';

/// What the scan screen does with its CAMERA — switch mode, catch a code,
/// take or pick a photo and read it, go back to scanning — kept apart from its
/// lifecycle and layout. The result's own state is [ScanResultActions]'; which
/// camera holds the sensor is [ScanCameraHandover]'s.
mixin ScanScreenActions
    on ConsumerState<ScanScreen>, ScanResultActions, ScanCameraHandover {
  /// The frame a barcode was decoded from, held while it is looked up and
  /// under its result.
  Uint8List? frozen;

  /// The photo in flight. Bumped by every new photo (shutter, library) and by
  /// every change of camera session (a mode switch, back to scanning); a photo
  /// tagged with an older token is dropped before it is held — it never
  /// shows, never replaces the newer photo, and never goes to the AI. The
  /// latest photo always wins.
  int _photoToken = 0;

  bool consentAsked = false;
  bool consentStopped = false;

  BarcodeFlowController get barcodeNotifier =>
      ref.read(barcodeFlowProvider.notifier);

  /// Each mode starts clean: a miss or result left in the other mode (a
  /// "Not found" that led here via "Scan nutrition label") must not be
  /// waiting when the user switches back — and each mode holds the sensor
  /// alone, so the other's camera is handed back first.
  void switchMode(ScanType next) {
    _photoToken++;
    setState(() {
      mode = next;
      torch = false;
      frozen = null;
      clearResult();
      veiled = next != cameraMode;
    });
    barcodeNotifier.scanAgain();
    labelNotifier.retake();
    // Taken back before the dip landed: no swap comes, and the camera this
    // mode shows may have been resting under the result that was just
    // cleared.
    if (!veiled) resumeCamera();
  }

  void onDetect(BarcodeCapture capture) {
    // `mode`: a code caught while the camera dims out for label mode is not
    // looked up.
    final flow = ref.read(barcodeFlowProvider);
    if (typing ||
        mode != ScanType.barcode ||
        flow.phase != BarcodeFlowPhase.scanning ||
        flow.errorKey != null) {
      return;
    }
    final raw = barcodeCamera.claimDetection(capture);
    if (raw == null) return;
    final frame = capture.image;
    setState(() {
      frozen = frame;
      // A released camera takes its light with it.
      if (frame != null) torch = false;
    });
    // With a frame to hold, the camera can rest while the code is looked up
    // and under its result; resuming builds it again.
    if (frame != null) restScanner();
    barcodeNotifier.search(raw);
  }

  Future<void> lookUpTyped(String digits) async {
    await barcodeNotifier.search(digits, force: true);
    if (!mounted || !typing) return;
    final flow = ref.read(barcodeFlowProvider);
    if (flow.phase == BarcodeFlowPhase.product || flow.isNotFound) {
      stopTyping();
    }
  }

  void editTyped() {
    final flow = ref.read(barcodeFlowProvider);
    if (flow.phase == BarcodeFlowPhase.searching || flow.errorKey != null) {
      barcodeNotifier.scanAgain();
    }
  }

  void leaveTyping() {
    stopTyping();
    barcodeNotifier.scanAgain();
  }

  void retryLookup() {
    final code = ref.read(barcodeFlowProvider).lastBarcode;
    if (code != null) barcodeNotifier.search(code, force: true);
  }

  /// A photo is in (shutter or library): read it straight away — no second
  /// "scan this photo" step. The photo goes to the AI provider, so consent
  /// comes first (App Store 5.1.2(i)). [hold] commits the photo, asking
  /// [isCurrent] first; [token] is the photo's own.
  Future<void> _takePhoto(
    int token,
    Future<void> Function(bool Function() isCurrent) hold,
  ) async {
    bool isCurrent() => mounted && token == _photoToken;
    await hold(isCurrent);
    if (!isCurrent()) return;
    if (ref.read(labelScanProvider).phase == LabelScanPhase.preview) {
      scanLabel();
    }
  }

  /// The shutter.
  Future<void> shoot() async {
    // A second tap while the first shot is still being taken is not a new
    // photo: it must not supersede the one on its way.
    if (labelCamera.isShooting) return;
    final token = ++_photoToken;
    final path = await labelCamera.shoot();
    if (path == null) return;
    await _takePhoto(
      token,
      (isCurrent) => labelNotifier.captureFromFile(path, isCurrent: isCurrent),
    );
  }

  /// Send the held photo — once consent is on record. "Not now" drops the
  /// photo and goes back to the camera rather than leaving it frozen there
  /// (reopened: a trip out of the app while the photo was held shut it).
  Future<void> scanLabel() async {
    final answer = await askAiConsent(context, ref);
    if (!mounted) return;
    if (answer.granted) return sendLabel(asked: answer.asked);
    if (!consentStopped) resumeScanning();
  }

  void sendLabel({required bool asked}) {
    setState(() {
      consentAsked = asked;
      consentStopped = false;
    });
    labelNotifier.scan();
  }

  void onLabelConsentRefused() {
    if (!aiConsentRefusalMayAsk(ref, asked: consentAsked)) {
      setState(() => consentStopped = true);
      return;
    }
    showAiConsentDialog(context).then((ok) {
      if (!mounted) return;
      ok ? sendLabel(asked: true) : resumeScanning();
    });
  }

  void pickFromLibrary() => _takePhoto(
    ++_photoToken,
    (isCurrent) =>
        labelNotifier.pickImage(ImageSource.gallery, isCurrent: isCurrent),
  );

  /// System back with the sheet up: one level back inside it (the editor or
  /// the other nutrients to the page under them, a code being typed or a
  /// result to the camera). A save in flight is not interrupted.
  void stepBack() {
    if (saving) return;
    if (editing != null) return cancelEditing();
    if (others) return closeOthers();
    if (typing) return leaveTyping();
    resumeScanning();
  }

  /// Back to a live camera from any result or miss.
  void resumeScanning() {
    _photoToken++;
    setState(() {
      frozen = null;
      consentStopped = false;
      clearResult();
    });
    mode == ScanType.barcode
        ? barcodeNotifier.scanAgain()
        : labelNotifier.retake();
    resumeCamera();
  }
}
