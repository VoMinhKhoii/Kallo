/// The days waiting to be confirmed, one after another: each day's meals, and
/// the one-way "Mình ăn đủ rồi" the logging feed offers.
///
/// Two honest answers sit under the meals: something is missing (open that
/// day's logging to add it), or that's everything — the same one-way mark,
/// behind the same "are you sure?" the logging feed asks.
library;

import 'dart:math' as math;

import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../models/profile/heatmap.dart';
import '../../../../shared/logic/display_format.dart';
import '../../../../shared/widgets/sheet/kallo_sheet.dart';
import '../../../../shared/widgets/sheet/kallo_sheet_header.dart';
import '../../../../theme/calm_tokens.dart';
import '../../../../theme/kallo_theme.dart';
import '../../../../shell/nav/nav_actions.dart' show openLogging;
import '../../../logging/data/handoff_slots.dart';
import '../../../logging/data/mutations/day_completion_mutation.dart';
import '../../../logging/widgets/actions/confirm_day_complete.dart';
import '../../data/dashboard_providers.dart';
import '../../data/logging_day.dart';
import 'awaiting_day_actions.dart';
import 'awaiting_day_meals.dart';
import '../../../../shared/regional/regional.dart';

Future<void> showAwaitingDaySheet(
  BuildContext context, {
  required DashboardArgs args,
  required List<HeatmapCell> cells,
  ValueChanged<HeatmapCell>? onDay,
  VoidCallback? onDone,
}) {
  HapticFeedback.lightImpact();
  return showNhamSheet<void>(
    context,
    builder:
        (_) => _AwaitingDaySheet(
          args: args,
          cells: cells,
          onDay: onDay,
          onDone: onDone,
        ),
  );
}

class _AwaitingDaySheet extends ConsumerStatefulWidget {
  const _AwaitingDaySheet({
    required this.args,
    required this.cells,
    required this.onDay,
    required this.onDone,
  });

  /// The dashboard's own args — today's date, which keys the heatmap.
  final DashboardArgs args;
  final List<HeatmapCell> cells;
  final ValueChanged<HeatmapCell>? onDay;
  final VoidCallback? onDone;

  @override
  ConsumerState<_AwaitingDaySheet> createState() => _AwaitingDaySheetState();
}

class _AwaitingDaySheetState extends ConsumerState<_AwaitingDaySheet> {
  bool _pending = false;
  int _index = 0;

  HeatmapCell get _cell => widget.cells[_index];

  @override
  void initState() {
    super.initState();
    widget.onDay?.call(_cell);
  }

  Future<void> _confirm() async {
    final confirmed = await confirmDayComplete(
      context,
      calories: (_cell.calories ?? 0).round(),
    );
    if (!confirmed || !mounted) return;
    setState(() => _pending = true);
    // Captured before the await: the user can swipe the sheet away while the
    // request is in flight, and the heatmap must still refresh after.
    final scope = ProviderScope.containerOf(context, listen: false);
    final ok = await markDayComplete(
      context,
      userId: widget.args.userId,
      date: _cell.date,
    );
    if (ok) {
      // markDayComplete refreshes the surfaces keyed on the MARKED day; the
      // heatmap is keyed on today, so it is refreshed here or the cell keeps
      // its ring.
      scope.invalidate(dashboardBundleProvider(widget.args));
      scope.invalidate(heatmapProvider(widget.args));
    }
    if (!mounted) return;
    if (!ok) {
      setState(() => _pending = false);
      return;
    }
    if (_index + 1 < widget.cells.length) {
      setState(() {
        _index++;
        _pending = false;
      });
      widget.onDay?.call(_cell);
      return;
    }
    widget.onDone?.call();
    // A swipe-away still animating leaves this state mounted with its route
    // already popped; popping again would take the screen beneath with it.
    if (ModalRoute.of(context)?.isCurrent ?? false) {
      Navigator.of(context).pop();
    }
  }

  /// Parks the day for the logging screen to claim, then opens it — the
  /// handshake `goToLoggingDay` uses, since the feed may be parked elsewhere.
  void _addMissed() {
    ref.read(pendingLoggingDayProvider.notifier).state = _cell.date;
    final router = GoRouter.of(context);
    Navigator.of(context).pop();
    openLogging(router);
  }

  @override
  Widget build(BuildContext context) {
    final locale = localeOf(context);
    final cell = _cell;
    final calories = formatCount((cell.calories ?? 0).round(), locale);
    final dayQuery = dashboardDayProvider((
      userId: widget.args.userId,
      date: cell.date,
    ));
    final day = ref.watch(dayQuery);
    final title = context.regional.fullDay(DateTime.parse(cell.date));

    final meals = day.valueOrNull?.persistedMeals ?? const <PersistedMeal>[];

    // Only the meals scroll: the total and the button stay pinned under them,
    // so a long day never hides what the user is confirming.
    return KalloSheetSurface(
      constraints: BoxConstraints(
        maxHeight: MediaQuery.sizeOf(context).height * 0.9,
      ),
      padding: EdgeInsets.only(
        left: KalloSpacing.sp4,
        right: KalloSpacing.sp4,
        bottom: math.max(
          MediaQuery.viewPaddingOf(context).bottom,
          KalloSpacing.sp4,
        ),
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          KalloSheetHeader(title: title, closeEnabled: !_pending),
          Flexible(
            child: SingleChildScrollView(
              key: ValueKey(cell.date),
              physics: const ClampingScrollPhysics(),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Text(
                    'logging.feedArea.partialDayNotice.confirmBody'.tr(
                      namedArgs: {'calories': calories},
                    ),
                    style: dashMeta(color: kInkMuted),
                  ),
                  AwaitingDayMealsBody(
                    day: day,
                    onRetry: () => ref.invalidate(dayQuery),
                  ),
                ],
              ),
            ),
          ),
          AwaitingDayTotal(meals: meals),
          const SizedBox(height: KalloSpacing.sp4),
          AwaitingDayActions(
            pending: _pending,
            onConfirm: _confirm,
            onAddMissed: _addMissed,
          ),
        ],
      ),
    );
  }
}
