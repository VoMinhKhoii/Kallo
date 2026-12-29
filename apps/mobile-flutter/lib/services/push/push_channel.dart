import 'package:flutter/services.dart';

/// The one channel to native push (iOS `AppDelegate.swift`, `PushPlugin.kt`).
///
/// Kept as a constant so tests can mock it through the test binding without an
/// injection seam, the way the rest of the app mocks platform channels.
const MethodChannel kPushMethodChannel = MethodChannel('com.khoivo.nham/push');

/// A notification payload as it crosses the channel: the APNs `userInfo`, whose
/// values may be nested one level under `data`, or the FCM `data` map.
typedef PushPayload = Map<String, dynamic>;

/// Thin typed wrapper over [kPushMethodChannel].
///
/// The native side asks for authorization, hands back the device token (APNs hex
/// on iOS, an FCM token on Android) and forwards taps. Everything
/// above this class deals in Dart types only.
class PushChannel {
  const PushChannel([this.channel = kPushMethodChannel]);

  final MethodChannel channel;

  /// Install the native → Dart handlers. Safe to call more than once; the last
  /// caller wins, matching [MethodChannel.setMethodCallHandler].
  void listen({
    required void Function(String token) onToken,
    required void Function(String message) onTokenError,
    required void Function(PushPayload payload) onTap,
    void Function()? onDayClosed,
  }) {
    channel.setMethodCallHandler((call) async {
      switch (call.method) {
        case 'onToken':
          final token = call.arguments;
          if (token is String && token.isNotEmpty) onToken(token);
        case 'onTokenError':
          onTokenError(call.arguments?.toString() ?? 'unknown');
        case 'onTap':
          final payload = _asPayload(call.arguments);
          if (payload != null) onTap(payload);
        case 'onDayClosed':
          onDayClosed?.call();
      }
      return null;
    });
  }

  /// Request alert/badge/sound authorization and, on grant, fetch the token.
  /// The token itself arrives later through `onToken`. Shows the system prompt
  /// only while the user has never answered it; after that the OS returns the
  /// stored answer silently.
  Future<bool> requestPermission() async {
    final granted = await channel.invokeMethod<bool>('registerForPush');
    return granted ?? false;
  }

  /// Fetch the token only if notifications are ALREADY allowed. Never shows
  /// the prompt.
  Future<bool> registerIfAuthorized() async {
    final allowed = await channel.invokeMethod<bool>('registerIfAuthorized');
    return allowed ?? false;
  }

  Future<String?> permission() => channel.invokeMethod<String>('getPermission');

  Future<void> openSettings() => channel.invokeMethod<void>('openSettings');

  /// The device's IANA time zone (`Asia/Ho_Chi_Minh`) — the clock the server
  /// runs this user's meal reminders on.
  Future<String?> timeZone() => channel.invokeMethod<String>('getTimeZone');

  /// The days a reminder's lock-screen button closed since the last call
  /// (drained natively), so the app can refresh what it shows for them.
  Future<List<String>> takeClosedDays() async {
    final days = await channel.invokeMethod<List<Object?>>('takeClosedDays');
    return [
      for (final day in days ?? const <Object?>[])
        if (day is String) day,
    ];
  }

  /// Register the meal-reminder notification categories with their button
  /// [titles] in the app's language (keys `addToYesterday`, `logMeal`,
  /// `logMore`, `closeDay`), and the [apiBase] the background
  /// "close the day" button posts to.
  Future<void> setReminderCategories({
    required Map<String, String> titles,
    required String apiBase,
  }) => channel.invokeMethod<void>('setReminderCategories', {
    'titles': titles,
    'apiBase': apiBase,
  });

  /// The tap that cold-started the app, if any. Drained once, natively.
  Future<PushPayload?> initialTap() async {
    final payload = await channel.invokeMethod<Object?>('getInitialTap');
    return _asPayload(payload);
  }

  static PushPayload? _asPayload(Object? raw) {
    if (raw is! Map) return null;
    return raw.map((key, value) => MapEntry(key.toString(), value));
  }
}
