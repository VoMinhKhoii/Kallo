import 'package:flutter/rendering.dart';
import 'package:flutter/widgets.dart';

import 'painted_text_style.dart';

/// A short centred text laid out at the narrowest width that still takes the
/// same number of lines it takes at full width, so its lines come out about
/// even instead of a full line over one word.
///
/// "Log meals the way you say / them" becomes "Log meals the way / you say
/// them": still two lines, the last one no longer an orphan. For a headline,
/// a one- or two-line footnote, a speech bubble: text short enough that a
/// person reads its line breaks. Not for a paragraph, where a ragged last
/// line is normal and the measuring would run on every layout for nothing.
///
/// One line stays exactly as [Text] would set it. The text is measured with
/// a [TextPainter] in the ambient style, text scale and locale, and the
/// narrowest width is found by halving: the line count only falls as the
/// width grows, so the search lands within half a point. The block is
/// centred in the width it is offered, and its lines centred inside it.
///
/// It measures in layout, not in a `LayoutBuilder`, so it can sit where a
/// parent asks for intrinsic sizes (a `SliverFillRemaining`): at the width
/// it picks the text takes the same lines, so the height is the plain
/// text's.
class BalancedText extends StatelessWidget {
  const BalancedText(
    this.data, {
    super.key,
    this.style,
    this.maxLines,
    this.hug = false,
  });

  final String data;
  final TextStyle? style;

  /// Past this many lines the text ends in an ellipsis, as [Text]'s would.
  /// Narrowing never truncates: a width that would is not a candidate.
  final int? maxLines;

  /// Takes the width of its lines instead of the width it is offered, for a
  /// surface drawn round the text (a speech bubble).
  final bool hug;

  @override
  Widget build(BuildContext context) => _Balance(
    text: TextSpan(text: data, style: paintedTextStyle(context, style)),
    scaler: MediaQuery.textScalerOf(context),
    direction: Directionality.of(context),
    locale: Localizations.maybeLocaleOf(context),
    maxLines: maxLines,
    hug: hug,
    child: Text(
      data,
      style: style,
      textAlign: TextAlign.center,
      maxLines: maxLines,
      overflow: maxLines == null ? null : TextOverflow.ellipsis,
    ),
  );
}

class _Balance extends SingleChildRenderObjectWidget {
  const _Balance({
    required this.text,
    required this.scaler,
    required this.direction,
    required this.locale,
    required this.maxLines,
    required this.hug,
    required Widget super.child,
  });

  final TextSpan text;
  final TextScaler scaler;
  final TextDirection direction;
  final Locale? locale;
  final int? maxLines;
  final bool hug;

  TextPainter _painter() => TextPainter(
    text: text,
    textAlign: TextAlign.center,
    textDirection: direction,
    textScaler: scaler,
    locale: locale,
    maxLines: maxLines,
  );

  @override
  _RenderBalance createRenderObject(BuildContext context) =>
      _RenderBalance(_painter(), hug);

  @override
  void updateRenderObject(BuildContext context, _RenderBalance renderObject) =>
      renderObject
        ..painter = _painter()
        ..hug = hug;
}

class _RenderBalance extends RenderShiftedBox {
  _RenderBalance(this._painter, this._hug) : super(null);

  TextPainter _painter;
  set painter(TextPainter value) {
    _painter.dispose();
    _painter = value;
    _cache = null;
    markNeedsLayout();
  }

  bool _hug;
  set hug(bool value) {
    if (value == _hug) return;
    _hug = value;
    markNeedsLayout();
  }

  /// The last width offered and the width picked for it.
  (double, double)? _cache;

  /// How close the search gets to the narrowest width, in points.
  static const double _precision = .5;

  /// A truncated layout counts as one line more than it shows.
  int _linesAt(double width) {
    _painter.layout(maxWidth: width);
    return _painter.computeLineMetrics().length +
        (_painter.didExceedMaxLines ? 1 : 0);
  }

  double _narrowest(double maxWidth) {
    final cached = _cache;
    if (cached != null && cached.$1 == maxWidth) return cached.$2;
    final lines = _linesAt(maxWidth);
    var hi = maxWidth;
    if (lines >= 2 && !_painter.didExceedMaxLines) {
      var lo = maxWidth / lines;
      while (hi - lo > _precision) {
        final mid = (lo + hi) / 2;
        if (_linesAt(mid) == lines) {
          hi = mid;
        } else {
          lo = mid;
        }
      }
    }
    _cache = (maxWidth, hi);
    return hi;
  }

  BoxConstraints _childConstraints(BoxConstraints constraints) =>
      constraints.hasBoundedWidth
          ? constraints.copyWith(
            minWidth: 0,
            maxWidth: _narrowest(constraints.maxWidth),
          )
          : constraints;

  Size _size(BoxConstraints constraints, Size child) => constraints.constrain(
    Size(
      constraints.hasBoundedWidth && !_hug ? constraints.maxWidth : child.width,
      child.height,
    ),
  );

  @override
  Size computeDryLayout(BoxConstraints constraints) {
    final child = this.child;
    if (child == null) return constraints.smallest;
    return _size(
      constraints,
      child.getDryLayout(_childConstraints(constraints)),
    );
  }

  @override
  void performLayout() {
    final child = this.child;
    if (child == null) {
      size = constraints.smallest;
      return;
    }
    child.layout(_childConstraints(constraints), parentUsesSize: true);
    size = _size(constraints, child.size);
    (child.parentData! as BoxParentData).offset = Offset(
      (size.width - child.size.width) / 2,
      0,
    );
  }

  @override
  void dispose() {
    _painter.dispose();
    super.dispose();
  }
}
