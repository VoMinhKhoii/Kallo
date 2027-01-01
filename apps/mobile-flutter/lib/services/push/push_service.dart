import 'dart:async';
import 'dart:io';

import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:path_provider/path_provider.dart';

import '../env/env.dart';
import '../http/api_client.dart';
import 'push_channel.dart';

/// The shortest gap between two foreground check-ins. The reminder gates read
/// "opened in the last 45 minutes", so five minutes of slack is plenty and
/// keeps flipping between apps from posting on every switch.
const Duration kCheckInInterval = Duration(minutes: 5);

enum PushPermission { granted, canAsk, blocked }

/// Owns the push device token for the signed-in session.
///
/// Contract:
///   • [registerForPush] on sign-in AND on app start while signed in — never
///     shows the permission prompt: a device that already allowed
///     notifications registers silently, posting the token once it arrives (and
///     re-posting an already-cached one straight away, so a second sign-in in
///     the same process claims the token without waiting for the OS).
///   • [askPermission] and [allowNotifications] show the prompt
///     (docs/NOTIFICATIONS.md → "Permission").
///   • [checkIn] on every return to the foreground: re-posts the token, which
///     refreshes the server's "last opened" and the device's time zone.
///   • The OS may rotate the token at any time; every `onToken` re-posts.
///   • [unregister] on sign-out — must run BEFORE the Supabase session is torn
///     down, since the DELETE rides the same Bearer token as every other call.
///
/// Nothing here is allowed to break auth: every network and channel call is
/// caught and logged. Push is a nice-to-have; sign-in is not.
class PushService {
  PushService(
    this._api, {
    PushChannel channel = const PushChannel(),
    bool enabled = !Env.isBeta,
    Future<Directory> Function()? directory,
  }) : _channel = channel,
       _enabled = enabled,
       _directory = directory ?? getApplicationSupportDirectory;

  final ApiClient _api;
  final PushChannel _channel;
  final bool _enabled;
  final Future<Directory> Function() _directory;

  String? _token;
  bool _listening = false;

  /// Registration is only allowed between sign-in and sign-out. The OS can hand
  /// over a token at any moment, so a POST must be refused (not just delayed)
  /// once sign-out has begun.
  bool _active = false;

  bool offerIsOpen = false;

  /// The registration currently on the wire, if any — sign-out awaits it so a
  /// slow POST cannot land after the DELETE and resurrect the token.
  Future<void>? _inflight;

  final _tokensToRelease = <String>{};

  /// When the server last accepted a registration — [checkIn] spaces its
  /// re-posts by [kCheckInInterval] from this.
  DateTime? _lastPostedAt;

  /// The prompt is asked for at most once per process; iOS itself only ever
  /// shows it once, so a second ask would only be a wasted channel call.
  bool _askedPermission = false;

  /// A reminder's lock-screen button closed a day while the app runs; the
  /// listener then refreshes what it shows ([takeClosedDays] has the days).
  void Function()? onDayClosed;

  PushPayload? _bufferedTap;
  void Function(PushPayload payload)? _onTap;

  /// The last device token the OS handed over, or null before registration.
  @visibleForTesting
  String? get token => _token;

  /// Route handler for notification taps. Set by the registration listener; a
  /// tap that lands before it is set is buffered and replayed here.
  set onTap(void Function(PushPayload payload)? handler) {
    _onTap = handler;
    final buffered = _bufferedTap;
    if (handler != null && buffered != null) {
      _bufferedTap = null;
      handler(buffered);
    }
  }

  /// Start the session's registration: listen to the native bridge and, if
  /// notifications are already allowed, fetch the token. Never prompts.
  Future<void> registerForPush() async {
    if (!_enabled) return;
    _active = true;
    try {
      if (!_listening) {
        _channel.listen(
          onToken: _handleToken,
          onTokenError: _handleTokenError,
          onTap: _handleTap,
          onDayClosed: () => onDayClosed?.call(),
        );
        _listening = true;
      }
      final cached = _token;
      if (cached != null) unawaited(_postToken(cached));
      await _channel.registerIfAuthorized();
    } catch (error) {
      debugPrint('[push] registration failed: $error');
    }
  }

  Future<PushPermission?> permission() async {
    try {
      final name = await _channel.permission();
      return PushPermission.values.asNameMap()[name];
    } catch (error) {
      debugPrint('[push] permission lookup failed: $error');
      return null;
    }
  }

  Future<bool> takeFirstOpenOffer({required bool Function() stillShown}) async {
    if (!_enabled) return false;
    if (await permission() != PushPermission.canAsk) return false;
    try {
      final offered = File('${(await _directory()).path}/push_offered');
      if (_askedPermission || !stillShown() || offered.existsSync()) {
        return false;
      }
      offered.createSync(recursive: true);
      return true;
    } catch (error) {
      debugPrint('[push] first-open offer failed: $error');
      return false;
    }
  }

  Future<bool> allowNotifications() async {
    if (!_active) return false;
    try {
      switch (await permission()) {
        case PushPermission.canAsk:
          return await _channel.requestPermission();
        case PushPermission.blocked:
          await _channel.openSettings();
          return false;
        case PushPermission.granted || null:
          return true;
      }
    } catch (error) {
      debugPrint('[push] turning notifications on failed: $error');
      return false;
    }
  }

