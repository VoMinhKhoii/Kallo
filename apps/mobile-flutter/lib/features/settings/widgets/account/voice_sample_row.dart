import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../../../services/auth/session_provider.dart';
import '../../../../services/voice/meal_voice_api.dart';
import '../../../../shared/widgets/dialog/kallo_confirm.dart';
import '../../../../shared/widgets/list/list_row.dart';
import '../../../../shared/widgets/toast/top_toast.dart';

class VoiceSampleRow extends ConsumerStatefulWidget {
  const VoiceSampleRow({super.key});

  @override
  ConsumerState<VoiceSampleRow> createState() => _VoiceSampleRowState();
}

class _VoiceSampleRowState extends ConsumerState<VoiceSampleRow> {
  bool busy = false;

  Future<void> remove() async {
    final userId = ref.read(signedInUserIdProvider);
    if (busy || userId == null) return;
    final confirmed = await showKalloConfirm(
      context,
      title: tr('logging.voice.confirm'),
      description: tr('logging.voice.sampleHint'),
      confirmLabel: tr('logging.voice.remove'),
      cancelLabel: tr('logging.voice.cancel'),
      destructive: true,
    );
    if (!confirmed ||
        !mounted ||
        busy ||
        ref.read(signedInUserIdProvider) != userId) {
      return;
    }
    setState(() => busy = true);
    try {
      await ref.read(mealVoiceApiProvider).deleteSample(userId);
      if (mounted) showTopToast(context, tr('logging.voice.removed'));
    } catch (_) {
      if (mounted) {
        showTopToast(
          context,
          tr('logging.voice.removeFailed'),
          variant: TopToastVariant.error,
        );
      }
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  @override
  Widget build(BuildContext context) => ListRow(
    icon: LucideIcons.mic300,
    label: tr('logging.voice.remove'),
    subline: tr('logging.voice.sampleHint'),
    onTap: remove,
    busy: busy,
  );
}
