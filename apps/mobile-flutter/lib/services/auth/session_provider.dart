import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import '../../models/http/api_error.dart';
import 'supabase_service.dart';

/// Builds the session stream from a gotrue auth-event stream.
///
/// Extracted from [sessionProvider] so the error-resilience contract below is
/// unit-testable without a live Supabase client.
///
/// **gotrue pushes auth failures onto `onAuthStateChange` as stream ERRORS**
/// (`GoTrueClient.notifyException`): a token-refresh network blip surfaces as
/// `AuthRetryableFetchException`, and an expired session on resume surfaces as
/// `AuthException('Session expired.')` right after gotrue signs the user out.
/// Those errors must never terminate this subscription — this stream is the
/// app's only source of signed-in state, so a dead stream leaves every screen
/// rendering "not signed in" until the process restarts, *including after a
/// successful re-sign-in*, because the new session event never arrives.
///
/// On an error we therefore stay subscribed and re-emit [currentSession], the
/// value gotrue updates synchronously, so the UI resyncs with what the client
/// actually holds instead of going dark.
///
/// Subscribing in `onListen` (rather than lazily, as `await for` did) also
/// closes a second hole: `onAuthStateChange` is a broadcast stream, so any
/// event fired before the subscription was attached was dropped outright.
Stream<Session?> buildSessionStream({
  required Stream<AuthState> events,
  required Session? Function() currentSession,
}) {
  final controller = StreamController<Session?>();
  StreamSubscription<AuthState>? subscription;

  controller
    ..onListen = () {
      // Seed with the session Supabase restored from secure storage on init, so
      // the very first frame already reflects signed-in/out without a flash.
      // This is the only guarantee the provider ever resolves: without it the
      // app would depend on gotrue's `BehaviorSubject` replaying an event, and
      // the router would hold the splash forever if it ever stopped.
      controller.add(currentSession());
      subscription = events.listen(
        (event) => controller.add(event.session),
        onError: (Object _, StackTrace __) => controller.add(currentSession()),
      );
    }
    ..onCancel = () => subscription?.cancel();

  return controller.stream;
}

/// The gotrue auth-event stream, behind a provider so the router (and its
/// tests) can reach it without touching [SupabaseService] directly. Production
/// value is exactly what [sessionProvider] subscribes to.
final authEventsProvider = Provider<Stream<AuthState>>(
  (ref) => SupabaseService.client.auth.onAuthStateChange,
);

/// Reads the AUTHORITATIVE session straight off the client — the value gotrue
/// updates synchronously, before the auth event fires. The router's redirect
/// reads this rather than [sessionProvider] (see `router.dart` for why), and
/// a widget test overrides it to fake a session without a live client.
final currentSessionReaderProvider = Provider<Session? Function()>(
  (ref) => () => SupabaseService.client.auth.currentSession,
);

/// Streams the current Supabase auth session.
///
/// Ported from the RN `SessionProvider` (`lib/session.tsx`): it seeds with the
/// already-restored session, then tracks `onAuthStateChange`. Riverpod's
/// `StreamProvider` gives us the same `{ session, loading }` shape the RN
/// consumers had — `AsyncLoading` ⇆ `loading`, `AsyncData(session)` ⇆ the
/// resolved value (which may be `null` when signed out).
final sessionProvider = StreamProvider<Session?>((ref) {
  return buildSessionStream(
    events: ref.watch(authEventsProvider),
    currentSession: ref.watch(currentSessionReaderProvider),
  );
});

/// Convenience: the resolved session or `null` while loading / signed out.
final currentSessionProvider = Provider<Session?>((ref) {
  return ref.watch(sessionProvider).valueOrNull;
});

/// The signed-in account's id, or `null` while signed out.
///
/// Key a cached per-user fetch on this. Its family args already carry the user
/// id, but the same user signing out and back in lands on the same entry — so
/// a 401 the expired session cached there was still served after the fresh
/// sign-in, and the dashboard opened on its error state until Retry was tapped.
/// Watching this rebuilds the entry on sign-out and again on sign-in.
///
/// Watch this, not [currentSessionProvider]: an hourly token refresh is a new
/// [Session] but the same account, and must not reload the screen.
final signedInUserIdProvider = Provider<String?>((ref) {
  return ref.watch(currentSessionProvider.select((s) => s?.user.id));
});

