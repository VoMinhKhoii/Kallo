/// Riverpod state for the barcode-scanning sheet: scan (or type) a barcode →
/// `GET /api/v1/barcode/search` → quantity step → `POST /api/v1/barcode/log`
/// (stage + confirm in one server-side call — no pending card).
library;

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../services/billing/feature_lock.dart';
import '../../../services/http/api_client.dart';
import '../../../models/nutrition/barcode_product.dart';
import 'logging_keys.dart';
import 'logging_providers.dart';
import '../../../models/http/api_error.dart';
import '../../../services/push/ask_after_save.dart';

/// Where the sheet is in the scan → search → quantity → save flow.
enum BarcodeFlowPhase { scanning, searching, product, saving }

class BarcodeFlowState {
  final BarcodeFlowPhase phase;
  final BarcodeProduct? product;

  /// l10n key for the current error (`logging.barcode.error.*`), shown as an
  /// inline card in place of the camera/manual input. Null when no error.
  final String? errorKey;

  /// The last barcode we searched — kept for the error card's context line.
  final String? lastBarcode;

  const BarcodeFlowState({
    this.phase = BarcodeFlowPhase.scanning,
    this.product,
    this.errorKey,
    this.lastBarcode,
  });

  BarcodeFlowState copyWith({
    BarcodeFlowPhase? phase,
    BarcodeProduct? Function()? product,
    String? Function()? errorKey,
    String? lastBarcode,
  }) => BarcodeFlowState(
    phase: phase ?? this.phase,
    product: product != null ? product() : this.product,
    errorKey: errorKey != null ? errorKey() : this.errorKey,
    lastBarcode: lastBarcode ?? this.lastBarcode,
  );

  bool get isNotFound => errorKey == 'logging.barcode.error.notFound';

  bool get isTransient => errorKey == 'logging.barcode.error.serverError';
}

/// Map an [ApiError] from the barcode endpoints onto a stable l10n key. The
/// server returns locale-agnostic codes; copy is resolved client-side so it
/// honors the app locale.
String _errorKeyFor(Object error) {
  if (error is ApiError) {
    switch (error.code) {
      // Mirrored from the label controller — kept in sync with it. Lowercase:
      // the gate's code comes from the shared app-error catalog.
      case kFeatureLockedCode:
        return 'logging.barcode.error.featureLocked';
      case 'BARCODE_NOT_FOUND':
        return 'logging.barcode.error.notFound';
      case 'BARCODE_NOT_CACHED':
        return 'logging.barcode.error.notCached';
      case 'VALIDATION_FAILED':
        return 'logging.barcode.error.invalidInput';
    }
  }
  return 'logging.barcode.error.serverError';
}

/// One barcode-sheet session: search + log, with single-flight guards so a
/// burst of decode callbacks (or double taps) can't double-search or
/// double-log.
class BarcodeFlowController extends AutoDisposeNotifier<BarcodeFlowState> {
  @override
  BarcodeFlowState build() => const BarcodeFlowState();

  int _lookup = 0;

