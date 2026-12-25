import '../../../shared/widgets/panes/pane_insets.dart';
import '../../../shared/widgets/panes/pane_slot.dart';
import 'package:easy_localization/easy_localization.dart' hide TextDirection;
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../shared/widgets/surface/scroll_separator.dart';
import '../../../services/auth/session_provider.dart';
import '../../../theme/calm_tokens.dart';
import '../../../models/nutrition/nutrition.dart';
import '../../../shared/widgets/surface/kallo_primitives.dart';
import '../../../shell/window/window_layout.dart';
import '../../../shared/widgets/feedback/sliver_centered_state.dart';
import '../../../shared/widgets/typography/section_header_row.dart';
import '../../../shared/widgets/toast/top_toast.dart';
import '../../../theme/kallo_theme.dart';
import '../../dashboard/logic/dashboard_spacing.dart';
import '../logic/overview/bucket_detail.dart' show localIsoDate;
import '../logic/overview/days_in_range.dart';
import '../logic/helpers.dart';
import '../logic/overview/nutrition_selection.dart';
import '../logic/overview/overview_selection.dart';
import '../providers/nutrition_overview_provider.dart';
import '../widgets/summary/day_summary.dart';
import '../widgets/states/empty_state.dart';
import '../widgets/states/inline_error.dart';
import '../widgets/nutrients/macro_rows_card.dart';
import '../widgets/nutrients/nutrient_grid.dart';
import '../widgets/states/micronutrients_locked_card.dart';
import '../widgets/states/nutrition_skeleton.dart';
import '../widgets/scope/chart_header.dart';
import '../widgets/nutrients/source_attribution.dart';
import '../widgets/nutrients/suggested_foods_sheet.dart';
import '../widgets/overview/nutrition_panes.dart';
import '../../../shared/regional/regional.dart';

/// Whether the suggested-foods CTA is offered.
///
/// Hidden for now. The sheet, its provider and its copy stay wired, so bringing
/// it back is this one flip rather than a rebuild.
const bool kShowSuggestedFoods = false;

/// Nutrition screen — a single-view overview of the period: the calorie card
/// with its stacked macro-calorie chart, the three macros as grouped rows, and
/// every tracked nutrient as grouped rows under Vitamins / Minerals, closing
/// on the FAO/WHO source line.
class NutritionScreen extends ConsumerStatefulWidget {
  const NutritionScreen({super.key});

  @override
  ConsumerState<NutritionScreen> createState() => _NutritionScreenState();
}

class _NutritionScreenState extends ConsumerState<NutritionScreen> {
  NutritionSelection _picked = const NutritionSelection();
  int? _weekStart;
  DateTime? _joined;
  NutritionDayScope _shownScope = NutritionDayScope.complete;

  static const double _gap = KalloSpacing.sp3;

