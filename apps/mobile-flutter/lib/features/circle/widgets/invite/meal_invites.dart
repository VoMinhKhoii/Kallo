import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../shared/widgets/feedback/adjacent_retry.dart';
import '../../../../shared/widgets/typography/section_header_row.dart';
import '../../../../theme/calm_tokens.dart';
import '../../../../theme/kallo_theme.dart';
import '../../data/circle_providers.dart';
import 'deck/invite_deck.dart';
import '../../data/requested_invite/requested_invite.dart';

/// The Circle inbox: pending copy/split offers addressed to me. Renders nothing
/// when empty. Mirrors the web `MealInvites`.
class MealInvitesSection extends ConsumerWidget {
  const MealInvitesSection({super.key, this.showLoadError = true});

  final bool showLoadError;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    // Without offers from anyone the viewer has just blocked: the server
    // refuses taking one anyway (the block ended the friendship the claim
    // re-checks), so a card left up would only offer an Accept that fails.
    final inbox = ref.watch(inviteInboxProvider);
    ref.listen(requestedInviteProvider, (_, request) {
      if (request != null) Scrollable.maybeOf(context)?.position.jumpTo(0);
    });
    return inbox.when(
      loading: () => const SizedBox.shrink(),
      error:
          (_, __) =>
              !showLoadError
                  ? const SizedBox.shrink()
                  : Padding(
                    padding: const EdgeInsets.symmetric(
                      vertical: KalloSpacing.sp3,
                    ),
                    child: Center(
                      child: AdjacentRetry(
                        message: tr('groups.invites.loadError'),
                        busy: inbox.isLoading,
                        onRetry: () => ref.invalidate(mealShareInvitesProvider),
                      ),
                    ),
                  ),
      data: (inbox) {
        final (offers: invites, :requestedGone) = inbox;
        if (invites.isEmpty && !requestedGone) return const SizedBox.shrink();
        final title = tr(
          requestedGone ? 'groups.invites.others' : 'groups.invites.title',
        );
        return Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const SizedBox(height: KalloSpacing.sp3),
            if (requestedGone) ...[
              Semantics(
                liveRegion: true,
                child: Text(
                  tr('groups.invites.requestedGone'),
                  style: dashBody(),
                ),
              ),
              const SizedBox(height: KalloSpacing.sp4),
            ],
            // Mixed-case group label, not the retired uppercase eyebrow
            // (native pass, 2026-08-31): this reads as the quiet tier above a
            // card, the same as "Today" over the day group below it.
            // The offers render as a deck, so only the front one is on screen.
            // The label is the one place that says how many are waiting.
            if (invites.isNotEmpty) ...[
              GroupLabel(
                invites.length > 1
                    ? '$title '
                        '${tr('groups.invites.waiting', namedArgs: {'count': '${invites.length}'})}'
                    : title,
              ),
              const SizedBox(height: KalloSpacing.sp3),
              InviteDeck(invites: invites),
              const SizedBox(height: KalloSpacing.sp3),
            ],
          ],
        );
      },
    );
  }
}
