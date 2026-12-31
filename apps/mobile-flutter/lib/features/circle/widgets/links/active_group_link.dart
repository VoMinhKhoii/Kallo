import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../../../services/billing/entitlement_state.dart';
import '../../../../services/billing/feature_lock.dart';
import '../../../../services/env/env.dart';
import '../../../../shared/widgets/surface/kallo_primitives.dart';
import '../../../../shared/widgets/toast/top_toast.dart';
import '../../../../theme/calm_tokens.dart';
import '../../../../theme/kallo_theme.dart';
import '../../data/links/group_links.dart';

class ActiveGroupLink extends ConsumerWidget {
  const ActiveGroupLink({
    required this.data,
    required this.busy,
    required this.refresh,
    required this.onApprove,
    required this.onDecline,
    required this.onRevoke,
    super.key,
  });

  final GroupLinkState data;
  final bool busy;
  final VoidCallback refresh;
  final ValueChanged<GroupApplicant> onApprove;
  final ValueChanged<GroupApplicant> onDecline;
  final VoidCallback onRevoke;

  String _t(String key, [Map<String, String>? args]) =>
      tr('groups.groupLink.$key', namedArgs: args);

  Future<void> _copy(BuildContext context, String link) async {
    try {
      await Clipboard.setData(ClipboardData(text: link));
      if (context.mounted) showTopToast(context, tr('groups.groupLink.copied'));
    } catch (_) {
      if (context.mounted) {
        showTopToast(
          context,
          tr('groups.groupLink.manualCopy'),
          variant: TopToastVariant.error,
        );
      }
    }
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final gate = premiumGate(ref, PremiumFeature.unlimitedCircle);
    final link =
        '${Env.webBaseUrl}/${context.locale.languageCode}/join/${data.link}';
    final date = MaterialLocalizations.of(context);
    final expiry = data.expiresAt!;
    final when =
        '${date.formatMediumDate(expiry)}, ${date.formatTimeOfDay(TimeOfDay.fromDateTime(expiry))}';
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(_t('expires', {'date': when}), style: dashMeta()),
        const SizedBox(height: KalloSpacing.sp2),
        SelectableText(link, style: dashMeta(), maxLines: 2),
        const SizedBox(height: KalloSpacing.sp3),
        KalloButton(
          title: _t('copy'),
          onPressed: () => _copy(context, link),
          disabled: busy,
        ),
        Row(
          children: [
            Expanded(
              child: Text(
                _t('queue', {'count': '${data.requests.length}'}),
                style: dashName(),
              ),
            ),
            IconButton(
              tooltip: _t('refresh'),
              onPressed: busy ? null : refresh,
              icon: const Icon(LucideIcons.refreshCw300),
            ),
          ],
        ),
        for (final applicant in data.requests) ...[
          Text(applicant.label, style: dashBody()),
          Wrap(
            spacing: KalloSpacing.sp2,
            children: [
              KalloButton(
                title: _t('approve'),
                compact: true,
                disabled: busy,
                onPressed: gate.tap(context, () => onApprove(applicant)),
              ),
              KalloButton(
                title: _t('decline'),
                variant: KalloButtonVariant.ghost,
                compact: true,
                disabled: busy,
                onPressed: () => onDecline(applicant),
              ),
            ],
          ),
          const SizedBox(height: KalloSpacing.sp3),
        ],
        KalloButton(
          title: _t('revoke'),
          variant: KalloButtonVariant.ghost,
          disabled: busy,
          onPressed: onRevoke,
        ),
      ],
    );
  }
}
