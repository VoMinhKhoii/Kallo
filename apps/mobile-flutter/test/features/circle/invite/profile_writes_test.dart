import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/features/circle/widgets/invite/link/profile_writes.dart';
import 'package:kallo_mobile/services/auth/session_provider.dart';
import 'package:kallo_mobile/services/http/api_client.dart';

import '../circle_feed_test_support.dart';

void main() {
  for (final linkFirst in [true, false]) {
    testWidgets(
      'drops a queued ${linkFirst ? 'name' : 'link'} on account switch',
      (tester) async {
        final account = StateProvider<String?>((_) => 'first');
        final pending = Completer<void>();
        final api = FakeApiClient((request) async {
          await pending.future;
          return {
            'profile': {'userId': 'first', 'handle': 'old'},
          };
        });
        final container = ProviderContainer(
          overrides: [
            signedInUserIdProvider.overrideWith((ref) => ref.watch(account)),
            apiClientProvider.overrideWithValue(api),
          ],
        );
        addTearDown(container.dispose);
        late WidgetRef viewer;
        await tester.pumpWidget(
          UncontrolledProviderScope(
            container: container,
            child: Consumer(
              builder: (_, ref, __) {
                viewer = ref;
                return const SizedBox.shrink();
              },
            ),
          ),
        );
        final first =
            linkFirst
                ? saveInviteHandle(viewer, 'firsturl')
                : saveInviteDisplayName(viewer, 'New name');
        final queued =
            linkFirst
                ? saveInviteDisplayName(viewer, 'New name')
                : saveInviteHandle(viewer, 'firsturl');
        final result = queued.then((_) => true, onError: (Object _) => false);
        await tester.pump();
        expect(api.requests, hasLength(1));
        await tester.pumpWidget(const SizedBox.shrink());
        container.read(account.notifier).state = 'second';
        pending.complete();
        await tester.pump(Duration.zero);
        await first;
        expect(api.requests, hasLength(1));
        expect(await result, isFalse);
      },
    );
  }
}
