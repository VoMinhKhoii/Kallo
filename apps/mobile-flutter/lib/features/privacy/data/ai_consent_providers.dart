/// Consent to send meal text and scanned photos to third-party AI (App Store
/// Guideline 5.1.2(i)). Web counterpart: `components/privacy/
/// ai-consent-provider.tsx` + `lib/actions/privacy/ai-consent.ts`.
///
/// The record lives on the profile (`aiProcessingConsentedAt`), so a reinstall
/// does not ask again. The server enforces it — every AI endpoint answers 403
/// `ai_consent_required` without it — and this side only decides when to show
/// the sheet, once per consent text.
library;

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../services/auth/session_provider.dart';
import '../../../services/http/api_client.dart';
import '../../onboarding/data/profile_row.dart';
import '../../onboarding/providers/onboarding_providers.dart';

final DateTime kAiConsentTextDate = DateTime.utc(2026, 12, 8, 17);

/// Whether consent is on record: the answer the server last accepted in this
/// session wins over the profile row, which lags behind a write until its
/// refetch lands. Fails closed — no profile reads as no consent.
bool aiConsentOnRecord({bool? recorded, ProfileRow? profile}) =>
    recorded ?? profile?.hasAiConsent ?? false;

bool aiConsentIsCurrent({bool? recorded, ProfileRow? profile}) {
  if (recorded != null) return recorded;
  final consentedAt = profile?.aiProcessingConsentedAt;
  return consentedAt != null && !consentedAt.isBefore(kAiConsentTextDate);
}

bool aiConsentIsOutdated({bool? recorded, ProfileRow? profile}) =>
    recorded == null &&
    aiConsentOnRecord(profile: profile) &&
    !aiConsentIsCurrent(profile: profile);

/// The last consent answer the server accepted (or refused with a 403) in this
/// session; null until one happens. Rebuilt — so cleared — when the signed-in
/// user changes, so one account's answer never leaks into the next.
class AiConsentRecord extends Notifier<bool?> {
  late Object _account;

  @override
  bool? build() {
    ref.watch(currentSessionProvider.select((session) => session?.user.id));
    _account = Object();
    return null;
  }

  Future<bool> grant() async {
    final account = _account;
    try {
      return await record(true);
    } catch (_) {
      if (account != _account) return false;
      final profile = await _readProfile();
      if (account != _account || !aiConsentIsCurrent(profile: profile)) {
        return false;
      }
      state = true;
      ref.invalidate(profileProvider);
      return true;
    }
  }

  /// Grant ([consented] true) or withdraw consent. Returns what the server
  /// stored. The profile is refetched so every other reader re-seeds.
  Future<bool> record(bool consented) async {
    final account = _account;
    final json = await ref.read(apiClientProvider).put<Map<String, dynamic>>(
      '/api/v1/profile/ai-consent',
      {'consented': consented},
    );
    if (account != _account) return false;
    final profile = _parseChoice(json);
    final stored =
        consented ? aiConsentIsCurrent(profile: profile) : profile.hasAiConsent;
    state = stored;
    ref.invalidate(profileProvider);
    return stored;
  }

  ProfileRow _parseChoice(Map<String, dynamic> json) {
    const key = 'aiProcessingConsentedAt';
    final profile = ProfileRow(json);
    if (!json.containsKey(key) ||
        (json[key] != null && !profile.hasAiConsent)) {
      throw const FormatException('Invalid AI consent response');
    }
    return profile;
  }

  /// The server refused a request for missing consent: whatever this device
  /// believed (another device may have withdrawn it), it is not on record.
  void markMissing() => state = false;

  Future<bool?> readStored() async => (await _readProfile())?.hasAiConsent;

  Future<ProfileRow?> _readProfile() async {
    try {
      final json = await ref
          .read(apiClientProvider)
          .get<Map<String, dynamic>?>('/api/v1/onboarding/profile');
      return json == null ? null : _parseChoice(json);
    } catch (_) {
      return null;
    }
  }

  void settle({required bool stored}) {
    state = stored ? null : false;
    ref.invalidate(profileProvider);
  }
}

enum AiConsentWithdrawal {
  idle,
  turningOff,
  checking,
  unknown;

  bool get busy => this == turningOff || this == checking;
  bool get pausesAi => this != idle;
}

enum AiConsentWithdrawalResult { off, stillOn, unknown }

class AiConsentWithdrawalState extends Notifier<AiConsentWithdrawal> {
  @override
  AiConsentWithdrawal build() {
    ref.watch(currentSessionProvider.select((session) => session?.user.id));
    return AiConsentWithdrawal.idle;
  }

  AiConsentRecord get _record => ref.read(aiConsentRecordProvider.notifier);

  Future<AiConsentWithdrawalResult?> withdraw() async {
    if (state.busy) return null;
    state = AiConsentWithdrawal.turningOff;
    final user = ref.read(currentSessionProvider)?.user.id;
    bool? stored;
    var wrote = true;
    try {
      stored = await _record.record(false);
    } catch (_) {
      wrote = false;
      if (_switchedAccount(user)) return null;
      stored = await _record.readStored();
    }
    return _settle(user, stored, wrote: wrote);
  }

  Future<AiConsentWithdrawalResult?> verify() async {
    if (state.busy) return null;
    state = AiConsentWithdrawal.checking;
    final user = ref.read(currentSessionProvider)?.user.id;
    return _settle(user, await _record.readStored(), wrote: false);
  }

  bool _switchedAccount(String? user) =>
      ref.read(currentSessionProvider)?.user.id != user;

  AiConsentWithdrawalResult? _settle(
    String? user,
    bool? stored, {
    required bool wrote,
  }) {
    if (_switchedAccount(user)) return null;
    if (stored == null) {
      state = AiConsentWithdrawal.unknown;
      return AiConsentWithdrawalResult.unknown;
    }
    if (!wrote) _record.settle(stored: stored);
    state = AiConsentWithdrawal.idle;
    return stored
        ? AiConsentWithdrawalResult.stillOn
        : AiConsentWithdrawalResult.off;
  }
}

final aiConsentWithdrawalProvider =
    NotifierProvider<AiConsentWithdrawalState, AiConsentWithdrawal>(
      AiConsentWithdrawalState.new,
    );

final aiConsentRecordProvider = NotifierProvider<AiConsentRecord, bool?>(
  AiConsentRecord.new,
);

/// Whether an AI request may go out without asking first.
final aiConsentProvider = Provider<bool>(
  (ref) =>
      !ref.watch(aiConsentWithdrawalProvider).pausesAi &&
      aiConsentIsCurrent(
        recorded: ref.watch(aiConsentRecordProvider),
        profile: ref.watch(profileProvider).valueOrNull,
      ),
);

final aiConsentOutdatedProvider = Provider<bool>(
  (ref) => aiConsentIsOutdated(
    recorded: ref.watch(aiConsentRecordProvider),
    profile: ref.watch(profileProvider).valueOrNull,
  ),
);

final aiConsentOnRecordProvider = Provider<bool>(
  (ref) => aiConsentOnRecord(
    recorded: ref.watch(aiConsentRecordProvider),
    profile: ref.watch(profileProvider).valueOrNull,
  ),
);
