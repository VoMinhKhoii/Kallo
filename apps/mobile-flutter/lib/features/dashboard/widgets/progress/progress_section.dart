import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../theme/kallo_motion.dart';
import '../../../../models/http/access_loss.dart';
import '../../../../models/profile/weight.dart';
import '../../data/dashboard_providers.dart';
import '../../data/weight_history_provider.dart';
import '../../logic/progress/day_span.dart';
import '../../logic/progress/progress_day.dart';
import '../../logic/progress/progress_history.dart';
import '../heatmap/awaiting_day_sheet.dart';
import 'page/progress_nav.dart';
import 'page/progress_page.dart';
import 'page/progress_pager.dart';
import 'weight/weight_card.dart';

class ProgressSection extends ConsumerStatefulWidget {
  const ProgressSection({super.key, required this.args});

  final DashboardArgs args;

  @override
  ConsumerState<ProgressSection> createState() => _ProgressSectionState();
}

class _ProgressSectionState extends ConsumerState<ProgressSection> {
  ProgressView _view = ProgressView.month;
  final Map<ProgressView, int> _pages = {
    for (final view in ProgressView.values) view: 0,
  };
  late PageController _pager = _pagerAt(0);
  ProgressSelection _selection = kNothingSelected;
  int _selectionPage = 0;

  static PageController _pagerAt(int page) =>
      PageController(initialPage: page, keepPage: false);

  int get _page => _pages[_view]!;

  @override
  void didUpdateWidget(ProgressSection old) {
    super.didUpdateWidget(old);
    if (old.args != widget.args) _selection = kNothingSelected;
  }

  @override
  void dispose() {
    _pager.dispose();
    super.dispose();
  }

  void _show(ProgressView view) {
    if (view == _view) return;
    final old = _pager;
    setState(() {
      _view = view;
      _selection = kNothingSelected;
      _pager = _pagerAt(_page);
    });
    WidgetsBinding.instance.addPostFrameCallback((_) => old.dispose());
  }

  void _turnTo(int page) {
    setState(() => _selection = kNothingSelected);
    if (MediaQuery.disableAnimationsOf(context)) {
      _pager.jumpToPage(page);
      return;
    }
    _pager.animateToPage(
      page,
      duration: KalloMotion.scrollTo,
      curve: KalloEase.decelerate,
    );
  }

  void _select(ProgressSelection next) {
    if (next == _selection) return;
    HapticFeedback.selectionClick();
    setState(() {
      _selection = next;
      _selectionPage = _page;
    });
  }

  void _turned(int page) {
    HapticFeedback.selectionClick();
    setState(() => _pages[_view] = page);
  }

  void _settled() {
    if (_selection == kNothingSelected || _selectionPage == _page) return;
    setState(() => _selection = kNothingSelected);
  }

  void _confirm(List<ProgressDay> days, List<DaySpan> spans) {
    setState(() => _selection = kNothingSelected);
    final walks = days.length > 1;
    void bringUp(DateTime day) {
      if (!mounted || !_pager.hasClients) return;
      final page = spans.indexWhere((span) => span.contains(day));
      if (page >= 0 && page != _page) _pager.jumpToPage(page);
    }

    if (walks) bringUp(days.first.date);
    showAwaitingDaySheet(
      context,
      args: widget.args,
      cells: [for (final day in days) day.cell],
      onDay: walks ? (cell) => bringUp(utcDay(cell.date)) : null,
      onDone: walks ? () => bringUp(spans.first.last) : null,
    );
  }

  @override
  Widget build(BuildContext context) {
    final args = widget.args;
    final older = ref.watch(weightHistoryProvider(args));
    final history = ProgressHistory(
      todayDate: args.date,
      heatmap: ref.watch(heatmapProvider(args)).valueOrNull,
      recentWeights: ref.watch(weightSummaryProvider(args)).valueOrNull,
      olderWeights: isAccessLoss(older.error) ? null : older.valueOrNull,
    );
    final spans = history.spans(_view);
    final page = _page.clamp(0, spans.length - 1);

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        ProgressNav(
          view: _view,
          span: spans[page],
          onView: _show,
          onEarlier: page + 1 < spans.length ? () => _turnTo(page + 1) : null,
          onLater: page > 0 ? () => _turnTo(page - 1) : null,
        ),
        ProgressPager(
          key: ValueKey(_view),
          controller: _pager,
          history: history,
          view: _view,
          spans: spans,
          onPageChanged: _turned,
          onSettled: _settled,
          pageBuilder:
              (span, width) => ProgressPage(
                history: history,
                view: _view,
                span: span,
                width: width,
                weightLoad: _weightLoad(history, span, older),
                selection: _selection,
                onSelect: _select,
                onConfirm: (days) => _confirm(days, spans),
                onRetryWeight:
                    () => ref.invalidate(weightHistoryProvider(widget.args)),
              ),
        ),
      ],
    );
  }

  WeightLoad _weightLoad(
    ProgressHistory history,
    DaySpan span,
    AsyncValue<WeightSummaryData> older,
  ) {
    if (history.hasWeightsFor(span)) return WeightLoad.ready;
    final failed = older.hasError && !older.isLoading;
    final thisMonth =
        _view == ProgressView.month && span.contains(history.today);
    if (thisMonth && history.weightPage(span).points.isNotEmpty) {
      return WeightLoad.settling;
    }
    return failed ? WeightLoad.failed : WeightLoad.loading;
  }
}
