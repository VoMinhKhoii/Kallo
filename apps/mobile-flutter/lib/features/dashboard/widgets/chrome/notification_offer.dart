import 'dart:async';

import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../services/push/push_service.dart';
import '../../../../shared/widgets/dialog/kallo_confirm.dart';

class NotificationOffer extends ConsumerStatefulWidget {
  const NotificationOffer({required this.child, super.key});

  final Widget child;

  @override
  ConsumerState<NotificationOffer> createState() => _NotificationOfferState();
}

class _NotificationOfferState extends ConsumerState<NotificationOffer> {
  late final GoRouterDelegate? _routes;

  @override
  void initState() {
    super.initState();
    _routes = GoRouter.maybeOf(context)?.routerDelegate;
    _routes?.addListener(_offerAfterFrame);
    _offerAfterFrame();
  }

  @override
  void dispose() {
    _routes?.removeListener(_offerAfterFrame);
    super.dispose();
  }

  void _offerAfterFrame() =>
      WidgetsBinding.instance.addPostFrameCallback((_) => unawaited(_offer()));

  bool get _dashboardInFront {
    final location = _routes?.currentConfiguration.uri.path;
    return mounted &&
        (location == null || location == '/dashboard') &&
        TickerMode.valuesOf(context).enabled &&
        !Navigator.of(context, rootNavigator: true).canPop();
  }

  Future<void> _offer() async {
    if (!_dashboardInFront) return;
    final push = ref.read(pushServiceProvider);
    final taken = await push.takeFirstOpenOffer(
      stillShown: () => _dashboardInFront,
    );
    if (!taken || !mounted) return;
    push.offerIsOpen = true;
    final accepted = await showKalloConfirm(
      context,
      title: tr('notifications.offer.title'),
      description: tr('notifications.offer.description'),
      confirmLabel: tr('notifications.offer.confirm'),
      cancelLabel: tr('notifications.offer.cancel'),
    );
    push.offerIsOpen = false;
    if (accepted) await push.askPermission();
  }

  @override
  Widget build(BuildContext context) => widget.child;
}
