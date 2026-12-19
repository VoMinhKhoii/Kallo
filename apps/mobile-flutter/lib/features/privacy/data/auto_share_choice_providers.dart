import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../services/auth/session_provider.dart';
import '../../../services/http/api_client.dart';
import '../../onboarding/data/profile_row.dart';
import '../../onboarding/providers/onboarding_providers.dart';

class AutoShareChoice extends Notifier<bool?> {
  bool asking = false;
  late Object _account;

  @override
  bool? build() {
    ref.watch(currentSessionProvider.select((session) => session?.user.id));
    _account = Object();
    return null;
  }

  Future<bool?> choose(bool enabled) async {
    final account = _account;
    try {
      final stored = await record(enabled);
      return account == _account ? stored : null;
    } catch (_) {
      if (account != _account) return null;
      final profile = await _readProfile();
      if (account != _account ||
          profile == null ||
          profile.shouldAskAutoShare ||
          profile.autoShareToCircle != enabled) {
        return null;
      }
      state = enabled;
      ref.invalidate(profileProvider);
      return enabled;
    }
  }

  void adopt(bool stored, {required bool chosen}) {
    if (chosen || state != null) state = stored;
  }

  Future<bool> record(bool enabled) async {
    final account = _account;
    final json = await ref.read(apiClientProvider).put<Map<String, dynamic>>(
      '/api/v1/profile/sharing',
      {'autoShareToCircle': enabled},
    );
    final stored = (json['autoShareToCircle'] as bool?) ?? enabled;
    if (account != _account) return stored;
    state = stored;
    ref.invalidate(profileProvider);
    return stored;
  }

  Future<ProfileRow?> _readProfile() async {
    try {
      final json = await ref
          .read(apiClientProvider)
          .get<Map<String, dynamic>?>('/api/v1/onboarding/profile');
      return json == null ? null : ProfileRow(json);
    } catch (_) {
      return null;
    }
  }
}

final autoShareChoiceProvider = NotifierProvider<AutoShareChoice, bool?>(
  AutoShareChoice.new,
);

bool autoShareEnabled({bool? recorded, ProfileRow? profile}) =>
    recorded ?? profile?.autoShareToCircle ?? false;

bool autoShareChoiceNeeded({bool? recorded, ProfileRow? profile}) =>
    recorded == null && (profile?.shouldAskAutoShare ?? false);

final autoShareToCircleProvider = Provider<bool>(
  (ref) => autoShareEnabled(
    recorded: ref.watch(autoShareChoiceProvider),
    profile: ref.watch(profileProvider).valueOrNull,
  ),
);
