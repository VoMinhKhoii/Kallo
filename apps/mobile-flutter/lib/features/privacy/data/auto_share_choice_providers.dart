import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../services/auth/session_provider.dart';
import '../../../services/http/api_client.dart';
import '../../onboarding/data/profile_row.dart';
import '../../onboarding/providers/onboarding_providers.dart';

class AutoShareChoice extends Notifier<bool?> {
  bool asking = false;

  @override
  bool? build() {
    ref.watch(currentSessionProvider.select((session) => session?.user.id));
    return null;
  }

  Future<bool> record(bool enabled) async {
    final json = await ref.read(apiClientProvider).put<Map<String, dynamic>>(
      '/api/v1/profile/sharing',
      {'autoShareToCircle': enabled},
    );
    final stored = (json['autoShareToCircle'] as bool?) ?? enabled;
    state = stored;
    ref.invalidate(profileProvider);
    return stored;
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
