import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/features/circle/data/circle_providers.dart';
import 'package:kallo_mobile/features/circle/data/feed_providers.dart';
import 'package:kallo_mobile/features/circle/data/requested_invite/requested_invite.dart';
import 'package:kallo_mobile/services/auth/session_provider.dart';
import 'package:kallo_mobile/services/http/api_client.dart';

import '../circle_feed_test_support.dart';

Map<String, dynamic> _offer(String id) => {
  'id': id,
  'mode': 'copy',
  'portionFactor': 1,
  'from': {'userId': 'u-$id', 'handle': id, 'displayName': id},
  'meal': {'rawInput': 'Meal $id', 'caloriesKcal': 600},
};

void main() {
  late StateProvider<String?> account;
  late List<Completer<List<String>>> reads;
  late ProviderContainer container;

  setUp(() {
    account = StateProvider<String?>((_) => 'me');
    reads = [];
    container = ProviderContainer(
      overrides: [
        signedInUserIdProvider.overrideWith((ref) => ref.watch(account)),
        apiClientProvider.overrideWithValue(
          FakeApiClient((_) async {
            final read = Completer<List<String>>();
            reads.add(read);
            return {'invites': (await read.future).map(_offer).toList()};
          }),
        ),
      ],
    );
    addTearDown(container.dispose);
    container.listen(inviteInboxProvider, (_, __) {});
  });

  Future<void> answer(int read, List<String> ids) async {
    reads[read].complete(ids);
    await pumpEventQueue();
  }

  AsyncValue<InviteInbox> inbox() => container.read(inviteInboxProvider);
  List<String> offers() =>
      inbox().requireValue.offers.map((offer) => offer.id).toList();
  RequestedInviteNotifier request() =>
      container.read(requestedInviteProvider.notifier);

  test('the requested offer leads and the rest keep their order', () async {
    await answer(0, ['a', 'b', 'c']);
    request().open('c');
    expect(offers(), ['c', 'a', 'b']);
    await pumpEventQueue();
    await answer(1, ['a', 'b', 'c', 'd']);
    expect(offers(), ['c', 'a', 'b', 'd']);
    expect(inbox().requireValue.requestedGone, isFalse);
  });

  test('a read from before the tap cannot call the offer gone', () async {
    request().open('b');
    await pumpEventQueue();
    expect(reads, hasLength(2));

    await answer(0, ['a']);
    expect(inbox().hasValue, isFalse);

    await answer(1, ['a', 'b']);
    expect(offers(), ['b', 'a']);
  });

  test('a later tap discards the reply to an earlier one', () async {
    await answer(0, ['a']);
    request().open('b');
    await pumpEventQueue();
    request().open('c');
    await pumpEventQueue();

    await answer(1, ['a']);
    expect(inbox().hasValue, isFalse);

    await answer(2, ['a', 'c']);
    expect(offers(), ['c', 'a']);
  });

  test('the answer survives a later refresh of the inbox', () async {
    await answer(0, ['a']);
    request().open('b');
    await pumpEventQueue();
    await answer(1, ['a']);
    expect(inbox().requireValue.requestedGone, isTrue);

    container.invalidate(mealShareInvitesProvider);
    await pumpEventQueue();
    expect(inbox().isLoading, isTrue);
    expect(inbox().requireValue.requestedGone, isTrue);
  });

  test('a finished response leaves a newer request alone', () async {
    request().open('a');
    final older = container.read(requestedInviteProvider);
    request().open('b');
    request().finish(older);
    expect(container.read(requestedInviteProvider)?.id, 'b');
  });

  test('another account inherits neither the request nor the group', () async {
    container.listen(requestedInviteProvider, (_, __) {});
    request().open('a');
    container.read(account.notifier).state = 'someone-else';
    expect(container.read(requestedInviteProvider), isNull);

    container.read(circleSelectedViewProvider.notifier).state = 'g1';
    container.read(account.notifier).state = null;
    expect(container.read(circleSelectedViewProvider), isNull);
    request().open('a');
    expect(container.read(requestedInviteProvider), isNull);
  });
}
