import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/widgets.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../../../../shared/regional/regional.dart';
import '../../../../../shared/widgets/form/segmented/segmented_strip.dart';
import '../../../../../shared/widgets/form/segmented/segmented_tone.dart';
import '../../../../../theme/calm_tokens.dart';
import '../../../../../theme/kallo_theme.dart';
import '../../../../../theme/text_metrics.dart';
import '../../../logic/progress/day_span.dart';

class ProgressNav extends StatelessWidget {
  const ProgressNav({
    super.key,
    required this.view,
    required this.span,
    required this.onView,
    required this.onEarlier,
    required this.onLater,
  });

  final ProgressView view;
  final DaySpan span;
  final ValueChanged<ProgressView> onView;
  final VoidCallback? onEarlier;
  final VoidCallback? onLater;

  static const double _overlap = 5;
  static const double _dateRow = 43;

  static double get trackInset =>
      (SegmentedStrip.target - SegmentedStripTone.compact.height) / 2;

  static double heightOf(BuildContext context) =>
      SegmentedStrip.target - _overlap + _dateHeight(context);

  static double _dateHeight(BuildContext context) {
    final line = lineBoxHeight(dashMeta(), MediaQuery.textScalerOf(context));
    return line > _dateRow ? line : _dateRow;
  }

  @override
  Widget build(BuildContext context) => SizedBox(
    height: heightOf(context),
    child: Stack(
      children: [
        Positioned(
          top: SegmentedStrip.target - _overlap,
          left: 0,
          right: 0,
          height: _dateHeight(context),
          child: _date(context),
        ),
        Positioned(
          top: 0,
          left: 0,
          right: 0,
          height: SegmentedStrip.target,
          child: _title(),
        ),
      ],
    ),
  );

  Widget _title() => Row(
    children: [
      Semantics(
        header: true,
        child: Text(tr('dashboard.progress'), style: kSectionHeader()),
      ),
      const SizedBox(width: KalloSpacing.sp3),
      Expanded(
        child: Align(
          alignment: Alignment.centerRight,
          child: SegmentedStrip(
            tone: SegmentedStripTone.compact,
            options: [
              for (final view in ProgressView.values)
                OptionStripItem(
                  value: view.name,
                  label: tr('dashboard.progressView.views.${view.name}'),
                ),
            ],
            activeIndex: view.index,
            onChange: (name) => onView(ProgressView.values.byName(name)),
          ),
        ),
      ),
    ],
  );

  Widget _date(BuildContext context) {
    final regional = context.regional;
    final date =
        view == ProgressView.month
            ? regional.month(span.first)
            : regional.range(span.first, span.last);
    return Row(
      mainAxisAlignment: MainAxisAlignment.center,
      children: [
        _step(LucideIcons.chevronLeft300, 'earlier', onEarlier, 6),
        Flexible(
          child: FittedBox(
            fit: BoxFit.scaleDown,
            child: ConstrainedBox(
              constraints: const BoxConstraints(minWidth: 54),
              child: Text(
                date,
                maxLines: 1,
                textAlign: TextAlign.center,
                style: dashMeta(color: kInk, tabular: true),
              ),
            ),
          ),
        ),
        _step(LucideIcons.chevronRight300, 'later', onLater, -6),
      ],
    );
  }

  Widget _step(
    IconData icon,
    String name,
    VoidCallback? onTap,
    double towardDate,
  ) => Semantics(
    button: true,
    enabled: onTap != null,
    label: tr('dashboard.progressView.$name.${view.name}'),
    child: GestureDetector(
      behavior: HitTestBehavior.opaque,
      onTap: onTap,
      child: SizedBox(
        width: KalloIcons.hit,
        height: double.infinity,
        child: Opacity(
          opacity: onTap == null ? 0.25 : 1,
          child: Transform.translate(
            offset: Offset(towardDate, 0),
            child: Icon(icon, size: 18, color: kInk),
          ),
        ),
      ),
    ),
  );
}
