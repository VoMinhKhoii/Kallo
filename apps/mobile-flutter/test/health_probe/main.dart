import 'dart:convert';
import 'dart:io';

import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter/semantics.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:kallo_mobile/app.dart';
import 'package:kallo_mobile/router.dart';
import 'package:kallo_mobile/services/auth/session_provider.dart';
import 'package:kallo_mobile/services/env/env.dart';
import 'package:kallo_mobile/shell/nav/nav_actions.dart';
import 'package:kallo_mobile/shell/regional/regional_country_store.dart';

import '../features/circle/circle_feed_test_support.dart';
import '../shell/poses/harness/fixture_api.dart';
import '../shell/poses/harness/fixtures.dart';
import '../shell/poses/harness/pose_overrides.dart';
import 'bridge.dart';

Future<Object?> _host(String method, String path, [Object? body]) async {
  final client = HttpClient()..connectionTimeout = const Duration(seconds: 10);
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
    return jsonDecode(await response.transform(utf8.decoder).join());
  } finally {
    client.close();
  }
}

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  SemanticsBinding.instance.ensureSemantics();
  final config = await _host('GET', '/config') as Map<String, dynamic>;
  if (config['mode'] == 'bridge') {
    runApp(
      BridgeProbe(
        api: config['api'] as int,
        expectedSteps: () async => (await _host('GET', '/aggregate'))! as int,
      ),
    );
    return;
  }
  await EasyLocalization.ensureInitialized();
  GoogleFonts.config.allowRuntimeFetching = false;

  final locale = config['locale'] as String;
  final fixtures = PoseFixtures(locale: locale);
  final fixed = fixtureApi(fixtures);
  final api = FakeApiClient((request) async {
    if (request.path.startsWith('/api/v1/health-sync/')) {
      return _host(request.method, request.path, request.body);
    }
    return fixed.handler(request);
  });
  final container = ProviderContainer(
    overrides: [
      ...poseOverrides(fixtures: fixtures, api: api, signedIn: true),
      savedCountryProvider.overrideWithValue(null),
    ],
  );
  await container.read(sessionProvider.future);
  final router = container.read(routerProvider);
  var opened = false;
  router.routerDelegate.addListener(() {
    if (opened ||
        router.routerDelegate.currentConfiguration.uri.path != '/dashboard') {
      return;
    }
    opened = true;
    pushOverShell(router, base: '/dashboard', path: '/settings');
  });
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
