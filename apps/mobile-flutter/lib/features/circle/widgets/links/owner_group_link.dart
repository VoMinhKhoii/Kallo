import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/cupertino.dart' show CupertinoActivityIndicator;
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../../../models/http/api_error.dart';
import '../../../../services/auth/session_provider.dart';
import '../../../../services/billing/entitlement_state.dart';
import '../../../../services/billing/feature_lock.dart';
import '../../../../shared/widgets/dialog/kallo_confirm.dart';
import '../../../../shared/widgets/surface/kallo_primitives.dart';
import '../../../../shared/widgets/toast/top_toast.dart';
import '../../../../theme/calm_tokens.dart';
import '../../../../theme/kallo_theme.dart';
import '../../data/links/group_links.dart';
import '../groups/info/group_person_row.dart';
import 'active_group_link.dart';

class OwnerGroupLink extends ConsumerStatefulWidget {
  const OwnerGroupLink({required this.groupId, super.key});
  final String groupId;
  @override
  ConsumerState<OwnerGroupLink> createState() => _OwnerLinkState();
}

class _OwnerLinkState extends ConsumerState<OwnerGroupLink> {
  bool _expanded = false;
  bool _busy = false;
  String _t(String key, [Map<String, String>? args]) =>
      tr('groups.groupLink.$key', namedArgs: args);

  Future<void> _submit(
    GroupLinkKey key,
    String action, {
    String? code,
    GroupApplicant? applicant,
  }) async {
    if (_busy) return;
    final container = ProviderScope.containerOf(context, listen: false);
    final revoke = action == 'revoke';
    if (revoke || action == 'approve') {
      final yes = await showKalloConfirm(
        context,
        title:
            revoke
                ? _t('revokeTitle')
                : _t('approveTitle', {'name': applicant!.label}),
        description: _t(revoke ? 'revokeNote' : 'approveNote'),
        confirmLabel: _t(action),
        cancelLabel: _t('cancel'),
        destructive: revoke,
      );
      if (!yes ||
          !mounted ||
          _busy ||
          container.read(signedInUserIdProvider) != key.viewer) {
        return;
      }
    }
    setState(() => _busy = true);
    try {
      await manageLink(
        container,
        key,
        action,
        code: code,
        requestId: applicant?.id,
      );
      if (mounted && container.read(signedInUserIdProvider) == key.viewer) {
        showTopToast(
          context,
          tr(switch (action) {
            'approve' => 'groups.groupLink.approved',
            'decline' => 'groups.groupLink.declined',
            'create' => 'groups.groupLink.created',
            _ => 'groups.groupLink.revoked',
          }),
        );
      }
    } catch (error) {
      if (!mounted || container.read(signedInUserIdProvider) != key.viewer) {
        return;
      }
      final status = error is ApiError ? error.status : 0;
      showTopToast(
        context,
        tr(
          status == 409
              ? 'groups.groupLink.atCapacity'
              : status == 402
              ? 'groups.groupLink.premium'
              : 'groups.groupLink.writeError',
        ),
        variant: TopToastVariant.error,
      );
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final viewer = ref.watch(signedInUserIdProvider);
    if (viewer == null) return const SizedBox.shrink();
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
              KalloSpacing.sp4,
            ),
            child: _panel((viewer: viewer, id: widget.groupId)),
          ),
      ],
    );
  }

  Widget _panel(GroupLinkKey key) {
    final provider = groupLinkProvider(key);
    final state = ref.watch(provider);
    final gate = premiumGate(ref, PremiumFeature.unlimitedCircle);
    void refresh() => ref.invalidate(provider);
    return state.when(
      skipLoadingOnRefresh: false,
      loading: () => const CupertinoActivityIndicator(),
      error:
          (_, __) => Column(
            children: [
              Text(_t('loadError'), style: dashMeta()),
              KalloButton(title: _t('retry'), onPressed: refresh),
            ],
          ),
      data: (data) {
        final code = data.link;
        if (code == null) {
          return Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(_t('ownerNote'), style: dashMeta()),
              const SizedBox(height: KalloSpacing.sp3),
              KalloButton(
                title: _t('create'),
                disabled: _busy,
                onPressed: gate.tap(context, () => _submit(key, 'create')),
              ),
            ],
          );
        }
        return ActiveGroupLink(
          data: data,
          busy: _busy,
          refresh: refresh,
          approveAction:
              (applicant) => gate.tap(
                context,
                () => _submit(key, 'approve', applicant: applicant),
              ),
          onDecline:
              (applicant) => _submit(key, 'decline', applicant: applicant),
          onRevoke: () => _submit(key, 'revoke', code: code),
        );
      },
    );
  }
}
