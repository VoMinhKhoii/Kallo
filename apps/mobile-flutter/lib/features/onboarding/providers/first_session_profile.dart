import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../services/auth/first_session.dart';
import '../../../services/auth/session_provider.dart';
import '../logic/progress.dart';
import 'onboarding_providers.dart';

final firstSessionProfilePendingProvider = Provider<bool>((ref) {
  final firstSession = ref.watch(
    currentSessionProvider.select((session) => isFirstSession(session?.user)),
  );
  if (!firstSession || ref.watch(onboardingForceDismissedProvider)) {
    return false;
  }
  final profile = ref.watch(profileProvider);
  final row = profile.valueOrNull;
  return row == null ||
      profile.isReloading ||
      shouldShowOnboardingResume(row, row.onboardingStep);
});
