/// Typed HTTP client for the Nham REST + SSE surface.
///
/// Port of web `lib/api/client-fetch.ts`. Preserves:
///   - base URL resolution (`Env.apiBaseUrl`),
///   - the auth header derived from the Supabase session access token, with
///     one refresh-and-resend on a 401 ([ApiAuth]),
///   - the server error envelope `{ error: { code, status, retryable, message } }`,
///   - `Retry-After` parsing (numeric seconds OR HTTP-date),
///   - 204 No Content handling,
///   - the cold-start warmup ping to `/api/healthz`,
///   - the SSE endpoint `POST /api/analyze-meal` (named-event stream parsing).
library;

import 'dart:async';
import 'dart:convert';
import 'dart:typed_data';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:http/http.dart' as http;
import 'package:http_parser/http_parser.dart' show MediaType;
import 'package:supabase_flutter/supabase_flutter.dart' show Session;

import '../../models/http/api_error.dart';
import '../../models/http/stream_analyze_input.dart';
import '../../models/logging/streaming.dart';
import '../../models/nutrition_label.dart';
import '../env/env.dart';
import 'api_auth.dart';

part 'api_client_uploads.dart';

const kPushTokensPath = '/api/v1/notifications/push-tokens';

/// Parse a `Retry-After` header: numeric seconds first, else HTTP-date delta.
/// Returns `null` when absent/unparseable. Mirrors `parseRetryAfter` in RN.
double? _parseRetryAfter(String? header) {
  if (header == null) return null;
  final seconds = double.tryParse(header);
  if (seconds != null && seconds.isFinite) return seconds;
  final parsed = DateTime.tryParse(header);
  if (parsed == null) return null;
  final deltaSeconds =
      parsed.difference(DateTime.now()).inMilliseconds / 1000.0;
  return deltaSeconds.isFinite && deltaSeconds > 0 ? deltaSeconds : null;
}

String? _errorReason(String body) {
  try {
    final err = (jsonDecode(body) as Map<String, dynamic>)['error'];
    final reason = err is Map<String, dynamic> ? err['reason'] : null;
    return reason is String ? reason : null;
  } catch (_) {
    return null;
  }
}

ApiError _toApiError(http.Response res) {
  final retryAfterSeconds = _parseRetryAfter(res.headers['retry-after']);
  try {
    final body = jsonDecode(res.body) as Map<String, dynamic>;
    final err = body['error'] as Map<String, dynamic>?;
    return ApiError(
      err?['code'] is String ? err!['code'] as String : 'UNKNOWN',
      err?['status'] is int ? err!['status'] as int : res.statusCode,
      err?['retryable'] is bool ? err!['retryable'] as bool : false,
      err?['message'] is String
          ? err!['message'] as String
          : 'HTTP ${res.statusCode}',
      retryAfterSeconds,
      err?['memberId'] is String ? err!['memberId'] as String : null,
    );
  } catch (_) {
    return ApiError(
      'UNKNOWN',
      res.statusCode,
      false,
      'HTTP ${res.statusCode}',
      retryAfterSeconds,
    );
  }
}

class ApiClient {
  ApiClient({http.Client? httpClient, ApiAuth? auth})
    : _http = httpClient ?? http.Client(),
      _auth = auth ?? ApiAuth(),
      _baseUrl = Env.apiBaseUrl;

  final http.Client _http;
  final ApiAuth _auth;
  final String _baseUrl;

  /// Sends the request [build] makes from the bearer header (empty when
  /// signed out). Every route is behind this, JSON, uploads and the SSE
  /// stream alike. A 401 asks [ApiAuth.recover] once: given a new token, the
  /// request is built again and resent (our API answers 401 before it does
  /// any work, so a resend is safe for a POST too); otherwise the 401 is
  /// returned for the caller to surface. No second recovery, so no loop.
  Future<http.StreamedResponse> _send(
    http.BaseRequest Function(Map<String, String> authHeader) build, {
    bool refreshAhead = true,
  }) async {
    final session = await _auth.session(refreshAhead: refreshAhead);
    final res = await _http.send(build(_bearer(session)));
    if (res.statusCode != 401 || !await _auth.recover(session)) return res;
    // Checked here, after every wait, not only inside [ApiAuth.recover]: an
    // account switched during the refresh must never receive this request.
    final retry = await _auth.session();
    if (retry == null || retry.user.id != session?.user.id) return res;
    await res.stream.drain<void>();
    return _http.send(build(_bearer(retry)));
  }

  Map<String, String> _bearer(Session? session) =>
      session == null ? {} : {'Authorization': 'Bearer ${session.accessToken}'};

