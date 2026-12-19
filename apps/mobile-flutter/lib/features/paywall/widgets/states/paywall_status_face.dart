import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../shared/data/surface_cast.dart';
import '../../../../shared/widgets/brand/surface_illustration.dart';
import '../../../../shared/widgets/surface/kallo_button.dart';
import '../../../../theme/calm_tokens.dart';
import '../../../../theme/kallo_theme.dart';
import '../../data/paywall_controller.dart';
import '../../logic/paywall_result.dart';

class PaywallStatusFace extends ConsumerWidget {
  const PaywallStatusFace({required this.status, super.key});

  final PaywallStatus status;

  static const checkKey = ValueKey('paywall-status-check');

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final busy = ref.watch(
      paywallControllerProvider.select((state) => state.pendingAction != null),
    );
    final short = MediaQuery.sizeOf(context).height < 600;
    final (kind, key, action) = switch (status) {
      PaywallStatus.unconfirmed => (
        SurfaceKind.empty,
        'unconfirmed',
        'paywall.status.checkPlan',
      ),
      PaywallStatus.paymentPending => (
        SurfaceKind.offline,
        'paymentPending',
        'paywall.status.checkAgain',
      ),
      PaywallStatus.activating => (
        SurfaceKind.error,
        'activating',
        'paywall.status.checkAgain',
      ),
    };
    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        SurfaceIllustration(
          area: SurfaceArea.system,
          kind: kind,
          height: short ? 88 : 120,
        ),
        const SizedBox(height: KalloSpacing.sp5),
        Semantics(
          header: true,
          liveRegion: true,
          child: Text(
            tr('paywall.status.$key.title'),
            style: kSheetTitle(),
            textAlign: TextAlign.center,
          ),
        ),
        const SizedBox(height: KalloSpacing.sp1_5),
        Text(
          tr('paywall.status.$key.body'),
          style: dashBody(color: kInkMuted),
          textAlign: TextAlign.center,
        ),
        const SizedBox(height: KalloSpacing.sp6),
        KalloButton(
          key: checkKey,
          title: tr(action),
          variant: KalloButtonVariant.cta,
          loading: busy,
          onPressed: busy ? null : () => _check(context, ref),
        ),
      ],
    );
  }

  Future<void> _check(BuildContext context, WidgetRef ref) async {
    final result =
        await ref.read(paywallControllerProvider.notifier).retryActivation();
    if (context.mounted) handlePaywallResult(context, result);
  }
}
