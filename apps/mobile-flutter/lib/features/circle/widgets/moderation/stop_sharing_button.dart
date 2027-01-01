import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../../../models/social/circle.dart';
import '../../../../shared/widgets/dialog/kallo_confirm.dart';
import '../../../../shared/widgets/toast/top_toast.dart';
import '../../data/feed_mutations.dart';
import '../feed/feed_action_button.dart';

class StopSharingButton extends StatefulWidget {
  const StopSharingButton({super.key, required this.meal, required this.scope});
  final CircleFeedMeal meal;
  final String? scope;
  @override
  State<StopSharingButton> createState() => _StopSharingButtonState();
}

class _StopSharingButtonState extends State<StopSharingButton> {
  bool _stopping = false;

  Future<void> _stopSharing() async {
    if (_stopping) return;
    final meal = widget.meal;
    final yes = await showKalloConfirm(
      context,
      title: tr('groups.shareControl.stopTitle'),
      description: tr('groups.shareControl.stopBody'),
      confirmLabel: tr('groups.shareControl.stop'),
      cancelLabel: tr('common.cancel'),
    );
    if (!yes || !mounted || _stopping || widget.meal.shareId != meal.shareId) {
      return;
    }
    setState(() => _stopping = true);
    try {
      await stopSharingMeal(
        ProviderScope.containerOf(context, listen: false),
        meal,
        scope: widget.scope,
      );
      if (!mounted) return;
      showTopToast(
        context,
        tr('groups.shareControl.unsharedToast'),
        variant: TopToastVariant.success,
      );
    } catch (_) {
      if (!mounted) return;
      showTopToast(
        context,
        tr('groups.shareControl.errorUnshare'),
        variant: TopToastVariant.error,
      );
    } finally {
      if (mounted) setState(() => _stopping = false);
    }
  }

  @override
  Widget build(BuildContext context) => FeedActionButton(
    onTap: _stopping ? null : _stopSharing,
    icon: LucideIcons.eyeOff300,
    label: tr('groups.shareControl.stop'),
  );
}