  static const double _side = KalloSpacing.sp3;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_weekStart != context.regional.weekStart) {
      _picked = _picked.withColumn(null);
    }
    _weekStart = context.regional.weekStart;
  }

  void _clearSelection() {
    if (_picked.column != null) {
      setState(() => _picked = _picked.withColumn(null));
    }
  }

  NutritionOverviewArg _argFor(String userId) => (
    userId: userId,
    range: _picked.request,
    scope: _picked.scope,
    weekStart: _weekStart!,
  );

  void _select(NutritionSelection picked) {
    setState(() => _picked = picked);
    final userId = ref.read(signedInUserIdProvider);
    if (userId == null) return;
    ref.invalidate(nutritionOverviewProvider(_argFor(userId)));
  }

  @override
  Widget build(BuildContext context) {
    final userId = ref.watch(signedInUserIdProvider);

    if (userId == null) {
      return Screen(
        bounded: true,
        glow: true,
        bottom: false,
        child: Center(
          child: Padding(
            padding: const EdgeInsets.all(24),
            child: Text(
              tr('common.notSignedIn'),
              style: dashBody(color: kInkMuted),
            ),
          ),
        ),
      );
    }

    _joined = DateTime.tryParse(
      ref.watch(currentSessionProvider.select((s) => s?.user.createdAt)) ?? '',
    );
    final arg = _argFor(userId);
    final provider = nutritionOverviewProvider(arg);
    Future<bool> refetch() => ref.read(provider.notifier).refetch();

    ref.listen(provider, (prev, next) {
      if (next.isLoading) return;
      if (!next.hasError) {
        final loaded = next.requireValue;
        if (!isOverviewFor(arg, loaded)) return;
        _picked = _picked.loaded();
        if (prev?.valueOrNull?.period != loaded.period) {
          _picked = _picked.withColumn(null);
        }
        return;
      }
      if (prev != null && prev.hasError && !prev.isLoading) return;
      if (usableOverview(arg, next) == null) {
        if (!_picked.canGoBack) return;
        setState(() => _picked = _picked.failed());
      }
      if (!TickerMode.valuesOf(context).enabled) return;
      showTopToast(
        context,
        tr('nutrition.errors.refreshError'),
        variant: TopToastVariant.error,
      );
    });

    final async = ref.watch(provider);
    final overview = usableOverview(arg, async);
    _shownScope = _picked.shownScope(
      loaded: overview != null && isOverviewFor(arg, overview),
    );
    void retry() {
      if (ref.read(provider).isLoading) return;
      refetch();
    }

    return Screen(
      bounded: true,
      glow: true,
      bottom: false,
      child: ScrollSeparator(
        header: Padding(
          padding: const EdgeInsets.symmetric(horizontal: _side),
          child: Container(
            height: KalloIcons.hit,
            alignment:
                WindowLayout.of(context).mirrored
                    ? Alignment.centerRight
                    : Alignment.centerLeft,
            child: Text(
              tr('nutrition.title'),
              maxLines: 1,
              style: kPageTitle(),
            ),
          ),
        ),
        child: NutritionPanes(
          onClearSelection: _clearSelection,
          onRefresh: refetch,
          page:
              (bottom, slot) => [
                if (slot != PaneSlot.near)
                  NutritionChartHeader(
                    slot: slot,
                    oneDay: overview != null && _viewOf(overview).oneDay,
                    range: _picked.range,
                    pending: overview != null && _picked.awaits(overview),
                    onRangeChanged:
                        (range) => _select(_picked.withRange(range)),
                  ),
                ..._page(async, overview, bottom, slot, retry),
              ],
        ),
      ),
    );
  }

  OverviewSelection _viewOf(NutritionOverview overview) =>
      OverviewSelection.resolve(
        overview,
        selectedIndex: _picked.column,
        regional: context.regional,
      );

  /// The page, chosen from the async state BEFORE anything is built: skeleton
  /// while the first overview is in flight, the centred failed state when it
  /// never arrived, the content once it has. Deciding here rather than on the
  /// runtime type of a built widget keeps the three pages independent — the
  /// failed one is a different LAYOUT, not the content one with a card in it.
  List<Widget> _page(
    AsyncValue<NutritionOverview> async,
    NutritionOverview? overview,
    double bottomInset,
    PaneSlot slot,
    VoidCallback onRetry,
  ) {
    if (overview != null) {
      return _scrollPage(_buildBody(overview, slot), bottomInset, slot);
    }
    final loading = async.isLoading && !async.hasError;
    if (slot == PaneSlot.near && !loading) return [];
    if (slot == PaneSlot.near) {
      return _scrollPage(
        const NutritionSkeleton(slot: PaneSlot.near),
        bottomInset,
        slot,
      );
    }
    if (loading) {
      return _scrollPage(NutritionSkeleton(slot: slot), bottomInset, slot);
    }
    // The failed page has nothing on it but the state card, so the card sits
    // at the MIDDLE of it rather than under the title with the rest blank —
    // and the source line still holds the bottom edge. One fill sliver does
    // both: two would fight, since the first `hasScrollBody: false` takes
    // everything that is left.
    return [
      SliverCenteredState(
        padding: EdgeInsets.fromLTRB(_side, 0, _side, bottomInset),
        footer: const SourceAttribution(),
        child: InlineError(
          isRetrying: async.isLoading,
          message: tr('nutrition.errors.overview'),
          retryLabel: tr('nutrition.errors.retry'),
          onRetry: onRetry,
        ),
      ),
    ];
  }

  /// The scrolling page: [body] under the title, then the source line.
  List<Widget> _scrollPage(Widget body, double bottomInset, PaneSlot slot) => [
    SliverPadding(
      padding: paneInsets(context, slot: slot, side: _side),
      // In two panes the source line follows the near pane's last grid at
      // the page's rhythm. Held to the bottom edge, it left a hole as tall
      // as a third of the pane whenever that pane was the shorter one.
      sliver: SliverToBoxAdapter(
        child:
            slot == PaneSlot.near
                ? Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    body,
                    const SizedBox(height: _gap),
                    const SourceAttribution(),
                  ],
                )
                : body,
      ),
    ),
    // The source line belongs to the PAGE, not to the section above it — the
    // footer-only tail, so this page and the failed one below pin it the same
    // way and the break above it has one name (`footerGap`).
    SliverCenteredState(
      // The inset clears the floating pill nav — this is a tab, and the bar
      // hovers over the last thing on the page. It is paid INSIDE the fill: a
      // trailing spacer sliver would push the tail off the viewport.
      padding: paneInsets(
        context,
        slot: slot,
        side: _side,
        bottom: bottomInset,
      ),
      // Once per page. In two panes the targets it credits are the vitamin
      // and mineral ones, so it closes the pane that shows them (above).
      footer: slot == PaneSlot.single ? const SourceAttribution() : null,
    ),
  ];

  /// The content page's body. Every figure on it is resolved first — one pass
  /// over the overview and the tapped column — so what follows is layout.
  Widget _buildBody(NutritionOverview overview, PaneSlot slot) {
    final view = _viewOf(overview);
    final foodNutrients =
        kShowSuggestedFoods
            ? suggestedFoodNutrients(overview)
            : const <NutrientCardData>[];

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (slot != PaneSlot.near) ...[
          DaySummary(
            macros: view.macros,
            resolvedRange: overview.resolvedRange,
            daySeries: overview.daySeries,
            calorieAverages: overview.calorieAverages,
            previousCalorieAverages: overview.previousCalorieAverages,
            daysInRange: daysInRange(
              period: overview.period,
              today: localIsoDate(),
              joined: _joined,
              loggedDays: overview.calorieAverages.all.days,
            ),
            scope: _shownScope,
            pending: _shownScope != _picked.scope,
            onScopeChange: (scope) => _select(_picked.withScope(scope)),
            dateSpan: view.dateSpan,
            todayIndex: view.todayIndex,
            selectedIndex: view.active,
            onSelect: (index) {
              if (_picked.awaits(overview)) return;
              setState(
                () =>
                    _picked = _picked.withColumn(
                      _picked.column == index ? null : index,
                    ),
              );
            },
            isEmpty: overview.loggedDays == 0,
          ),
          const SizedBox(height: _gap),
          MacroRowsCard(
            macros: view.macros,
            hasFigures:
                view.active != null ||
                overview.calorieAverages.forScope(_shownScope).averagePerDay !=
                    null,
          ),
          if (overview.loggedDays == 0) ...[
            const SizedBox(height: _gap),
            const EmptyState(),
          ],
          if (kShowSuggestedFoods && foodNutrients.isNotEmpty) ...[
            const SizedBox(height: _gap),
            KalloButton(
              title: tr('nutrition.suggestedFoods.button'),
              onPressed:
                  () => showSuggestedFoodsSheet(
                    context,
                    nutrients: foodNutrients,
                  ),
            ),
          ],
        ],
        if (slot != PaneSlot.far) ...[
          if (overview.micronutrientsLocked) const MicronutrientsLockedCard(),
          ..._group(
            tr('nutrition.nutrientGroups.vitamins'),
            view.vitamins,
            first: slot == PaneSlot.near,
          ),
          ..._group(tr('nutrition.nutrientGroups.minerals'), view.minerals),
        ],
      ],
    );
  }

  /// One nutrient group: its header, and its nutrients as a 2-column grid of
  /// cards (2026-09-07 — see [NutrientGridCard] for why the grid came back).
  ///
  /// The header's meta says "Limited data" when anything in the group is too
  /// thinly covered to trust — said once for the group rather than repeated as
  /// a caveat on every cell it applies to.
  List<Widget> _group(
    String title,
    List<NutrientCardData> cards, {
    bool first = false,
  }) {
    if (cards.isEmpty) return const [];
    return [
      // The same asymmetry the dashboard uses: a doubled break above the
      // header, the plain rhythm below it, so the two screens separate their
      // sections the same way.
      if (!first) const SizedBox(height: DashboardSpacing.sectionBreak),
      Container(
        height: first ? KalloIcons.hit : null,
        alignment: Alignment.centerLeft,
        child: SectionHeaderRow(
          title: title,
          meta:
              cards.any((c) => isLowConfidence(c.displayState))
                  ? tr('nutrition.summary.limitedData')
                  : null,
        ),
      ),
      SizedBox(height: first ? NutritionChartHeader.gap : _gap),
      NutrientGrid(cards: cards),
    ];
  }
}
