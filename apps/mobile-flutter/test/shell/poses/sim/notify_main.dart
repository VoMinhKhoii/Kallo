import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter/semantics.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:kallo_mobile/app.dart';
import 'package:url_launcher/url_launcher.dart';
import 'package:kallo_mobile/router.dart';
import 'package:kallo_mobile/services/auth/session_provider.dart';
import 'package:kallo_mobile/services/env/env.dart';
import 'package:kallo_mobile/shell/nav/nav_actions.dart';
import 'package:kallo_mobile/shell/regional/regional_country_store.dart';

import '../../../features/circle/circle_feed_test_support.dart';
import '../harness/fixture_api.dart';
import '../harness/fixtures.dart';
import '../harness/pose_overrides.dart';

class ProbeApi extends FakeApiClient {
  ProbeApi(super.handler);

  @override
  Future<T> put<T>(String path, [Object? body]) async =>
      await handler((method: 'PUT', path: path, body: body)) as T;
}

Future<String> _host(String method, String path, [Object? body]) async {
  final client = HttpClient()..connectionTimeout = const Duration(seconds: 5);
  try {
    final request = await client.openUrl(
      method,
      Uri.parse('${Env.apiBaseUrl}$path'),
    );
    if (body != null) {
      request.headers.contentType = ContentType.json;
      final bytes = utf8.encode(jsonEncode(body));
      request.contentLength = bytes.length;
      request.add(bytes);
    }
    final response = await request.close();
    return await response.transform(utf8.decoder).join();
  } finally {
    client.close();
  }
}

Future<void> _note(String line) async {
  try {
    await _host('POST', '/note', {'line': line});
  } catch (_) {}
}

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  SemanticsBinding.instance.ensureSemantics();
  final print = debugPrint;
  debugPrint = (message, {wrapWidth}) {
    print(message, wrapWidth: wrapWidth);
    if (message != null && message.contains('[push]')) {
      unawaited(_note('log $message'));
    }
  };
  await EasyLocalization.ensureInitialized();
  GoogleFonts.config.allowRuntimeFetching = false;

  final config =
      jsonDecode(await _host('GET', '/config')) as Map<String, dynamic>;
  final locale = config['locale'] as String;
  final route = config['route'] as String;
  final signedIn = config['signedIn'] as bool;
  var reminders = true;
  final fixtures = PoseFixtures(locale: locale);
  final fixed = fixtureApi(fixtures);
  final api = ProbeApi((request) async {
    final path = Uri.parse(request.path).path;
    if (request.method == 'GET') {
      if (path == '/api/v1/onboarding/profile') {
        return {
          ...fixtures.profile,
          'autoShareToCircle': false,
          'mealRemindersEnabled': reminders,
        };
      }
      return fixed.handler(request);
    }
    final body = request.body;
    final shown =
        path.endsWith('push-tokens') && body is Map
            ? {'platform': body['platform'], 'timeZone': body['timeZone']}
            : body;
    unawaited(_note('api ${request.method} $path ${jsonEncode(shown)}'));
    if (path == '/api/v1/profile/reminders' && body is Map) {
      reminders = body['mealReminders'] as bool;
      return <String, dynamic>{'mealReminders': reminders};
    }
    return <String, dynamic>{};
  });
  final container = ProviderContainer(
    overrides: [
      ...poseOverrides(fixtures: fixtures, api: api, signedIn: signedIn),
      savedCountryProvider.overrideWithValue(null),
    ],
  );
  await container.read(sessionProvider.future);
  final router = container.read(routerProvider);

  var opened = route == '/dashboard';
  void openRoute() {
    final at = router.routerDelegate.currentConfiguration.uri.path;
    unawaited(_note('route $at'));
    if (opened || at != '/dashboard') return;
    opened = true;
    pushOverShell(router, base: '/dashboard', path: route);
  }

  router.routerDelegate.addListener(openRoute);
  unawaited(_note('launch $route $locale signedIn=$signedIn'));

  final link = config['link'] as String?;
  if (link != null) {
    Timer(const Duration(seconds: 6), () async {
      final opened = await launchUrl(Uri.parse(link));
      await _note('link $link opened=$opened');
    });
  }

  runApp(
    UncontrolledProviderScope(
      container: container,
      child: EasyLocalization(
        supportedLocales: const [Locale('en'), Locale('vi')],
        startLocale: Locale(locale),
        fallbackLocale: const Locale('en'),
        saveLocale: false,
        path: 'assets/l10n',
        child: const KalloApp(),
      ),
    ),
  );
}
