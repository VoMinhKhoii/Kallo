import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';

import '../../../../shared/logic/display_format.dart';
import '../../../../shared/widgets/list/grouped_list_card.dart';
import '../../../../shared/widgets/sheet/kallo_sheet.dart';
import '../../../../shared/widgets/sheet/kallo_sheet_header.dart';
import '../../../../shared/widgets/sheet/sheet_capsule_button.dart';
import '../../../../theme/calm_tokens.dart';
import '../../../../theme/kallo_colors.dart';
import '../../../../theme/kallo_motion.dart';
import '../../../../theme/kallo_theme.dart';
import '../../logic/meal_edit/meal_edit_draft.dart';
import '../../logic/rounding/rounded_rows.dart' show roundToTotal;
import '../../logic/serving_ladder.dart';
import 'meal_edit_dish_section.dart';
import 'meal_edit_stepper_row.dart';
import 'meal_edit_summary.dart';

Future<void> showMealEditSheet(
  BuildContext context, {
  required MealEditDraft draft,
  required String commitLabel,
  required Future<void> Function(MealEditDraft draft) onCommit,
  String? openOnDish,
}) => showNhamSheet<void>(
  context,
  builder:
      (_) => MealEditSheet(
        draft: draft,
        commitLabel: commitLabel,
        onCommit: onCommit,
        openOnDish: openOnDish,
      ),
);

/// The whole meal on top — its calories, bar and legend, and a Whole meal
/// stepper — then every dish with its own Servings, Amount and Size.
class MealEditSheet extends StatefulWidget {
  const MealEditSheet({
    super.key,
    required this.draft,
    required this.commitLabel,
    required this.onCommit,
    this.openOnDish,
  });

  /// The dish tapped on the card, which the sheet opens scrolled to.
  final String? openOnDish;

  final MealEditDraft draft;
  final String commitLabel;
  final Future<void> Function(MealEditDraft draft) onCommit;

  @override
  State<MealEditSheet> createState() => _MealEditSheetState();
}

enum _SaveState { idle, saving, unconfirmed }

class _MealEditSheetState extends State<MealEditSheet> {
  late MealEditDraft _draft = widget.draft;
  _SaveState _state = _SaveState.idle;
  bool get _saving => _state == _SaveState.saving;

  /// The dish the sheet was opened onto. It may sit below the first
  /// screenful, so the sheet scrolls it into view once laid out — otherwise
  /// the user taps "≈ medium bowl" and sees the summary.
  final GlobalKey _dishTarget = GlobalKey();

  @override
  void initState() {
    super.initState();
    if (widget.openOnDish == null) return;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      final target = _dishTarget.currentContext;
      if (target == null || !mounted) return;
      Scrollable.ensureVisible(
        target,
        alignment: 0.1,
        duration: KalloMotion.page,
        curve: KalloEase.decelerate,
      );
    });
  }

  Future<void> _commit() async {
    if (_saving) return;
    setState(() => _state = _SaveState.saving);
    try {
      await widget.onCommit(_draft);
      if (mounted) Navigator.of(context).pop();
    } catch (_) {
      if (!mounted) return;
      setState(() => _state = _SaveState.unconfirmed);
    }
  }

  void _set(MealEditDraft next) => setState(() {
    _draft = next;
    _state = _SaveState.idle;
  });

  @override
  Widget build(BuildContext context) {
    final locale = localeOf(context);
    final d = _draft;
    final dishKcal = roundToTotal([
      for (final dish in d.dishes) dish.totals.kcal,
    ], d.totals.kcal);
    // A save in flight holds the sheet: a drag or a barrier tap mid-request
    // would throw the edits away if the request then failed.
    return PopScope(
      canPop: !_saving,
      child: KalloSheetSurface(
        // The dishes sit in white grouped cards, so the sheet paints the canvas
        // and the cards separate by surface, as they do on a page.
        color: kPage,
        constraints: BoxConstraints(
          maxHeight: MediaQuery.sizeOf(context).height * 0.92,
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            KalloSheetHeader(
              title: 'logging.mealEdit.title'.tr(),
              closeEnabled: !_saving,
              trailing: SheetCapsuleButton(
                label: widget.commitLabel,
                busy: _saving,
                onTap: _commit,
              ),
            ),
            if (_state == _SaveState.unconfirmed)
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 6, 16, 8),
                child: Semantics(
                  liveRegion: true,
                  child: Text(
                    'logging.mealEdit.saveUnconfirmed'.tr(),
                    textAlign: TextAlign.center,
                    style: dashMeta(color: KalloColors.danger),
                  ),
                ),
              ),
            Flexible(
              child: SingleChildScrollView(
                padding: EdgeInsets.fromLTRB(
                  KalloSpacing.sp4,
                  KalloSpacing.sp2,
                  KalloSpacing.sp4,
                  MediaQuery.paddingOf(context).bottom + KalloSpacing.sp6,
                ),
                child: AbsorbPointer(
                  absorbing: _saving,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      MealEditSummary(totals: d.totals),
                      const SizedBox(height: KalloSpacing.sp5),
                      GroupedListCard(
                        separatorInset: 0,
                        children: [
                          MealEditStepperRow(
                            label: 'logging.mealEdit.wholeMeal'.tr(),
                            value: formatServingTimes(d.whole, locale),
                            minusLabel: 'logging.mealEdit.lessWhole'.tr(),
                            plusLabel: 'logging.mealEdit.moreWhole'.tr(),
                            onMinus:
                                canStepServingMultiplier(d.whole, -1)
                                    ? () => _set(d.stepWhole(-1))
                                    : null,
                            onPlus: () => _set(d.stepWhole(1)),
                          ),
                        ],
                      ),
                      for (final (i, dish) in d.dishes.indexed)
                        MealEditDishSection(
                          key:
                              dish.key == widget.openOnDish
                                  ? _dishTarget
                                  : ValueKey(dish.key),
                          draft: d,
                          dish: dish,
                          kcal: dishKcal[i],
                          onDraft: _set,
                        ),
                    ],
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
