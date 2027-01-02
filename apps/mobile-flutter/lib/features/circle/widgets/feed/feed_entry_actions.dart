import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:kallo_icons/kallo_icons.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../../../models/social/circle.dart';
import '../../../../shared/widgets/toast/top_toast.dart';
import '../../data/feed_mutations.dart';
import 'feed_action_button.dart';

class FeedEntryActions extends ConsumerStatefulWidget {
  const FeedEntryActions({
    required this.entry,
    required this.onReply,
    this.scope,
    super.key,
  });

  final CircleFeedEntry entry;

  /// The feed this post was read from, passed to the reaction mutation so the
  /// heart lands in THIS feed's cache even when the Circle tab has another
  /// one selected.
  final String? scope;

  /// Opens the reply composer. Reply lives in this row rather than under the
  /// replies list so that both affordances read as one interaction
  /// system; the thread page's `ThreadComposer` owns the composer itself.
  final VoidCallback onReply;

  @override
  ConsumerState<FeedEntryActions> createState() => _FeedEntryActionsState();
}

class _FeedEntryActionsState extends ConsumerState<FeedEntryActions> {
  /// Guard ONLY — never read in `build`, so it is mutated plainly rather than
  /// through `setState`. The heart stays lit and enabled for the whole round
  /// trip (the dim read as the like failing), so there is nothing on screen
  /// for a rebuild to change; two `setState`s per tap rebuilt the whole action
  /// row for no visual difference.
  bool _toggling = false;

  ProviderContainer get _container =>
      ProviderScope.containerOf(context, listen: false);

  Future<void> _toggle() async {
    if (_toggling) return;
    HapticFeedback.lightImpact();
    _toggling = true;
    try {
      await toggleShareReaction(
        _container,
        widget.entry.meal.shareId,
        scope: widget.scope,
      );
    } catch (_) {
      if (mounted) {
        showTopToast(
          context,
          tr('groups.feed.reactionError'),
          variant: TopToastVariant.error,
        );
      }
    } finally {
      _toggling = false;
    }
  }

  @override
  Widget build(BuildContext context) {
    final reactions = widget.entry.reactions;
    // No leading inset on the first action: its 44pt box starts at the content
    // column and the glyph sits flush with the meal text above, which is what
    // the canvas' -12 left margin buys. The box still extends its full width
    // to the right, so nothing is taken off the target to get there.
    return Wrap(
      crossAxisAlignment: WrapCrossAlignment.center,
      children: [
        FeedActionButton(
          // NEVER `_toggling ? null : _toggle`. The like is already optimistic
          // (`toggleReactionLocal` runs before the request), so disabling the
          // button turned the heart red and instantly greyed it — [Opacity] at
          // 0.5 for the whole round trip, up to the 15s mutation timeout —
          // then snapped it back. `_toggle`'s own `_toggling` guard debounces
          // the second tap, so nothing is lost by staying enabled, and an
          // enabled pressable still enters the gesture arena and claims its
          // pointer (`kallo_pressable.dart`, *Nesting*) rather than letting a
          // double tap fall through to the post underneath.
          onTap: _toggle,
          icon: LucideIcons.heart300,
          activeIcon: FilledIcons.heart,
          // The name is SPOKEN — the visible text beside the glyph is a bare
          // count — and the state rides the same node, so the heart announces
          // as one "Heart, 2, button" that is on or off.
          semanticLabel: tr('groups.feed.heart'),
          toggled: reactions.mine,
          // Zero prints nothing, exactly as the reply glyph's count does: an
          // unhearted post carried a literal "0" beside the outline, so a
          // fresh post opened reading "0" and "no replies" as its two loudest
          // characters. The spoken name still says "Heart".
          label: reactions.count > 0 ? '${reactions.count}' : null,
          alignment: Alignment.centerLeft,
        ),
        FeedActionButton(
          onTap: widget.onReply,
          icon: LucideIcons.messageCircle300,
          semanticLabel: tr('groups.feed.reply'),
          // The count rides the glyph exactly as the heart's does — that IS
          // the reply count now that the card shows no replies under the
          // post. Zero prints nothing: an empty thread is the common case and
          // a "0" beside every bubble is noise, not information.
          label:
              widget.entry.repliesTotal > 0
                  ? '${widget.entry.repliesTotal}'
                  : null,
        ),
      ],
    );
  }
}