  /// Show the notification prompt. A no-op once asked in this process, while
  /// Kallo's own offer is open, and while signed out.
  Future<void> askPermission() async {
    if (!_active || _askedPermission || offerIsOpen) return;
    _askedPermission = true;
    try {
      final granted = await _channel.requestPermission();
      if (!granted) debugPrint('[push] notification authorization denied');
    } catch (error) {
      debugPrint('[push] permission request failed: $error');
    }
  }

  /// The app came back to the foreground: re-post the registration, which is
  /// the server's "opened Kallo" signal and carries the current time zone.
  /// Spaced by [kCheckInInterval]. Without a token it registers, because
  /// notifications may have just been allowed in the phone's settings.
  Future<void> checkIn({DateTime? now}) async {
    if (!_active) return;
    final token = _token;
    if (token == null) return registerForPush();
    final last = _lastPostedAt;
    final at = now ?? DateTime.now();
    if (last != null && at.difference(last) < kCheckInInterval) return;
    await _postToken(token);
  }

  /// Days closed from the lock screen since the last call. Never throws.
  Future<List<String>> takeClosedDays() async {
    try {
      return await _channel.takeClosedDays();
    } catch (_) {
      return const [];
    }
  }

  /// Register the reminder categories with titles in the app's language.
  Future<void> setReminderCategories({
    required Map<String, String> titles,
    required String apiBase,
  }) async {
    try {
      await _channel.setReminderCategories(titles: titles, apiBase: apiBase);
    } catch (error) {
      debugPrint('[push] reminder categories failed: $error');
    }
  }

  /// Release the device token for the CURRENT session. Never throws.
  ///
  /// Order matters: stop accepting registrations, let the one already on the
  /// wire finish, and only then DELETE — the route is an upsert, so a POST
  /// completing after the DELETE would re-register the signed-out account.
  Future<void> unregister() async {
    _active = false;
    final pending = _inflight;
    if (pending != null) await pending;
    final tokens = _tokensToRelease.toList();
    _tokensToRelease.clear();
    await Future.wait(tokens.map(_releaseToken));
  }

  Future<void> _releaseToken(String token) async {
    try {
      await _deleteToken(token).timeout(const Duration(seconds: 3));
    } catch (error) {
      _tokensToRelease.add(token);
      debugPrint('[push] token release failed: $error');
    }
  }

  Future<void> _deleteToken(String token) async {
    try {
      await _api.delete<dynamic>(kPushTokensPath, {'token': token});
    } finally {
      if (_active && _token == token) unawaited(_postToken(token));
    }
  }

  /// The cold-start tap, if the app was launched by one.
  Future<void> deliverInitialTap() async {
    try {
      final payload = await _channel.initialTap();
      if (payload != null) _handleTap(payload);
    } catch (error) {
      debugPrint('[push] initial tap lookup failed: $error');
    }
  }

  void _handleToken(String token) {
    _token = token;
    unawaited(_postToken(token));
  }

  void _handleTokenError(String message) {
    debugPrint('[push] registration error: $message');
  }

  void _handleTap(PushPayload payload) {
    final handler = _onTap;
    if (handler == null) {
      _bufferedTap = payload;
      return;
    }
    handler(payload);
  }

  /// Queue a registration behind the one already on the wire, so [_inflight] is
  /// always the tail of the chain and awaiting it covers every earlier POST.
  Future<void> _postToken(String token) async {
    final request = (_inflight ?? Future<void>.value()).then(
      (_) => _sendToken(token),
    );
    _inflight = request;
    try {
      await request;
    } finally {
      if (identical(_inflight, request)) _inflight = null;
    }
  }

  /// Read fresh on every post (a phone that crossed a border reports its new
  /// zone on the next check-in). A failed read sends no zone, never no post.
  Future<String?> _timeZone() async {
    try {
      final zone = await _channel.timeZone();
      return zone == null || zone.isEmpty ? null : zone;
    } catch (_) {
      return null;
    }
  }

  /// Registration is refused when it *starts*, not when it is queued — a POST
  /// stuck behind a slow one must not land for an account that signed out
  /// while it waited.
  Future<void> _sendToken(String token) async {
    if (!_active) return;
    try {
      final timeZone = await _timeZone();
      _tokensToRelease.add(token);
      await _api.post<dynamic>(kPushTokensPath, {
        'token': token,
        'platform':
            defaultTargetPlatform == TargetPlatform.android ? 'android' : 'ios',
        if (timeZone != null) 'timeZone': timeZone,
      });
      _lastPostedAt = DateTime.now();
    } catch (error) {
      debugPrint('[push] token registration failed: $error');
    }
  }
}

/// Singleton [PushService] — one token owner for the whole process.
final pushServiceProvider = Provider<PushService>((ref) {
  return PushService(ref.watch(apiClientProvider));
});

final pushPermissionProvider = FutureProvider.autoDispose<PushPermission?>(
  (ref) => ref.watch(pushServiceProvider).permission(),
);