  /// Look up a scanned or typed barcode. Non-digits are stripped client-side
  /// (EAN/UPC decoders and keyboards both occasionally sneak separators in);
  /// an empty result surfaces as invalid input without a round trip.
  ///
  /// A code whose failure is still on screen is dropped: it is
  /// [BarcodeFlowState.lastBarcode] with an [BarcodeFlowState.errorKey] still
  /// set, so a re-scan of it is the SAME miss, not a new one.
  /// `DetectionSpeed.noDuplicates` is a no-op on iOS and the sheet re-arms its
  /// own decode guard every time the phase returns to `scanning` — which the
  /// catch block below does on every failure — so pointing at one unknown
  /// package would otherwise search it forever. [force] is the deliberate
  /// retry: the user typed (or re-typed) this code and pressed look up.
  Future<void> search(String rawBarcode, {bool force = false}) async {
    if (state.phase == BarcodeFlowPhase.searching ||
        state.phase == BarcodeFlowPhase.saving) {
      return;
    }

    final code = rawBarcode.replaceAll(RegExp(r'\D'), '');
    if (code.isEmpty) {
      state = state.copyWith(
        errorKey: () => 'logging.barcode.error.invalidInput',
      );
      return;
    }

    // The camera is still pointed at the package we just failed on. Re-running
    // the same lookup would only redraw the same miss.
    if (!force && code == state.lastBarcode && state.errorKey != null) {
      return;
    }

    final api = ref.read(apiClientProvider);
    final lookup = ++_lookup;
    state = state.copyWith(
      phase: BarcodeFlowPhase.searching,
      errorKey: () => null,
      lastBarcode: code,
    );
    try {
      final json = await api.get<Map<String, dynamic>>(
        '/api/v1/barcode/search?code=${Uri.encodeQueryComponent(code)}',
      );
      final product = BarcodeProduct.fromJson(
        (json['product'] as Map<String, dynamic>?) ?? const {},
      );
      if (lookup != _lookup) return;
      state = state.copyWith(
        phase: BarcodeFlowPhase.product,
        product: () => product,
      );
    } catch (error) {
      // Back to the scanner phase with the miss reported inside the frame.
      // The error key left standing on this code is what blocks the live
      // camera from re-searching it on the very next frame — resumable via
      // scanAgain() or a forced manual submit.
      if (lookup != _lookup) return;
      state = state.copyWith(
        phase: BarcodeFlowPhase.scanning,
        errorKey: () => _errorKeyFor(error),
      );
    }
  }

  /// Stage + confirm the current product at [grams] in one call. Returns true
  /// on success (the sheet pops and toasts). A failure keeps the quantity step
  /// and its chosen amount, with the error inline — except `not_cached`, which
  /// only a fresh search can repair and so routes back to the scanner.
  ///
  /// [mealId] is the result's own, kept across its retries ([isMealAlreadySaved]).
  Future<bool> logMeal({
    required String userId,
    required String date,
    required double grams,
    required String mealId,
  }) async {
    final product = state.product;
    if (product == null || state.phase == BarcodeFlowPhase.saving) return false;

    final api = ref.read(apiClientProvider);
    state = state.copyWith(
      phase: BarcodeFlowPhase.saving,
      errorKey: () => null,
    );
    try {
      await api.post<Map<String, dynamic>>('/api/v1/barcode/log', {
        'barcode': product.barcode,
        'grams': grams,
        'mealId': mealId,
        'loggedDate': date,
        'timezoneOffset': timezoneOffsetMinutes(),
      });
    } catch (error) {
      if (!isMealAlreadySaved(error)) return _failLog(error);
    }
    // The meal COMMITTED the moment the POST returned, so nothing below may
    // turn a saved meal into a failed save — [settleAfterMealWrite] sits
    // outside the try that owns the return value and never throws.
    askForNotificationsAfterSave(ref.read);
    await settleAfterMealWrite(
      ref.read,
      ref.invalidate,
      userId: userId,
      date: date,
      // The day is refreshed by the helper; re-invalidating it here would throw
      // that result away and put the refetch back after the pin.
      also:
          () => invalidateMealSurfaces(
            ref.invalidate,
            userId,
            date,
            includeDay: false,
          ),
    );
    return true;
  }

  /// A failed log. A purged cache row (not_cached) can only be repaired by
  /// re-searching, so it sends the user back to the scanner; anything else
  /// keeps the result and its amount, the error beside it, so a transient
  /// failure is one tap away from a retry.
  bool _failLog(Object error) {
    final key = _errorKeyFor(error);
    state = state.copyWith(
      phase:
          key == 'logging.barcode.error.notCached'
              ? BarcodeFlowPhase.scanning
              : BarcodeFlowPhase.product,
      errorKey: () => key,
    );
    return false;
  }

  /// Resume scanning after an error or from the quantity step's back link.
  void scanAgain() {
    _lookup++;
    state = state.copyWith(
      phase: BarcodeFlowPhase.scanning,
      product: () => null,
      errorKey: () => null,
    );
  }
}

final barcodeFlowProvider =
    AutoDisposeNotifierProvider<BarcodeFlowController, BarcodeFlowState>(
      BarcodeFlowController.new,
    );
