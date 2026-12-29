import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/features/onboarding/data/profile_row.dart';
import 'package:kallo_mobile/features/onboarding/providers/onboarding_providers.dart';
import 'package:kallo_mobile/features/privacy/data/auto_share_choice_providers.dart';
import 'package:kallo_mobile/services/auth/session_provider.dart';
import 'package:kallo_mobile/services/http/api_client.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import '../onboarding/onboarding_test_support.dart';

class _SharingApi extends ApiClient {
  final List<Object?> puts = [];
  bool offline = false;

  @override
  Future<T> put<T>(String path, [Object? body]) async {
    puts.add((path, body));
    if (offline) throw Exception('offline');
    return <String, dynamic>{
          'autoShareToCircle': (body! as Map)['autoShareToCircle'],
        }
        as T;
  }
}

void main() {
  group('ProfileRow.shouldAskAutoShare', () {
    test('only an explicit true asks', () {
      expect(
        const ProfileRow({'shouldAskAutoShare': true}).shouldAskAutoShare,
        true,
      );
      expect(const ProfileRow({}).shouldAskAutoShare, isFalse);
      expect(
        const ProfileRow({'shouldAskAutoShare': false}).shouldAskAutoShare,
        isFalse,
      );
      expect(
        const ProfileRow({'shouldAskAutoShare': 'true'}).shouldAskAutoShare,
        isFalse,
      );
    });
  });

  group('autoShareChoiceNeeded', () {
    test('no profile never asks', () {
      expect(autoShareChoiceNeeded(), isFalse);
    });

    test('a choice made this session never asks again', () {
      final asking = const ProfileRow({'shouldAskAutoShare': true});
      expect(autoShareChoiceNeeded(profile: asking), isTrue);
      expect(autoShareChoiceNeeded(recorded: false, profile: asking), isFalse);
      expect(autoShareChoiceNeeded(recorded: true, profile: asking), isFalse);
    });
  });

  group('autoShareEnabled', () {
    test('off by default', () {
      expect(autoShareEnabled(), isFalse);
      expect(autoShareEnabled(profile: const ProfileRow({})), isFalse);
    });

    test('this session wins over a profile that lags it, both ways', () {
      final on = const ProfileRow({'autoShareToCircle': true});
      final off = const ProfileRow({'autoShareToCircle': false});
      expect(autoShareEnabled(recorded: false, profile: on), isFalse);
      expect(autoShareEnabled(recorded: true, profile: off), isTrue);
    });
  });

  group('AutoShareChoice', () {
    late _SharingApi api;
    late ProviderContainer container;
    late StateProvider<Session?> session;
    var profileFetches = 0;

    setUp(() {
      api = _SharingApi();
      profileFetches = 0;
      session = StateProvider<Session?>((ref) => testSession());
      container = ProviderContainer(
        overrides: [
          apiClientProvider.overrideWithValue(api),
          currentSessionProvider.overrideWith((ref) => ref.watch(session)),
          profileProvider.overrideWith((ref) async {
            profileFetches++;
            return const ProfileRow({
              'autoShareToCircle': false,
              'shouldAskAutoShare': true,
            });
          }),
        ],
      );
      addTearDown(container.dispose);
    });

    test('PUTs the choice, records it and refetches the profile', () async {
      await container.read(profileProvider.future);
      final stored = await container
          .read(autoShareChoiceProvider.notifier)
          .record(true);

      expect(stored, isTrue);
      final (path, body) = api.puts.single! as (String, Object?);
      expect(path, '/api/v1/profile/sharing');
      expect(body, {'autoShareToCircle': true});
      expect(container.read(autoShareToCircleProvider), isTrue);
      await container.read(profileProvider.future);
      expect(profileFetches, 2);
    });

    test('a failed write records nothing', () async {
      api.offline = true;
      await expectLater(
        container.read(autoShareChoiceProvider.notifier).record(true),
        throwsException,
      );
      expect(container.read(autoShareChoiceProvider), isNull);
      expect(container.read(autoShareToCircleProvider), isFalse);
    });

    test('a checked value counts as a choice only once one was made', () async {
      final choice = container.read(autoShareChoiceProvider.notifier);
      choice.adopt(false, chosen: false);
      expect(container.read(autoShareChoiceProvider), isNull);
      choice.adopt(true, chosen: true);
      expect(container.read(autoShareChoiceProvider), isTrue);
      choice.adopt(false, chosen: false);
      expect(container.read(autoShareChoiceProvider), isFalse);
    });

    test('another account starts without this account\'s choice', () async {
      await container.read(autoShareChoiceProvider.notifier).record(true);
      expect(container.read(autoShareChoiceProvider), isTrue);

      container.read(session.notifier).state = Session(
        accessToken: 'other',
        tokenType: 'bearer',
        user: const User(
          id: 'someone-else',
          appMetadata: {},
          userMetadata: {},
          aud: 'authenticated',
          createdAt: '2026-07-28T00:00:00.000Z',
        ),
      );

      expect(container.read(autoShareChoiceProvider), isNull);
    });
  });
}
