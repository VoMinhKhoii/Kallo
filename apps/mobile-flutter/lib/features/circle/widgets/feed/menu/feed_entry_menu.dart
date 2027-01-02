import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../../../../models/social/circle.dart';
import '../../../../../models/social/moderation.dart';
import '../../../../../services/billing/entitlement_state.dart';
import '../../../../../services/billing/feature_lock.dart';
import '../../../../../shared/regional/regional.dart';
import '../../../../../shared/widgets/dialog/kallo_confirm.dart';
import '../../../../../shared/widgets/menu/morph/kallo_morph_menu.dart';
import '../../../../../shared/widgets/toast/top_toast.dart';
import '../../../../privacy/logic/auto_share_gate.dart';
import '../../../data/feed_mutations.dart';
import '../../../data/feed_time.dart';
import '../../moderation/moderation_long_press.dart';

class FeedEntryMenu extends ConsumerStatefulWidget {
  const FeedEntryMenu({
    required this.entry,
    required this.child,
    this.scope,
    super.key,
  });

  final CircleFeedEntry entry;
  final String? scope;
  final Widget child;

  @override
  ConsumerState<FeedEntryMenu> createState() => _FeedEntryMenuState();
}

class _FeedEntryMenuState extends ConsumerState<FeedEntryMenu> {
  bool _busy = false;

  ProviderContainer get _container =>
      ProviderScope.containerOf(context, listen: false);

  Future<void> _log() async {
    if (_busy) return;
    _busy = true;
    try {
      if (!await ensureAutoShareChoice(context, ref) || !mounted) return;
      final loggedAt = await logSharedMeal(
        _container,
        widget.entry.meal.shareId,
      );
      if (!mounted) return;
      final day = loggedDayLabel(loggedAt, regional: context.regional);
      showTopToast(
        context,
        day == null
            ? tr('groups.feed.logSuccess')
            : tr('groups.feed.logSuccessOn', namedArgs: {'date': day}),
      );
    } catch (error) {
      if (mounted && !handledFeatureLock(context, error)) {
        showTopToast(
          context,
          tr('groups.feed.logError'),
          variant: TopToastVariant.error,
        );
      }
    } finally {
      _busy = false;
    }
  }

  Future<void> _stopSharing() async {
    if (_busy) return;
    _busy = true;
    final meal = widget.entry.meal;
    try {
      final yes = await showKalloConfirm(
        context,
        title: tr('groups.shareControl.stopTitle'),
        description: tr('groups.shareControl.stopBody'),
        confirmLabel: tr('groups.shareControl.stop'),
        cancelLabel: tr('common.cancel'),
      );
      if (!yes || !mounted || widget.entry.meal.shareId != meal.shareId) return;
      await stopSharingMeal(_container, meal, scope: widget.scope);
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
      _busy = false;
    }
  }

  @override
  Widget build(BuildContext context) {
    final entry = widget.entry;
    final copy = premiumGate(ref, PremiumFeature.copySplit);
    return ModerationLongPress(
      kind: ReportTargetKind.share,
      targetId: entry.meal.shareId,
      author: entry.friend,
      isSelf: entry.isSelf,
      actions: [
        if (entry.isSelf)
          KalloMorphMenuRow(
            label: tr('groups.shareControl.stop'),
            icon: LucideIcons.eyeOff300,
            onPick: _stopSharing,
          )
        else if (!entry.meal.isCheat)
          KalloMorphMenuRow(
            label: tr('groups.feed.logCopy'),
            icon: LucideIcons.copy300,
            onPick: copy.tap(context, _log),
          ),
      ],
      child: widget.child,
    );
  }
}
