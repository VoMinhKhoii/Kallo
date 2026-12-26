import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../models/profile/heatmap.dart';
import '../../../../shared/widgets/sheet/kallo_sheet.dart';
import '../../../../theme/kallo_theme.dart';
import '../../../../shell/nav/nav_actions.dart' show openLogging;
import '../../../logging/data/handoff_slots.dart';
import '../../../logging/data/mutations/day_completion_mutation.dart';
import '../../data/dashboard_providers.dart';
import '../../data/logging_day.dart';
import 'ask_fully_logged.dart';
import 'awaiting_day_actions.dart';
import 'awaiting_day_details.dart';
import 'awaiting_day_header.dart';
import '../../../../shared/regional/regional.dart';

Future<void> showAwaitingDaySheet(
  BuildContext context, {
  required DashboardArgs args,
  required List<HeatmapCell> cells,
  required ValueChanged<HeatmapCell> onSkip,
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
          onSkip: onSkip,
          onDay: onDay,
          onDone: onDone,
        ),
  );
}

class _AwaitingDaySheet extends ConsumerStatefulWidget {
  const _AwaitingDaySheet({
    required this.args,
    required this.cells,
    required this.onSkip,
    required this.onDay,
    required this.onDone,
  });

  /// The dashboard's own args — today's date, which keys the heatmap.
  final DashboardArgs args;
  final List<HeatmapCell> cells;
  final ValueChanged<HeatmapCell> onSkip;
  final ValueChanged<HeatmapCell>? onDay;
  final VoidCallback? onDone;

  @override
  ConsumerState<_AwaitingDaySheet> createState() => _AwaitingDaySheetState();
}

class _AwaitingDaySheetState extends ConsumerState<_AwaitingDaySheet> {
  bool _pending = false;
  int _index = 0;
  final _content = GlobalKey();
  double _tallest = 0;

  HeatmapCell get _cell => widget.cells[_index];

  Future<void> _ask() async {
    final answer = await askFullyLogged(context);
    if (answer == null || !mounted) return;
    answer == DayAnswer.skip ? _skip() : await _confirm();
  }

  void _skip() {
    if (!(ModalRoute.of(context)?.isCurrent ?? false)) return;
    HapticFeedback.lightImpact();
    widget.onSkip(_cell);
    _next();
  }

  Future<void> _confirm() async {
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
      scope.invalidate(dashboardBundleProvider(widget.args));
      scope.invalidate(heatmapProvider(widget.args));
    }
    if (!mounted) return;
    if (!ok) {
      setState(() => _pending = false);
      return;
    }
    // A swipe-away still animating leaves this state mounted with its route
    // already popped; popping again would take the screen beneath with it.
    if (!(ModalRoute.of(context)?.isCurrent ?? false)) return;
    _next();
  }

  void _next() {
    if (_index + 1 < widget.cells.length) {
      final height = _content.currentContext?.size?.height ?? 0;
      setState(() {
        _tallest = math.max(_tallest, height);
        _index++;
        _pending = false;
      });
      widget.onDay?.call(_cell);
      return;
    }
    widget.onDone?.call();
    Navigator.of(context).pop();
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
    final cell = _cell;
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
      child: ConstrainedBox(
        key: _content,
        constraints: BoxConstraints(minHeight: _tallest),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Flexible(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  AwaitingDayHeader(
                    title: title,
                    pending: _pending,
                    onSkip: _skip,
                  ),
                  Flexible(
                    child: AwaitingDayDetails(
                      key: ValueKey(cell.date),
                      calories: cell.calories,
                      day: day,
                      onRetry: () => ref.invalidate(dayQuery),
                    ),
                  ),
                ],
              ),
            ),
            AwaitingDayActions(
              meals: meals,
              pending: _pending,
              onConfirm: _ask,
              onAddMissed: _addMissed,
            ),
          ],
        ),
      ),
    );
  }
}