  Future<T> _request<T>(
    String method,
    String path, [
    Object? body,
    Future<void>? abort,
  ]) async {
    final uri = Uri.parse('$_baseUrl$path');
    final releasingPushToken = method == 'DELETE' && path == kPushTokensPath;
    final streamed = await _send((authHeader) {
      final req =
          abort == null
              ? http.Request(method, uri)
              : http.AbortableRequest(method, uri, abortTrigger: abort);
      req.headers.addAll(authHeader);
      if (body != null) {
        req.headers['Content-Type'] = 'application/json';
        req.body = jsonEncode(body);
      }
      return req;
    }, refreshAhead: !releasingPushToken);
    final res = await http.Response.fromStream(streamed);

    if (res.statusCode < 200 || res.statusCode >= 300) {
      throw _toApiError(res);
    }
    if (res.statusCode == 204) {
      return null as T;
    }
    return jsonDecode(res.body) as T;
  }

  /// GET — decodes JSON into [T].
  Future<T> get<T>(String path) => _request<T>('GET', path);

  /// POST — defaults to an empty object body, matching `apiPost`.
  Future<T> post<T>(String path, [Object? body]) =>
      _request<T>('POST', path, body ?? const <String, dynamic>{});

  Future<T> postCancellable<T>(
    String path,
    Object body, {
    required Future<void> abort,
  }) => _request<T>('POST', path, body, abort);

  /// PATCH — defaults to an empty object body, matching POST and PUT.
  Future<T> patch<T>(String path, [Object? body]) =>
      _request<T>('PATCH', path, body ?? const <String, dynamic>{});

  /// PUT — defaults to an empty object body, matching `apiPut`.
  Future<T> put<T>(String path, [Object? body]) =>
      _request<T>('PUT', path, body ?? const <String, dynamic>{});

  /// DELETE — optionally with a JSON body (e.g. `friends/remove` takes
  /// `{ targetUserId }`).
  Future<T> delete<T>(String path, [Object? body]) =>
      _request<T>('DELETE', path, body);

  /// Permanently delete the signed-in user's account and all their data
  /// (`DELETE /api/v1/account`). The server removes the Supabase auth user,
  /// which cascades to every app row. There is no undo.
  Future<void> deleteAccount() => delete<dynamic>('/api/v1/account');

  /// Hand the server the authorization code from a native Sign in with Apple
  /// (`POST /api/v1/auth/apple/token`) so deleting the account can revoke the
  /// Apple authorization. Must be called while signed in — the server checks
  /// the code belongs to the caller's own Apple identity.
  Future<void> linkAppleAuthorizationCode(String authorizationCode) =>
      post<dynamic>('/api/v1/auth/apple/token', {
        'authorizationCode': authorizationCode,
      });

  /// Fetch a complete JSON snapshot of the user's data
  /// (`GET /api/v1/account`): profile, meals (with items), weights, Circle,
  /// chats, notifications, feedback, billing and app activity. Treated as
  /// opaque JSON — the server only ever adds keys (see `formatVersion`).
  Future<Map<String, dynamic>> exportMyData() =>
      get<Map<String, dynamic>>('/api/v1/account');

  /// A short-lived signed URL for one of the user's own kept label photos
  /// (`GET /api/v1/nutrition-label/images/{imageId}`), where [imageId] is the
  /// `labelImageId` a scan returned. Someone else's id is a 404 [ApiError].
  /// No screen calls this yet; it is the seam a label-photo viewer will use.
  Future<LabelImageUrl> labelImageUrl(String imageId) async =>
      LabelImageUrl.fromJson(
        await get<Map<String, dynamic>>(
          '/api/v1/nutrition-label/images/${Uri.encodeComponent(imageId)}',
        ),
      );

  /// Submit in-app feedback (`POST /api/v1/feedback`). Returns the new row id.
  /// [screenshotPath] comes from [uploadFeedbackScreenshot] when the user
  /// attached an image.
  Future<String> submitFeedback({
    required String reportId,
    required String type,
    required String message,
    String? screenshotPath,
    String? appVersion,
    String? platform,
    String? locale,
    String? route,
  }) async {
    final res = await post<Map<String, dynamic>>('/api/v1/feedback', {
      'reportId': reportId,
      'type': type,
      'message': message,
      if (screenshotPath != null) 'screenshotPath': screenshotPath,
      if (appVersion != null) 'appVersion': appVersion,
      if (platform != null) 'platform': platform,
      if (locale != null) 'locale': locale,
      if (route != null) 'route': route,
    });
    return res['id'] as String;
  }

