import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../theme/kallo_motion.dart';
import '../../../../models/http/access_loss.dart';
import '../../data/dashboard_providers.dart';
import '../../data/progress_archive_provider.dart';
import '../../data/weight_history_provider.dart';
import '../../logic/progress/day_span.dart';
import '../../logic/progress/progress_day.dart';
import '../../logic/progress/progress_history.dart';
import '../../logic/progress/weight_load.dart';
import 'days/confirm_days.dart';
import 'page/progress_nav.dart';
import 'page/progress_page.dart';
import 'page/progress_pager.dart';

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
  bool _wantsArchive = false;
  Timer? _settle;

  static const Duration _settleTime = Duration(milliseconds: 1500);

  static PageController _pagerAt(int page) =>
      PageController(initialPage: page, keepPage: false);

  int get _page => _pages[_view]!;

  @override
  void didUpdateWidget(ProgressSection old) {
    super.didUpdateWidget(old);
    if (old.args == widget.args) return;
    _selection = kNothingSelected;
    _wantsArchive = _view == ProgressView.ninetyDays || _page > 0;
    _settle?.cancel();
    _settle = null;
  }

  @override
  void dispose() {
    _settle?.cancel();
    _pager.dispose();
    super.dispose();
  }

  void _show(ProgressView view) {
    if (view == _view) return;
    final old = _pager;
    setState(() {
      _view = view;
      _goBack();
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
    setState(() {
      _pages[_view] = page;
      _goBack();
    });
  }

  void _settled() {
    if (_selection == kNothingSelected || _selectionPage == _page) return;
    setState(() => _selection = kNothingSelected);
  }

  void _confirm(List<ProgressDay> days, List<DaySpan> spans) {
    setState(() => _selection = kNothingSelected);
    confirmDays(
      context,
      args: widget.args,
      days: days,
      spans: spans,
      pager: _pager,
    );
  }

  void _goBack() => _wantsArchive = true;

  void _goBackOnceSettled({required bool settled}) {
    if (_wantsArchive || !settled) return;
    _settle ??= Timer(_settleTime, () => setState(_goBack));
  }

  @override
  Widget build(BuildContext context) {
    final args = widget.args;
    final older = ref.watch(weightHistoryProvider(args));
    final archive =
        _wantsArchive ? ref.watch(progressArchiveProvider(args)) : null;
    final history = ProgressHistory(
      todayDate: args.date,
      heatmap: ref.watch(heatmapProvider(args)).valueOrNull,
      recentWeights: ref.watch(weightSummaryProvider(args)).valueOrNull,
      olderWeights: isAccessLoss(older.error) ? null : older.valueOrNull,
      archive: isAccessLoss(archive?.error) ? null : archive?.valueOrNull,
      archiveFailed: archive?.hasError ?? false,
    );
    if (history.spans(ProgressView.month).length == 1) {
      final busy = ref.watch(
        dashboardViewProvider(args).select((view) => view.busy),
      );
      _goBackOnceSettled(settled: !busy && !older.isLoading);
    }
    for (final view in ProgressView.values) {
      _pages[view] = _pages[view]!.clamp(0, history.spans(view).length - 1);
    }
    final spans = history.spans(_view);
    final page = _page;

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
          earlierFailed:
              archive != null && archive.hasError && !archive.isLoading,
          onRetryEarlier: () => ref.invalidate(progressArchiveProvider(args)),
          pageBuilder:
              (span, width, gutter) => ProgressPage(
                history: history,
                view: _view,
                span: span,
                width: width,
                gutter: gutter,
                weightLoad: weightLoadFor(
                  history,
                  _view,
                  span,
                  olderFailed: older.hasError && !older.isLoading,
                ),
                selection: _selection,
                onSelect: _select,
                onConfirm: (days) => _confirm(days, spans),
                onRetryWeight:
                    () => ref.invalidate(weightHistoryProvider(args)),
              ),
        ),
      ],
    );
  }
}
