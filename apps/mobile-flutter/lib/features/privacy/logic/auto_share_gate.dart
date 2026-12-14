import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../onboarding/data/profile_row.dart';
import '../../onboarding/providers/onboarding_providers.dart';
import '../data/auto_share_choice_providers.dart';
import '../widgets/auto_share_dialog.dart';

Future<bool> ensureAutoShareChoice(BuildContext context, WidgetRef ref) async {
  if (ref.read(autoShareChoiceProvider) != null) return true;
  final cached = ref.read(profileProvider);
  final settled = cached.hasValue && !cached.isLoading;
  if (settled && !autoShareChoiceNeeded(profile: cached.value)) return true;

  final choice = ref.read(autoShareChoiceProvider.notifier);
  if (choice.asking) return false;
  choice.asking = true;
  try {
    final profile = await _latestProfile(
      ref,
      cached: settled ? cached.value : null,
    );
    if (!context.mounted) return false;
    final needed = autoShareChoiceNeeded(
      recorded: ref.read(autoShareChoiceProvider),
      profile: profile,
    );
    if (!needed) return true;
    return await showAutoShareDialog(context) != null;
  } finally {
    choice.asking = false;
  }
}

Future<ProfileRow?> _latestProfile(
  WidgetRef ref, {
  required ProfileRow? cached,
}) async {
  try {
    return await (cached != null
        ? ref.refresh(profileProvider.future)
        : ref.read(profileProvider.future));
  } catch (_) {
    return cached;
  }
}