  /// Fire-and-forget ping to wake a scale-to-zero backend on launch. Failures
  /// are swallowed (offline / unreachable is fine). Mirrors `warmupApi()`.
  Future<void> warmup() async {
    try {
      await _http.get(Uri.parse('$_baseUrl/api/healthz'));
    } catch (_) {
      // Best-effort warmup — ignore failures.
    }
  }

  /// Open the meal-analysis SSE stream (`POST /api/analyze-meal`).
  ///
  /// Yields parsed [StreamEvent]s as the server emits NAMED SSE frames
  /// (`stage`, `item_name`, `item_macros`, `result`, `cheat_estimate`,
  /// `analysis_complete`, `error`). The stream completes after a terminal frame
  /// (`analysis_complete`, `error`), when the transport closes, or on a
  /// transport error (surfaced as a [StreamErrorEvent]).
  ///
  /// Cancel by cancelling the returned subscription — the underlying request is
  /// aborted (no auto-reconnect, matching `pollingInterval: 0` in RN).
  Stream<StreamEvent> analyzeMeal(StreamAnalyzeInput input) async* {
    final uri = Uri.parse('$_baseUrl/api/analyze-meal');
    http.StreamedResponse streamed;
    try {
      streamed = await _send(
        (authHeader) =>
            http.Request('POST', uri)
              ..headers.addAll(authHeader)
              ..headers['Content-Type'] = 'application/json'
              ..headers['Accept'] = 'text/event-stream'
              ..body = jsonEncode(input.toJson()),
      );
    } catch (_) {
      yield const StreamErrorEvent(
        code: 'CONNECTION_ERROR',
        message: 'Connection lost',
        retryable: true,
      );
      return;
    }

    if (streamed.statusCode < 200 || streamed.statusCode >= 300) {
      // Drain + surface as a terminal error, mirroring the RN `error` branch.
      // The HTTP status rides along so a `402 Payment Required` (feature locked
      // — post Phase E) can route the consumer to the paywall.
      final res = await http.Response.fromStream(streamed);
      final apiErr = _toApiError(res);
      yield StreamErrorEvent(
        code: apiErr.code,
        message: apiErr.message,
        retryable: apiErr.retryable,
        status: res.statusCode,
        reason: _errorReason(res.body),
      );
      return;
    }

    // SSE frame parser: events are separated by a blank line; within a frame we
    // track `event:` (named type) and accumulate `data:` lines.
    final lines = streamed.stream
        .transform(utf8.decoder)
        .transform(const LineSplitter());

    String? eventName;
    final dataBuffer = StringBuffer();

    StreamEvent? flush() {
      if (dataBuffer.isEmpty) {
        eventName = null;
        return null;
      }
      final raw = dataBuffer.toString();
      dataBuffer.clear();
      final name = eventName;
      eventName = null;
      try {
        final json = jsonDecode(raw) as Map<String, dynamic>;
        // The server payload carries its own `type`; fall back to the SSE
        // event name when absent so we still route correctly.
        if (json['type'] == null && name != null) {
          json['type'] = name;
        }
        return StreamEvent.fromJson(json);
      } catch (_) {
        // A malformed frame or an event type this client doesn't know about is
        // skipped deliberately — never crash the stream. Known terminals
        // (analysis_complete / error) all parse above, so this only drops
        // frames the reducer has no use for (e.g. the server's precise-mode
        // `clarify` ask-back, which this client does not implement). The server
        // closes the socket right after such a frame, so the controller's
        // onDone settles the run as a retryable failure.
        return null;
      }
    }

    await for (final line in lines) {
      if (line.isEmpty) {
        final event = flush();
        if (event != null) {
          yield event;
          // Terminal frames end the stream — the rule lives on the event itself
          // (`StreamEvent.isTerminal`) so this generator and the stream
          // controller can never enumerate it differently.
          if (event.isTerminal) {
            return;
          }
        }
        continue;
      }
      if (line.startsWith(':')) continue; // comment / heartbeat
      if (line.startsWith('event:')) {
        eventName = line.substring(6).trim();
      } else if (line.startsWith('data:')) {
        final chunk = line.substring(5);
        // SSE spec strips one leading space after the colon.
        dataBuffer.write(chunk.startsWith(' ') ? chunk.substring(1) : chunk);
      }
    }

    // Stream ended without a blank-line terminator — flush any trailing frame.
    final tail = flush();
    if (tail != null) yield tail;
  }

  void close() {
    _auth.close();
    _http.close();
  }
}

/// Singleton [ApiClient]. Other surfaces read `ref.read(apiClientProvider)`.
final apiClientProvider = Provider<ApiClient>((ref) {
  final client = ApiClient();
  ref.onDispose(client.close);
  return client;
});
