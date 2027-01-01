import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/features/settings/widgets/account/voice_sample_row.dart';
import 'package:kallo_mobile/services/auth/session_provider.dart';
import 'package:kallo_mobile/services/http/api_client.dart';

import '../../../l10n_test_loader.dart';
import '../settings_test_support.dart';

class _DeletionApi extends ApiClient {
  final owners = <Object?>[];

  @override
  Future<T> delete<T>(String path, [Object? body]) async {
    expect(path, '/api/v1/logging/voice');
    owners.add(body);
    return {'ok': true} as T;
  }
}

final _owner = StateProvider<String?>((ref) => 'test-owner');

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpL10nBinding();

  for (final action in ['cancel', 'confirm', 'account switch']) {
    testWidgets('removing a voice sample with $action', (tester) async {
      final api = _DeletionApi();
      await pumpSettingsPage(
        tester,
        const Scaffold(body: Center(child: VoiceSampleRow())),
        overrides: [
          signedInUserIdProvider.overrideWith((ref) => ref.watch(_owner)),
          apiClientProvider.overrideWithValue(api),
        ],
      );
      final remove = find.text(tr('logging.voice.remove'));
      await tester.tap(remove);
      await tester.pumpAndSettle();
      expect(find.text(tr('logging.voice.confirm')), findsOneWidget);
      expect(api.owners, isEmpty);
      if (action == 'account switch') {
        final context = tester.element(find.byType(VoiceSampleRow));
        final container = ProviderScope.containerOf(context, listen: false);
        container.read(_owner.notifier).state = 'different-owner';
        await tester.pump();
      }
      await tester.tap(
        action == 'cancel'
            ? find.text(tr('logging.voice.cancel'))
            : remove.last,
      );
      await tester.pumpAndSettle();
      if (action == 'confirm') {
        expect(api.owners, [
          {'userId': 'test-owner'},
        ]);
        await tester.pump(const Duration(seconds: 5));
        await tester.pumpAndSettle();
      } else {
        expect(api.owners, isEmpty);
      }
    });
  }
}
