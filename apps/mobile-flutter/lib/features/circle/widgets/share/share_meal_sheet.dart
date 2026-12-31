import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../shared/widgets/feedback/loading/async_load.dart';
import '../../../../shared/widgets/sheet/kallo_sheet.dart';
import '../../../../shared/widgets/sheet/kallo_sheet_header.dart';
import '../../../../theme/kallo_theme.dart';
import '../../../logging/data/logging_models.dart';
import '../../data/circle_providers.dart';
import '../states/friend_list_skeleton.dart';
import 'add_friend_row.dart';
import 'share_meal_body.dart';
import 'share_meal_draft.dart';
import 'share_meal_request.dart';
import 'share_meal_states.dart';
import 'share_meal_footer.dart';
import '../../data/local_blocks.dart';
import '../../../../models/http/access_loss.dart';
import '../../../../models/social/circle.dart';
import '../../../../shared/widgets/feedback/inline_retry.dart';

/// The sheet body. Opened through `showShareMealSheet`, which owns the
/// confirmation toast, the undo, and the send — all three outlive this widget,
/// so none of them can live here.
class ShareMealSheet extends ConsumerStatefulWidget {
  const ShareMealSheet({
    super.key,
    required this.meal,
    required this.onAddFriends,
  });

  final PersistedMeal meal;

  /// Closes this sheet and opens the add-friend flow. Owned by the opener:
  /// this sheet's context is gone the moment it pops.
  final VoidCallback onAddFriends;

  @override
  ConsumerState<ShareMealSheet> createState() => _ShareMealSheetState();
}

class _ShareMealSheetState extends ConsumerState<ShareMealSheet> {
  /// Opens on split, except a cheat meal: it can only be shared whole, and
  /// has no tabs to switch away from a split it could not send.
  late final _draft = ShareMealDraft(
    mode: widget.meal.isCheat ? 'whole' : 'split',
  );

  /// The lane holds its height so the footer never moves — not when the list
  /// is long, not when the tab changes. Six friends fit without scrolling it.
  static const double _laneHeight = AddFriendRow.height * 6;

  double? get _totalKcal => widget.meal.nutrition.caloriesKcal;

  static bool _verified(AsyncValue<List<CircleMember>> roster) =>
      roster.hasValue && !roster.hasError && !roster.isLoading;

  static List<CircleMember>? _accepted(AsyncValue<List<CircleMember>> roster) =>
      roster.valueOrNull?.where((m) => m.isAccepted).toList();

  List<CircleProfile> _missing(AsyncValue<List<CircleMember>> roster) =>
      _verified(roster) ? _draft.missingFrom(_accepted(roster)!) : const [];

  bool _canSubmit(AsyncValue<List<CircleMember>> roster) =>
      !_draft.isEmpty && _verified(roster) && _missing(roster).isEmpty;

  void _submit() {
    if (!_canSubmit(ref.read(visibleCircleFriendsProvider))) return;
    final isSplit = _draft.isSplit;
    // Hand the share back unsent; the caller holds it for the undo window.
    Navigator.of(context).pop(
      ShareMealRequest(
        mealId: widget.meal.id,
        friendUserIds: _draft.seated.map((p) => p.userId).toList(),
        isSplit: isSplit,
        // ALWAYS send the parts for a split, even an untouched even one.
        //
        // Skipping them on "even" looked like a safe optimisation and was not:
        // 20 is not divisible by 3, so the meter draws an even three-way split
        // as 7/7/6 (35/35/30) while the server's no-parts path divides 20 by 3
        // exactly. The user confirmed one allocation and the database stored a
        // different one. Sending what the meter shows makes the two agree by
        // construction, and the two-person case is 10/10 either way.
        myParts: isSplit ? _draft.parts.first : null,
        splits: isSplit ? _draft.splitsPayload() : null,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final viewInsets = MediaQuery.of(context).viewInsets.bottom;
    // 0.95, not the usual 0.9: the split tab with six friends is ~796pt, and
    // on a 844pt phone 0.9 made the list's last row scroll.
    final maxHeight = (MediaQuery.of(context).size.height - viewInsets) * 0.95;
    ref.listen(visibleCircleFriendsProvider, (_, next) {
      if (next.hasError && isAccessLoss(next.error) && !_draft.isEmpty) {
        setState(_draft.clear);
      }
    });
    final friendsAsync = ref.watch(visibleCircleFriendsProvider);
    final keepDraft =
        !_draft.isEmpty &&
        friendsAsync.hasError &&
        !isAccessLoss(friendsAsync.error);
    final missing = _missing(friendsAsync);

    return KalloSheetSurface(
      constraints: BoxConstraints(maxHeight: maxHeight),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          KalloSheetHeader(
            title: tr('groups.shareMeal.title'),
            subtitle: widget.meal.rawInput,
          ),
          Flexible(
            child: SingleChildScrollView(
              padding: const EdgeInsets.fromLTRB(
                KalloSpacing.sp4,
                KalloSpacing.sp2,
                KalloSpacing.sp4,
                0,
              ),
              child:
                  keepDraft
                      ? _body(
                        _accepted(friendsAsync) ?? const [],
                        laneStatus: InlineRetry(
                          message: tr('groups.shareMeal.rosterError'),
                          busy: friendsAsync.isLoading,
                          onRetry: () => ref.invalidate(circleFriendsProvider),
                        ),
                      )
                      : friendsAsync.gated(
                        (shown) => shown.when(
                          loading:
                              () => _body(
                                const [],
                                laneStatus: const LaneSkeleton(),
                              ),
                          error:
                              (_, __) => ShareMealErrorState(
                                onRetry:
                                    () => ref.invalidate(circleFriendsProvider),
                              ),
                          data: (members) {
                            final friends =
                                members.where((m) => m.isAccepted).toList();
                            if (friends.isEmpty && _draft.isEmpty) {
                              return ShareMealEmptyState(
                                onAddFriends: widget.onAddFriends,
                              );
                            }
                            return _body(friends);
                          },
                        ),
                      ),
            ),
          ),
          if (missing.isNotEmpty)
            ShareMealMissingNotice(name: missing.first.label),
          ShareMealFooter(
            seatedCount: _draft.seated.length,
            keptParts: _draft.keptParts,
            totalKcal: _totalKcal,
            canSubmit: _canSubmit(friendsAsync),
            onSubmit: _submit,
            onCancel: () => Navigator.of(context).pop(),
          ),
        ],
      ),
    );
  }

  Widget _body(List<CircleMember> friends, {Widget? laneStatus}) {
    return ShareMealBody(
      mode: _draft.mode,
      // Derived here rather than threaded in from every call
      // site: the sheet already holds the meal, and whether it
      // can be split is a fact about the meal, not a caller's
      // choice.
      allowSplit: !widget.meal.isCheat,
      seated: _draft.seated,
      parts: _draft.parts,
      totalKcal: _totalKcal,
      friends: friends,
      laneHeight: _laneHeight,
      onModeChanged: (m) => setState(() => _draft.mode = m),
      onPartsChanged: (p) => setState(() => _draft.parts = p),
      onRemoveSeat: (seat) => setState(() => _draft.removeSeat(seat)),
      onSplitEvenly: () => setState(_draft.splitEvenly),
      onAdd: (p) => setState(() => _draft.add(p)),
      laneStatus: laneStatus,
    );
  }
}
