import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/features/circle/data/chat_group_providers.dart';
import 'package:kallo_mobile/features/circle/data/circle_providers.dart';
import 'package:kallo_mobile/features/circle/data/share_entry_provider.dart';
import 'package:kallo_mobile/models/http/api_error.dart';

import '../../../app_fonts.dart';
import '../../../l10n_test_loader.dart';
import '../circle_feed_test_support.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpL10nBinding();
  setUpAll(loadAppFonts);

  final writes = <String, Future<void> Function(WidgetRef, ProviderContainer)>{
    'removing a friend': (ref, _) => removeCircleFriend(ref, 'u2'),
    'removing a group member':
        (_, container) =>
            removeGroupMember(container, groupId: 'lunch', userId: 'u2'),
    'stopping a share from Log':
        (ref, _) =>
            setMealShareVisibility(ref, mealId: 'm1', visibility: 'private'),
    'a refused delete': (_, container) => disbandGroup(container, 'lunch'),
    'a refused exit': (_, container) => leaveChatGroup(container, 'lunch'),
  };

  for (final MapEntry(key: name, value: write) in writes.entries) {
    testWidgets('$name reads an opened post again', (tester) async {
      const post = '/api/v1/groups/shares/post';
      var allowed = true;
      final api = FakeApiClient((request) {
        if (request.method == 'GET' && request.path == post) {
          if (!allowed) throw ApiError('NOT_FOUND', 404, false, 'gone');
          return {'entry': entryJson('post')};
        }
        if (name.startsWith('a refused')) {
          throw ApiError('NOT_FOUND', 404, false, 'gone');
        }
        return <String, dynamic>{};
      });
      late WidgetRef ref;
      await pumpCircleScreen(
        tester,
        Consumer(
          builder: (_, widgetRef, _) {
            ref = widgetRef;
            return const SizedBox();
          },
        ),
        api: api,
      );
      final container = ProviderScope.containerOf(ref.context, listen: false);
      final opened = container.listen(
        sharedMealEntryProvider('post'),
        (_, _) {},
      );
      await container.read(sharedMealEntryProvider('post').future);
      int reads() =>
          api.requests.where((r) => r.method == 'GET' && r.path == post).length;
      expect(reads(), 1);

      allowed = false;
      await write(ref, container).onError<ApiError>((_, _) {});
      await tester.pumpAndSettle();
      expect(reads(), 2);
      expect(container.read(sharedMealEntryProvider('post')).value, isNull);
      opened.close();
    });
  }
}
