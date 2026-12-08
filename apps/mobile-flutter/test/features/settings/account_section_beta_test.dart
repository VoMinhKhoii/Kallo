import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/features/settings/screens/account_section.dart';
import 'package:kallo_mobile/services/auth/session_provider.dart';
import 'package:kallo_mobile/shared/widgets/brand/google_logo.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import 'settings_test_support.dart';

class _Auth implements AuthController {
  int identityReads = 0;

  @override
  Future<List<UserIdentity>> getUserIdentities() async {
    identityReads++;
    return const [];
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

void main() {
  for (final beta in [false, true]) {
    testWidgets(
      beta
          ? 'Kallo Beta offers no account linking'
          : 'Kallo offers account linking',
      (tester) async {
        final auth = _Auth();
        await pumpSettingsPage(
          tester,
          AccountSection(emailOnly: beta),
          overrides: [authControllerProvider.overrideWithValue(auth)],
        );
        await tester.pumpAndSettle();

        expect(find.byType(GoogleLogo), beta ? findsNothing : findsOneWidget);
        expect(auth.identityReads, beta ? 0 : 1);
      },
    );
  }
}
