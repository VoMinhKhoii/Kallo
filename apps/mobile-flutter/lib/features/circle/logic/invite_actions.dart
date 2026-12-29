import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../models/http/api_error.dart';
import '../../../models/social/circle.dart';
import '../../../services/billing/feature_lock.dart';
import '../../../shared/widgets/dialog/kallo_confirm.dart';
import '../../../shared/widgets/toast/top_toast.dart';
import '../../logging/logic/open_logging_day.dart';
import '../../privacy/logic/auto_share_gate.dart';
import '../data/circle_providers.dart' show mealShareInvitesProvider;
import '../data/invite_mutations.dart';
import '../data/requested_invite/requested_invite.dart';

enum InviteResponse { accept, dismiss }

enum InviteOutcome { resolved, gone, failed }

/// What a meal-share offer does when you act on it — the side effects, out of
/// the card that draws it.
///
/// Both answer resolved or gone when the card is on its way out, and failed
/// when the card should re-enable itself. Errors are
/// reported here rather than rethrown, because every caller reports them the
/// same way and the difference that matters (a 402 goes to the paywall) is a
/// detail of this layer, not of the widget.

/// Take the offer: log the copy, or — for a cheat occasion — reopen the
/// sender's sliders so the recipient sets their own amounts.
///
/// Either way this ends on the logging feed at the day the meal belongs to.
/// The copy carries the SOURCE meal's instant, so that is usually not today,
/// and a toast alone would point at a day the user is not looking at.
Future<InviteOutcome> takeInviteOffer(
  BuildContext context,
  WidgetRef ref,
  MealShareInvite invite,
) async {
  final container = ProviderScope.containerOf(context, listen: false);
  final request = container.read(requestedInviteProvider);
  try {
    if (invite.isCheat) {
      // Nobody can say what I ate from where THEY put the sliders, so this
      // stages their spec for me to adjust — it logs nothing yet.
      final loggedAt = await stageCheatMealShareInvite(container, invite.id);
      container.read(requestedInviteProvider.notifier).finish(request);
      if (!context.mounted) return InviteOutcome.resolved;
      goToLoggingDay(context, ref, loggedAt);
      return InviteOutcome.resolved;
    }
    if (!await ensureAutoShareChoice(context, ref)) {
      return InviteOutcome.failed;
    }
    if (!context.mounted) return InviteOutcome.failed;
    final loggedAt = await acceptMealShareInvite(container, invite.id);
    container.read(requestedInviteProvider.notifier).finish(request);
    if (!context.mounted) return InviteOutcome.resolved;
    showTopToast(context, tr('groups.invites.accepted'));
    goToLoggingDay(context, ref, loggedAt);
    return InviteOutcome.resolved;
  } catch (error) {
    if (_isGone(error)) {
      container.invalidate(mealShareInvitesProvider);
      container.read(requestedInviteProvider.notifier).finish(request);
      if (context.mounted) _reportGone(context);
      return InviteOutcome.gone;
    }
    if (!context.mounted) return InviteOutcome.failed;
    // Taking a cheat offer is gated (confirming a cheat meal always was), so
    // a 402 belongs at the paywall rather than in a "try again" toast for
    // something that can never succeed.
    if (!handledFeatureLock(context, error)) {
      _reportFailure(context);
    }
    return InviteOutcome.failed;
  }
}

/// Decline the offer. Deliberately silent on success — a dismiss says nothing
/// to the sender and needs to say nothing to the reader either.
Future<InviteOutcome> dismissInviteOffer(
  BuildContext context,
  String inviteId,
) async {
  final container = ProviderScope.containerOf(context, listen: false);
  final request = container.read(requestedInviteProvider);
  try {
    await dismissMealShareInvite(container, inviteId);
    container.read(requestedInviteProvider.notifier).finish(request);
    return InviteOutcome.resolved;
  } catch (error) {
    if (_isGone(error)) {
      container.invalidate(mealShareInvitesProvider);
      container.read(requestedInviteProvider.notifier).finish(request);
      if (context.mounted) _reportGone(context);
      return InviteOutcome.gone;
    }
    if (context.mounted) _reportFailure(context);
    return InviteOutcome.failed;
  }
}

bool _isGone(Object error) =>
    error is ApiError && error.code == 'NOT_FOUND' && error.status == 404;

void _reportGone(BuildContext context) => showTopToast(
  context,
  tr('groups.invites.gone'),
  variant: TopToastVariant.info,
);

/// Ask before acting on an offer. Both answers are hard to take back from the
/// reader's side: accepting writes a meal into their diary (on the day it was
/// EATEN, usually not today) or spends a cheat offer on a slider card, and
/// dismissing removes it until the sender shares it again. The dismiss copy
/// says exactly that, so the reader knows the sender is not told and that it
/// is not permanent. The web twin is `invite-confirm-dialog.tsx`.
///
/// Returns false for every way out that is not the affirmative.
Future<bool> confirmInviteResponse(
  BuildContext context,
  MealShareInvite invite, {
  required bool dismiss,
}) {
  final kind =
      dismiss
          ? 'dismiss'
          : invite.isCheat
          ? 'acceptCheat'
          : 'accept';
  return showKalloConfirm(
    context,
    title: tr('groups.invites.confirm.${kind}Title'),
    description: tr(
      'groups.invites.confirm.${kind}Description',
      namedArgs: {'name': invite.from.label},
    ),
    confirmLabel: tr('groups.invites.confirm.${kind}Action'),
    cancelLabel: tr('groups.invites.confirm.cancel'),
    destructive: dismiss,
  );
}

void _reportFailure(BuildContext context) => showTopToast(
  context,
  tr('groups.invites.error'),
  variant: TopToastVariant.error,
);
