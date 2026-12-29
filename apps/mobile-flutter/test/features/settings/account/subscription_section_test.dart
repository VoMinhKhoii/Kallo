import 'dart:async';

import 'package:flutter/cupertino.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:kallo_mobile/features/settings/widgets/account/subscription_section.dart';
import 'package:kallo_mobile/services/billing/entitlements_provider.dart';
import 'package:kallo_mobile/services/http/api_client.dart';
import 'package:kallo_mobile/shared/widgets/list/list_row.dart';

import '../../../l10n_test_loader.dart';
import '../settings_test_support.dart';

class _EntitlementsApi extends ApiClient {
  final gets = <Completer<Map<String, dynamic>>>[];
  var posts = 0;

  @override
  Future<T> get<T>(String path) {
    final next = Completer<Map<String, dynamic>>();
    gets.add(next);
    return next.future.then((value) => value as T);
  }

  @override
  Future<T> post<T>(String path, [Object? body]) {
    posts += 1;
    throw StateError('no reconciliation expected');
  }
}

const _premium = <String, dynamic>{
  'tier': 'premium',
  'purchasesEnabled': true,
  'isLifetime': true,
  'willRenew': false,
  'source': 'test_store',
  'hasActiveSubscription': false,
  'features': {
    'ai_analysis': {'allowed': true, 'reason': 'entitled'},
  },
};

Future<void> _pump(WidgetTester tester, _EntitlementsApi api) async {
  await pumpSettingsPage(
    tester,
    const Scaffold(body: SingleChildScrollView(child: SubscriptionSection())),
    locale: const Locale('en'),
    overrides: [
      apiClientProvider.overrideWithValue(api),
      entitlementsUserIdProvider.overrideWithValue('user-1'),
    ],
  );
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpL10nBinding();

  testWidgets(
    'a failed lookup keeps the crown row and offers a tap to retry, not Free',
    (tester) async {
      final api = _EntitlementsApi();
      await _pump(tester, api);
      api.gets.single.completeError(StateError('offline'));
      await tester.pumpAndSettle();

      expect(find.text('Kallo Premium'), findsOneWidget);
      expect(find.text('Couldn’t load plan. Tap to retry.'), findsOneWidget);
      expect(_icon(tester, 'Kallo Premium'), LucideIcons.crown300);
      expect(find.text('Free plan'), findsNothing);
      expect(find.text('Loading…'), findsNothing);
      expect(find.text('Restore purchases'), findsOneWidget);
      expect(_icon(tester, 'Restore purchases'), LucideIcons.refreshCw300);
    },
  );

  testWidgets('retry re-reads once, shows busy, then the plan', (tester) async {
    final api = _EntitlementsApi();
    await _pump(tester, api);
    api.gets.single.completeError(StateError('offline'));
    await tester.pumpAndSettle();

    await tester.tap(find.text('Kallo Premium'));
    await tester.pump();
    expect(api.gets, hasLength(2));
    expect(find.byType(CupertinoActivityIndicator), findsOneWidget);
    expect(find.text('Checking subscription…'), findsOneWidget);
    expect(_icon(tester, 'Kallo Premium'), LucideIcons.crown300);

    await tester.tap(find.text('Kallo Premium'), warnIfMissed: false);
    await tester.pump();
    expect(api.gets, hasLength(2));

    api.gets.last.complete(_premium);
    await tester.pumpAndSettle();

    expect(find.text('Kallo Premium'), findsOneWidget);
    expect(find.text('Premium · lifetime'), findsOneWidget);
    expect(find.text('Couldn’t load plan. Tap to retry.'), findsNothing);
    expect(find.text('Restore purchases'), findsOneWidget);
    expect(api.posts, 0);
  });

  testWidgets('a failed retry keeps the recovery line', (tester) async {
    final api = _EntitlementsApi();
    await _pump(tester, api);
    api.gets.single.completeError(StateError('offline'));
    await tester.pumpAndSettle();

    await tester.tap(find.text('Kallo Premium'));
    await tester.pump();
    api.gets.last.completeError(StateError('still offline'));
    await tester.pumpAndSettle();

    expect(find.text('Couldn’t load plan. Tap to retry.'), findsOneWidget);
    expect(find.byType(CupertinoActivityIndicator), findsNothing);
    expect(api.posts, 0);
  });
}

IconData? _icon(WidgetTester tester, String label) {
  final row = find.ancestor(
    of: find.text(label),
    matching: find.byType(ListRow),
  );
  return tester.widget<ListRow>(row.first).icon;
}
