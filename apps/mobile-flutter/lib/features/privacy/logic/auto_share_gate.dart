import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../shared/widgets/toast/top_toast.dart';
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
    var profile = cached.valueOrNull;
    try {
      profile =
          await (cached.isLoading
              ? ref.read(profileProvider.future)
              : ref.refresh(profileProvider.future));
    } catch (_) {
      if (!context.mounted) return false;
      if (profile == null) {
        showTopToast(
          context,
          tr('settings.sharing.error'),
          variant: TopToastVariant.error,
        );
        return false;
      }
    }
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
