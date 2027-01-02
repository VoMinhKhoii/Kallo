import 'dart:async';

import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:supabase_flutter/supabase_flutter.dart' show Session;

import 'services/analytics/analytics.dart';
import 'services/billing/entitlement_lifecycle_sync.dart';
import 'services/monitoring/monitoring.dart';
import 'services/billing/purchases_service.dart';
import 'services/auth/session_provider.dart';
import 'services/http/api_client.dart';
import 'features/circle/logic/circle_deep_links.dart';
import 'features/dashboard/data/dashboard_cache.dart';
import 'features/health/logic/health_sync_listener.dart';
import 'features/logging/data/logging_providers.dart';
import 'features/notifications/logic/push_registration.dart';
import 'features/today_widget/logic/today_widget_sync.dart';
import 'router.dart';
import 'shell/kallo_app_theme.dart';
import 'shell/launch/app_link.dart';
import 'shell/launch/launch_curtain.dart';
import 'shell/launch/route_settled.dart';
import 'shell/regional/regional_country_scope.dart';
import 'shell/window/column_slack.dart';
import 'theme/theme_controller.dart';
import 'features/notifications/logic/reminder_categories.dart';
import 'features/settings/logic/account_language.dart';

/// Root app widget — the mobile counterpart of web `app/[locale]/layout.tsx`.
///
/// Wires the Nham [ThemeData], the Riverpod-built [GoRouter], and
/// easy_localization's delegates/locale (EasyLocalization already wraps this
/// in `main()`, the equivalent of RN's `LocaleProvider`). The theme and the
/// status-bar style follow the phone's light or dark mode
/// (`theme/theme_controller.dart`).
class KalloApp extends ConsumerStatefulWidget {
  const KalloApp({super.key});

  @override
  ConsumerState<KalloApp> createState() => _NhamAppState();
}

class _NhamAppState extends ConsumerState<KalloApp>
    with WidgetsBindingObserver {
  bool _didSyncInitialSession = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    unawaited(ref.read(apiClientProvider).warmup());
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) {
      // Store changes can happen outside the app (renewal, cancellation,
      // billing recovery). Refresh at a bounded cadence and let the server
      // request RevenueCat recovery only when its projection is stale.
      _synchronizeEntitlements(ref.read(currentSessionProvider)?.user.id);
    }
  }

  @override
  Widget build(BuildContext context) {
    final router = ref.watch(routerProvider);
    final launchReady = ref.watch(launchReadyProvider);
    ref.watch(appLinkProvider);
    // Builds the theme controller — which starts it observing the phone's
    // brightness — and rebuilds `theme:` below from the palette it applied.
    ref.watch(kalloThemeProvider);

    // Tie PostHog + Sentry identity and the RevenueCat customer to the auth session:
    // identify / logIn on sign-in (email, Google, sign-up, restore). On
    // sign-out we deliberately keep the identified SDK customer instead of
    // creating an anonymous RevenueCat alias; the next authenticated UUID is
    // switched in through the serialized purchase service.
    ref.listen(sessionProvider, (prev, next) {
      final previousUserId = prev?.valueOrNull?.user.id;
      final nextUserId = next.valueOrNull?.user.id;
      _syncSession(
        ref,
        next.valueOrNull,
        previousUserId: previousUserId,
        hadPriorSession: prev?.valueOrNull != null,
      );
      if (previousUserId != nextUserId) {
        _synchronizeEntitlements(nextUserId);
      }
    });

    // Run once with the already-restored session so a launch with an existing
    // sign-in both configures RC with that Supabase uid and identifies
    // analytics on the first frame — the splash redirect reads
    // `auth.currentSession` synchronously, so we do too. `hadPriorSession`
    // is false here, so a signed-out launch never triggers a spurious reset.
    if (!_didSyncInitialSession) {
      _didSyncInitialSession = true;
      _syncSession(
        ref,
        ref.read(currentSessionProvider),
        previousUserId: null,
        hadPriorSession: false,
      );
      _synchronizeEntitlements(ref.read(currentSessionProvider)?.user.id);
    }

    // Wraps the app so a single invite-deep-link listener lives for the whole
    // session, routing `nham://invite/<slug>` (and https invite links) to the
    // in-app connect screen. [PushRegistrationListener] sits alongside it with
    // the same one-per-process contract, for APNs tokens and notification taps.
    // [AccountLanguageSync] keeps the app in the account's language, which
    // push text is written in.
    return PushRegistrationListener(
      child: AccountLanguageSync(
        child: CircleDeepLinkListener(
          child: MaterialApp.router(
            title: 'Kallo',
            debugShowCheckedModeBanner: false,
            theme: kalloAppTheme(),
            // Material colours switch in the same frame as the palette tokens;
            // a lerping theme left scaffolds a beat behind every card.
            themeAnimationDuration: Duration.zero,
            routerConfig: router,
            // Dynamic Type is respected, but capped: the feed's fixed-width
            // columns overflow past ~1.3x. The launch intro sits over the whole
            // app, above the router, so it plays once per process.
            builder:
                (context, child) => MediaQuery.withClampedTextScaling(
                  maxScaleFactor: 1.3,
                  child: RegionalCountryScope(
                    child: ColumnSlack(
                      // Below the localizations, so the widget's copy resolves
                      // to words rather than keys; writes the day for the
                      // home-screen widget and routes its tap.
                      child: TodayWidgetSync(
                        // Below the localizations, so the reminder buttons are
                        // registered with real titles (see
                        // [ReminderCategories]).
                        child: ReminderCategories(
                          child: HealthSyncListener(
                            child: LaunchCurtain(
                              ready: launchReady,
                              child: child!,
                            ),
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
            // easy_localization wiring (locale source of truth lives on the
            // EasyLocalization wrapper in main()).
            localizationsDelegates: context.localizationDelegates,
            supportedLocales: context.supportedLocales,
            locale: context.locale,
          ),
        ),
      ),
    );
  }

  void _synchronizeEntitlements(String? userId) {
    unawaited(ref.read(entitlementLifecycleSyncProvider).synchronize(userId));
  }
}

/// Reconcile analytics identity + the RevenueCat customer with the auth session.
/// Configure is idempotent (guarded inside the service), and account switches
/// are serialized with purchases/restores. Calls fail closed until a key is set.
void _syncSession(
  WidgetRef ref,
  Session? session, {
  required String? previousUserId,
  required bool hadPriorSession,
}) {
  final analytics = ref.read(analyticsProvider);
  final purchases = ref.read(purchasesServiceProvider);
  setMonitoringUser(session?.user.id);
  if (session != null) {
    analytics.identify(session.user.id);
    unawaited(
      purchases.identify(session.user.id).catchError((Object error) {
        // The paywall remains blocked because readyUserId was not set. A later
        // retry can recover without taking down the authenticated app shell.
      }),
    );
  } else {
    if (hadPriorSession) analytics.reset();
    // Onboarding now runs BEFORE sign-in (Phase C2) but creates no identity:
    // the answers sit in a local draft until `/save-plan` produces a session.
    // So there is still never an anonymous RevenueCat customer to log out to.
  }

  resetComposerStateForAccountChange(
    ref,
    previousUserId: previousUserId,
    nextUserId: session?.user.id,
  );

  // The day saved for a fast launch belongs to the account that left: a
  // shared phone must not keep (or show) it.
  if (previousUserId != null && previousUserId != session?.user.id) {
    unawaited(ref.read(dashboardCacheProvider).clear(previousUserId));
  }
}
