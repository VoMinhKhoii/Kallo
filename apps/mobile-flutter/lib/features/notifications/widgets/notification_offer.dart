import 'dart:async';

import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../services/push/push_service.dart';
import '../../../shared/widgets/dialog/kallo_confirm.dart';

class NotificationOffer extends ConsumerStatefulWidget {
  const NotificationOffer({required this.child, super.key});

  final Widget child;

  @override
  ConsumerState<NotificationOffer> createState() => _NotificationOfferState();
}

class _NotificationOfferState extends ConsumerState<NotificationOffer> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => unawaited(_offer()));
  }

  bool get _dashboardInFront =>
      mounted &&
      TickerMode.valuesOf(context).enabled &&
      !Navigator.of(context, rootNavigator: true).canPop();

  Future<void> _offer() async {
    if (!_dashboardInFront) return;
    final push = ref.read(pushServiceProvider);
    if (!await push.takeFirstOpenOffer() || !mounted) return;
    final accepted = await showKalloConfirm(
      context,
      title: tr('notifications.offer.title'),
      description: tr('notifications.offer.description'),
      confirmLabel: tr('notifications.offer.confirm'),
      cancelLabel: tr('notifications.offer.cancel'),
    );
    if (accepted) await push.askPermission();
  }

  @override
  Widget build(BuildContext context) => widget.child;
}
