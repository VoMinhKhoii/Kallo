import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/features/onboarding/data/profile_row.dart';
import 'package:kallo_mobile/features/onboarding/providers/onboarding_providers.dart';
import 'package:kallo_mobile/features/privacy/data/ai_consent_providers.dart';
import 'package:kallo_mobile/services/auth/session_provider.dart';
import 'package:kallo_mobile/services/http/api_client.dart';

import 'ai_consent_test_support.dart';

Never _down(Object? _) => throw Exception('down');

const _profilePath = '/api/v1/onboarding/profile';

ProviderContainer _container(FakeApiClient api, {String? consentedAt}) {
  final container = ProviderContainer(
    overrides: [
      apiClientProvider.overrideWithValue(api),
      currentSessionProvider.overrideWith((ref) => null),
      profileProvider.overrideWith(
        (ref) async => ProfileRow({
          'onboardingStep': 3,
          'aiProcessingConsentedAt':
              consentedAt ?? kAiConsentTextDate.toIso8601String(),
        }),
      ),
    ],
  );
  addTearDown(container.dispose);
  container.listen(aiConsentProvider, (_, _) {});
  container.listen(aiConsentOnRecordProvider, (_, _) {});
  return container;
}

void main() {
  test('only a grant older than the notice reads as outdated', () {
    ProfileRow row(String? at) => ProfileRow({'aiProcessingConsentedAt': at});
    expect(aiConsentIsOutdated(profile: row('2026-09-25T12:10:00Z')), isTrue);
    expect(
      aiConsentIsOutdated(profile: row(kAiConsentTextDate.toIso8601String())),
      isFalse,
    );
    expect(aiConsentIsOutdated(profile: row(null)), isFalse);
    expect(
      aiConsentIsOutdated(
        recorded: false,
        profile: row('2026-09-25T12:10:00Z'),
      ),
      isFalse,
      reason: 'a server refusal is not an older notice',
    );
  });

  test('an omitted choice cannot confirm a withdrawal', () async {
    final api = FakeApiClient();
    api.reply = (_) => <String, dynamic>{};
    api.getReply = (_) => <String, dynamic>{};
    final c = _container(api);
    await c.read(profileProvider.future);
    final notifier = c.read(aiConsentWithdrawalProvider.notifier);

    expect(await notifier.withdraw(), AiConsentWithdrawalResult.unknown);
    expect(c.read(aiConsentProvider), isFalse);
    api.getReply = (_) => {'aiProcessingConsentedAt': null};
    expect(await notifier.verify(), AiConsentWithdrawalResult.off);
    expect(api.puts, hasLength(1));
  });

  test('a saved withdrawal turns AI off without a read', () async {
    final api =
        FakeApiClient()..reply = (_) => {'aiProcessingConsentedAt': null};
    final c = _container(api);
    await c.read(profileProvider.future);

    final result =
        await c.read(aiConsentWithdrawalProvider.notifier).withdraw();

    expect(result, AiConsentWithdrawalResult.off);
    expect(api.gets, isEmpty);
    expect(c.read(aiConsentWithdrawalProvider), AiConsentWithdrawal.idle);
    expect(c.read(aiConsentOnRecordProvider), isFalse);
    expect(c.read(aiConsentProvider), isFalse);
  });

  test(
    'AI pauses while the withdrawal is saving and a second tap is dropped',
    () async {
      final pending = Completer<Object?>();
      final api = FakeApiClient()..reply = (_) => pending.future;
      final c = _container(api);
      await c.read(profileProvider.future);
      expect(c.read(aiConsentProvider), isTrue);

      final notifier = c.read(aiConsentWithdrawalProvider.notifier);
      final first = notifier.withdraw();
      expect(
        c.read(aiConsentWithdrawalProvider),
        AiConsentWithdrawal.turningOff,
      );
      expect(c.read(aiConsentProvider), isFalse);
      expect(await notifier.withdraw(), isNull);

      pending.complete({'aiProcessingConsentedAt': null});
      expect(await first, AiConsentWithdrawalResult.off);
      expect(api.puts, hasLength(1));
    },
  );

  test(
    'a refused withdrawal re-reads the saved choice and reports it still on',
    () async {
      final api =
          FakeApiClient()
            ..reply = _down
            ..getReply =
                (_) => {'aiProcessingConsentedAt': '2026-12-10T00:00:00Z'};
      final c = _container(api);
      await c.read(profileProvider.future);

      final result =
          await c.read(aiConsentWithdrawalProvider.notifier).withdraw();

      expect(result, AiConsentWithdrawalResult.stillOn);
      expect(api.gets, [_profilePath]);
      expect(c.read(aiConsentWithdrawalProvider), AiConsentWithdrawal.idle);
      await c.read(profileProvider.future);
      expect(c.read(aiConsentOnRecordProvider), isTrue);
      expect(c.read(aiConsentProvider), isTrue);
    },
  );

  test('a lost response whose write landed settles as off', () async {
    final api =
        FakeApiClient()
          ..reply = _down
          ..getReply = (_) => {'aiProcessingConsentedAt': null};
    final c = _container(api);
    await c.read(profileProvider.future);

    final result =
        await c.read(aiConsentWithdrawalProvider.notifier).withdraw();

    expect(result, AiConsentWithdrawalResult.off);
    expect(c.read(aiConsentOnRecordProvider), isFalse);
  });

  test(
    'an unverifiable withdrawal keeps AI paused until a check succeeds',
    () async {
      var reachable = false;
      final api =
          FakeApiClient()
            ..reply = _down
            ..getReply =
                (_) =>
                    reachable
                        ? {'aiProcessingConsentedAt': '2026-12-10T00:00:00Z'}
                        : _down(null);
      final c = _container(api);
      await c.read(profileProvider.future);
      final notifier = c.read(aiConsentWithdrawalProvider.notifier);

      expect(await notifier.withdraw(), AiConsentWithdrawalResult.unknown);
      expect(c.read(aiConsentWithdrawalProvider), AiConsentWithdrawal.unknown);
      expect(c.read(aiConsentProvider), isFalse);

      reachable = true;
      expect(await notifier.verify(), AiConsentWithdrawalResult.stillOn);
      expect(c.read(aiConsentWithdrawalProvider), AiConsentWithdrawal.idle);
      await c.read(profileProvider.future);
      expect(c.read(aiConsentProvider), isTrue);
      expect(api.puts, hasLength(1), reason: 'checking again never re-writes');
    },
  );
}
