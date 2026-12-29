import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../../../services/billing/entitlement_state.dart';
import '../../../../services/billing/entitlements_provider.dart';
import '../../../../services/billing/purchases_service.dart';
import '../../../../services/auth/session_provider.dart';
import '../../../../shared/widgets/toast/top_toast.dart';
import '../../../paywall/logic/store_subscriptions.dart';
import '../list/settings_group.dart';
import '../../../../shared/widgets/list/list_row.dart';
import '../../../../shared/regional/regional.dart';

/// Current plan state, store-management access, and purchase restoration.
///
/// This section does NOT decide whether it is shown — the settings root does,
/// via `subscriptionSectionVisibleProvider`, because the parent owns the gap on
/// either side of a group. Hiding itself here would leave those two gaps behind
/// as a 48px void, which is the bug that moved the predicate out. Keep the rule
/// in exactly one place.
class SubscriptionSection extends ConsumerStatefulWidget {
  const SubscriptionSection({super.key, this.errorCovered = false});

  final bool errorCovered;

  @override
  ConsumerState<SubscriptionSection> createState() =>
      _SubscriptionSectionState();
}

class _SubscriptionSectionState extends ConsumerState<SubscriptionSection> {
  bool _restoring = false;

  @override
  Widget build(BuildContext context) {
    final userId = ref.watch(entitlementsUserIdProvider);
    final entitlementAsync = ref.watch(entitlementsProvider(userId));
    final entitlement = entitlementAsync.valueOrNull;
    final isPremium = entitlement?.isPremium ?? false;
    final checking = entitlementAsync.isLoading || !entitlementAsync.hasError;

    final rows = <Widget>[
      if (entitlement == null) ...[
        if (!widget.errorCovered)
          ListRow(
            icon: LucideIcons.crown300,
            label: tr('settings.subscription.row'),
            subline: tr(
              checking
                  ? 'settings.subscription.checking'
                  : 'settings.subscription.loadError',
            ),
            busy: checking,
            onTap: () => _retryLookup(userId, entitlementAsync),
          ),
      ] else
        ListRow(
          icon: LucideIcons.crown300,
          label: tr('settings.subscription.row'),
          subline: _statusSubline(context, entitlement),
          showChevron: true,
          onTap: () => context.push('/paywall'),
        ),
    ];

    if (isPremium &&
        entitlement?.hasActiveSubscription == true &&
        entitlement?.managementUrl != null) {
      rows.add(
        ListRow(
          icon: LucideIcons.externalLink300,
          label: tr('settings.subscription.manage'),
          onTap:
              () =>
                  openStoreSubscriptions(context, entitlement!.managementUrl!),
        ),
      );
    }

    rows.add(
      ListRow(
        icon: LucideIcons.refreshCw300,
        label: tr('settings.subscription.restore'),
        busy: _restoring,
        onTap: _restore,
      ),
    );

    return SettingsGroup(
      label: tr('settings.subscription.groupLabel'),
      children: rows,
    );
  }

  String _statusSubline(BuildContext context, EntitlementState value) {
    if (value.isLifetime) return tr('settings.subscription.statusLifetime');
    if (value.isPremium) {
      final date = value.expiresAt;
      if (date == null) {
        return tr(
          'settings.subscription.statusPremium',
          namedArgs: {'date': ''},
        ).trim();
      }
      final formatted = context.regional.datedDay(date.toLocal());
      return tr(
        value.willRenew
            ? 'settings.subscription.statusPremium'
            : 'settings.subscription.statusPremiumCancelled',
        namedArgs: {'date': formatted},
      );
    }
    return tr('settings.subscription.statusFree');
  }

  void _retryLookup(String? userId, AsyncValue<EntitlementState> current) {
    if (current.isLoading) return;
    ref.read(entitlementsProvider(userId).notifier).refresh();
  }

  Future<void> _restore() async {
    if (_restoring) return;
    setState(() => _restoring = true);
    final purchases = ref.read(purchasesServiceProvider);
    if (!purchases.purchasesAvailable) {
      if (mounted) {
        setState(() => _restoring = false);
        showTopToast(
          context,
          tr('paywall.unavailableBody'),
          variant: TopToastVariant.error,
        );
      }
      return;
    }

    final userId = ref.read(currentSessionProvider)?.user.id;
    final restoreAttempt =
        userId == null
            ? const RestoreAttempt(RestoreOutcome.error)
            : await purchases.restorePurchases(userId);
    if (!mounted) return;
    if (userId != ref.read(currentSessionProvider)?.user.id) {
      setState(() => _restoring = false);
      return;
    }
    switch (restoreAttempt.outcome) {
      case RestoreOutcome.restored:
        break;
      case RestoreOutcome.nothingToRestore:
        _finishRestore(tr('paywall.restoreNothing'));
        return;
      case RestoreOutcome.accountConflict:
        _finishRestore(tr('paywall.restoreAccountConflict'));
        return;
      case RestoreOutcome.error:
        _finishRestore(tr('paywall.restoreError'));
        return;
    }

    final premium =
        await ref
            .read(entitlementsProvider(userId).notifier)
            .pollUntilPremium();
    if (!mounted) return;
    if (userId != ref.read(currentSessionProvider)?.user.id) {
      setState(() => _restoring = false);
      return;
    }

    setState(() => _restoring = false);
    showTopToast(
      context,
      premium
          ? tr(
            'settings.subscription.statusPremium',
            namedArgs: {'date': ''},
          ).trim()
          : tr('paywall.verifyPending'),
      variant: TopToastVariant.success,
    );
  }

  void _finishRestore(String message) {
    setState(() => _restoring = false);
    showTopToast(context, message, variant: TopToastVariant.error);
  }
}
