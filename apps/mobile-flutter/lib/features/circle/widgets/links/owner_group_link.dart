import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/cupertino.dart' show CupertinoActivityIndicator;
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../../../models/http/api_error.dart';
import '../../../../services/billing/entitlement_state.dart';
import '../../../../services/billing/feature_lock.dart';
import '../../../../shared/widgets/dialog/kallo_confirm.dart';
import '../../../../shared/widgets/feedback/inline_retry.dart';
import '../../../../shared/widgets/surface/kallo_primitives.dart';
import '../../../../shared/widgets/toast/top_toast.dart';
import '../../../../theme/calm_tokens.dart';
import '../../../../theme/kallo_theme.dart';
import '../../data/links/invites.dart';
import '../groups/info/group_person_row.dart';
import 'share_link.dart';

class OwnerGroupLink extends ConsumerStatefulWidget {
  const OwnerGroupLink({
    required this.groupId,
    required this.groupName,
    super.key,
  });

  final String groupId;
  final String groupName;

  @override
  ConsumerState<OwnerGroupLink> createState() => _OwnerGroupLinkState();
}

class _OwnerGroupLinkState extends ConsumerState<OwnerGroupLink> {
  bool _expanded = false;
  bool _busy = false;

  String _t(String key, [Map<String, String>? args]) =>
      tr('groups.groupLink.$key', namedArgs: args);

  Future<void> _change(
    Future<void> Function(ProviderContainer) write, {
    String? done,
  }) async {
    if (_busy) return;
    final container = ProviderScope.containerOf(context, listen: false);
    setState(() => _busy = true);
    try {
      await write(container);
      if (mounted && done != null) showTopToast(context, done);
    } catch (error) {
      if (!mounted) return;
      final locked = error is ApiError && error.status == 402;
      showTopToast(
        context,
        _t(locked ? 'premium' : 'writeError'),
        variant: TopToastVariant.error,
      );
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _disable(String code) async {
    final confirmed = await showKalloConfirm(
      context,
      title: _t('disableTitle'),
      description: _t('disableNote'),
      confirmLabel: _t('disable'),
      cancelLabel: _t('cancel'),
      destructive: true,
    );
    if (!confirmed || !mounted) return;
    await _change(
      (container) => disableGroupLink(container, widget.groupId, code),
      done: _t('disabled'),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        GroupPersonRow(
          leading: DecoratedBox(
            decoration: BoxDecoration(color: kTrack, shape: BoxShape.circle),
            child: Icon(
              LucideIcons.link300,
              size: KalloIcons.tertiary,
              color: kInk,
            ),
          ),
          label: _t('manage'),
          trailing: Icon(
            _expanded ? LucideIcons.chevronUp300 : LucideIcons.chevronDown300,
            size: KalloIcons.tertiary,
            color: kInkMuted,
          ),
          onTap: () => setState(() => _expanded = !_expanded),
        ),
        if (_expanded)
          Padding(
            padding: const EdgeInsets.fromLTRB(
              KalloSpacing.sp4,
              0,
              KalloSpacing.sp4,
              KalloSpacing.sp2,
            ),
            child: _panel(),
          ),
      ],
    );
  }

  Widget _panel() {
    final provider = groupLinkProvider(widget.groupId);
    final state = ref.watch(provider);
    final gate = premiumGate(ref, PremiumFeature.unlimitedCircle);
    return state.when(
      skipLoadingOnRefresh: false,
      loading:
          () => const Padding(
            padding: EdgeInsets.all(KalloSpacing.sp4),
            child: CupertinoActivityIndicator(),
          ),
      error:
          (_, __) => InlineRetry(
            message: _t('loadError'),
            onRetry: () => ref.invalidate(provider),
          ),
      data: (link) => link == null ? _create(gate) : _active(link),
    );
  }

  Widget _create(PremiumGate gate) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      Text(_t('ownerNote'), style: dashMeta()),
      const SizedBox(height: KalloSpacing.sp3),
      KalloButton(
        title: _t('create'),
        disabled: _busy,
        onPressed: gate.tap(
          context,
          () => _change(
            (container) => createGroupLink(container, widget.groupId),
          ),
        ),
      ),
    ],
  );

  Widget _active(InviteLink link) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      ShareLink(link: link, text: _t('shareText', {'group': widget.groupName})),
      const SizedBox(height: KalloSpacing.sp1),
      KalloButton(
        title: _t('disable'),
        variant: KalloButtonVariant.danger,
        disabled: _busy,
        onPressed: () => _disable(link.code),
      ),
    ],
  );
}
