import 'dart:async';

import 'package:flutter/cupertino.dart' show CupertinoActivityIndicator;
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import 'package:kallo_mobile/features/settings/screens/account_section.dart';
import 'package:kallo_mobile/services/auth/session_provider.dart';
import 'package:kallo_mobile/shared/widgets/feedback/adjacent_retry.dart';
import 'package:kallo_mobile/shared/widgets/list/list_row.dart';

import '../../../l10n_test_loader.dart';
import '../settings_test_support.dart';

class _OfflineAuthController extends AuthController {
  _OfflineAuthController()
    : super(GoTrueClient(url: 'http://localhost', autoRefreshToken: false));

  var identityCalls = 0;
  Completer<void>? gate;

  @override
  Future<List<UserIdentity>> getUserIdentities() async {
    identityCalls += 1;
    await gate?.future;
    throw StateError('offline');
  }
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpL10nBinding();

  testWidgets('a failed sign-in methods read keeps the key icon and retries', (
    tester,
  ) async {
    final auth = _OfflineAuthController();
    await pumpSettingsPage(
      tester,
      const Scaffold(body: SingleChildScrollView(child: AccountSection())),
      locale: const Locale('en'),
      overrides: [
        authControllerProvider.overrideWithValue(auth),
        signedInUserIdProvider.overrideWithValue('viewer'),
      ],
    );

    final label = find.textContaining('Couldn’t load sign-in methods.');
    expect(label, findsOneWidget);
    final row = find.ancestor(of: label, matching: find.byType(ListRow));
    expect(tester.widget<ListRow>(row).icon, LucideIcons.keyRound300);

    auth.gate = Completer<void>();
    await tester.tap(find.text('Try again'));
    await tester.pump();
    expect(label, findsOneWidget);
    expect(find.byType(CupertinoActivityIndicator), findsOneWidget);
    expect(find.text('Export my data'), findsOneWidget);
    await tester.tap(find.byType(AdjacentRetry));
    await tester.pump();
    expect(auth.identityCalls, 2);

    auth.gate!.complete();
    await tester.pumpAndSettle();
    expect(find.text('Try again'), findsOneWidget);
    expect(auth.identityCalls, 2);
    expect(tester.widget<ListRow>(row).icon, LucideIcons.keyRound300);
  });
}
