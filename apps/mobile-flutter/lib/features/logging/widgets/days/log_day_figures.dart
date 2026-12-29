import 'package:flutter/widgets.dart';

import '../../../../shared/logic/macro_composition.dart';
import '../../../../shared/widgets/typography/painted_text_style.dart';
import '../../../../theme/calm_tokens.dart';
import '../../../../theme/kallo_theme.dart';

/// A day row's name, macro columns and calories, on one line where they fit
/// and on two where they do not.
///
/// The choice is made from the width alone (the name's column, three macro
/// columns at their widest figure, the widest calories), never from this
/// day's own numbers, so every row in the list makes the same one and their
/// columns line up.
class LogDayFigures extends StatelessWidget {
  const LogDayFigures({
    super.key,
    required this.name,
    required this.grams,
    required this.kcal,
    required this.widestKcal,
  });

  final Widget name;

  /// Gram label per macro key ("P 131g"); a macro not known yet is absent
  /// and its column stays empty.
  final Map<String, String> grams;

  /// Null until known, and for a day with nothing logged.
  final String? kcal;

  /// The longest calories the row has to leave room for.
  final String widestKcal;

  /// The name's column on one line: "Yesterday" with room after it.
  static const double _nameWidth = 92;

  /// A macro's glyph and the space before its figure.
  static const double _glyph = 18;

  /// Clear space after a macro column's widest figure.
  static const double _gap = 12;

  @override
  Widget build(BuildContext context) {
    final scaler = MediaQuery.textScalerOf(context);
    // Measured as the row's Texts paint, Bold Text included: measured in
    // regular weight, the calories' slot came out 4pt short of bold figures
    // and clipped their unit.
    double width(String text, TextStyle style) {
      final painter = TextPainter(
        text: TextSpan(text: text, style: paintedTextStyle(context, style)),
        textDirection: Directionality.of(context),
        textScaler: scaler,
        locale: Localizations.maybeLocaleOf(context),
        maxLines: 1,
      )..layout();
      final w = painter.width;
      painter.dispose();
      return w;
    }

    final line = scaler.scale(kDashBodySize) * kDashBodyLeading;
    final macros = Row(
      children: [
        for (final key in kCompositionKeys)
          Expanded(
            child: Align(
              alignment: Alignment.centerLeft,
              child: grams[key] == null ? null : _macro(key, grams[key]!),
            ),
          ),
      ],
    );
    // One line always: kerning makes "2.030 kcal" a hair wider than the
    // "8.888 kcal" its slot is measured from, and it wrapped its unit away.
    final total =
        kcal == null
            ? null
            : Text(kcal!, softWrap: false, style: dashBody(tabular: true));
    return LayoutBuilder(
      builder: (context, box) {
        final nameWidth = scaler.scale(_nameWidth);
        final column = _glyph + width('C 888g', dashCaption()) + _gap;
        final kcalWidth =
            width(widestKcal, dashBody(tabular: true)).ceilToDouble();
        final needed = nameWidth + 3 * column + kcalWidth;
        if (needed <= box.maxWidth) {
          return SizedBox(
            height: line,
            child: Row(
              children: [
                SizedBox(width: nameWidth, child: name),
                Expanded(child: macros),
                // One width for every row's calories, so each row divides
                // the same width into its three macro columns.
                SizedBox(
                  width: kcalWidth,
                  child: Align(alignment: Alignment.centerRight, child: total),
                ),
              ],
            ),
          );
        }
        return Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            SizedBox(
              height: line,
              child: Row(
                children: [Expanded(child: name), if (total != null) total],
              ),
            ),
            const SizedBox(height: 2),
            SizedBox(height: line, child: macros),
          ],
        );
      },
    );
  }

  Widget _macro(String key, String label) => Row(
    mainAxisSize: MainAxisSize.min,
    children: [
      Icon(
        kMacroIcons[key],
        size: KalloIcons.data,
        color: kCompositionColors[key],
      ),
      const SizedBox(width: 4),
      // Caption, as the meal card's legend: three figures and a calorie
      // total share the line with the day's name.
      Text(label, style: dashCaption()),
    ],
  );
}