/// The guard a fetch for the signed-in user opens with: watches
/// [signedInUserIdProvider] and returns the account id, or throws a 401
/// [ApiError] without touching the network while signed out.
///
/// The watch alone rebuilds the entry on sign-out while the screen is still
/// subscribed (the router has not swapped it out yet), and the rebuild would
/// fire the request with no token.
String requireSignedIn(Ref<Object?> ref) {
  final userId = ref.watch(signedInUserIdProvider);
  if (userId != null) return userId;
  throw ApiError('NOT_AUTHENTICATED', 401, false, 'Not signed in');
}

/// [requireSignedIn] for an entry keyed on a user: also throws unless [userId]
/// is the account signed in right now, so a different account signing in on
/// the same device cannot fill the previous user's entry.
void requireSignedInAs(Ref<Object?> ref, String userId) {
  if (requireSignedIn(ref) == userId) return;
  throw ApiError('NOT_AUTHENTICATED', 401, false, 'Not signed in as $userId');
}

/// Imperative auth actions for the auth surface (email code / sign-out /
/// linked identities).
///
/// Email sign-in is code-only: [sendEmailCode] mails a 6-digit code (creating
/// the account if the address is new) and [verifyEmailCode] signs in with it.
/// The auth screens depend on this one injectable seam. Errors surface as
/// Supabase's [AuthException].
class AuthController {
  const AuthController(this._auth);

  final GoTrueClient _auth;

  /// Mail a sign-in code to [email]. [emailRedirectTo] carries the locale the
  /// email is written in (no link is sent); [captchaToken] is the Turnstile
  /// token our auth proxy checks. Throws [AuthException] on failure.
  Future<void> sendEmailCode({
    required String email,
    required String emailRedirectTo,
    String? captchaToken,
  }) {
    return _auth.signInWithOtp(
      email: email,
      shouldCreateUser: true,
      emailRedirectTo: emailRedirectTo,
      captchaToken: captchaToken,
    );
  }

  /// Sign in with the code mailed to [email]. Throws [AuthException] on a wrong
  /// or expired code (`otp_expired`).
  Future<AuthResponse> verifyEmailCode({
    required String email,
    required String code,
  }) {
    return _auth.verifyOTP(email: email, token: code, type: OtpType.email);
  }

  /// Password sign-in, kept only for the App Review demo account: a reviewer
  /// cannot read the code mailed to it. See [isAppReviewEmail].
  Future<AuthResponse> signInWithPassword({
    required String email,
    required String password,
  }) {
    return _auth.signInWithPassword(email: email, password: password);
  }

  /// Sign out, clearing the persisted session. Mirrors the RN `signOut` helper.
  Future<void> signOut() => _auth.signOut();

  /// The current user's linked identities (google / apple / email). Powers the
  /// "Sign-in methods" section in Settings → Account.
  Future<List<UserIdentity>> getUserIdentities() => _auth.getUserIdentities();

  Future<String?> fetchAccountId() async => (await _auth.getUser()).user?.id;

  /// Link an additional OAuth provider to the signed-in user. Uses the OAuth
  /// browser flow (there is no id-token link API) and returns through the
  /// `nham://auth-callback` deep link, where supabase_flutter completes the
  /// link. Requires `enable_manual_linking = true` on the project.
  Future<void> linkIdentity(
    OAuthProvider provider, {
    required String redirectTo,
  }) {
    return _auth.linkIdentity(
      provider,
      redirectTo: redirectTo,
      authScreenLaunchMode: LaunchMode.externalApplication,
    );
  }

  /// Remove a linked identity. The caller must keep at least one so the user
  /// isn't locked out.
  Future<void> unlinkIdentity(UserIdentity identity) =>
      _auth.unlinkIdentity(identity);
}

/// Singleton [AuthController] for the auth surface.
final authControllerProvider = Provider<AuthController>((ref) {
  return AuthController(SupabaseService.client.auth);
});
