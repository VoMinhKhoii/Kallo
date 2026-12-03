import 'package:flutter/widgets.dart';

import '../typography/balanced_text.dart';
import '../typography/painted_text_style.dart';

/// The bubble's line, set on the line breaks [BalancedText] picks for the
/// WHOLE line, and as wide as those lines: the bubble hugs them.
///
/// Laid out greedily, a two-line bubble ended on one word ("speak?",
/// "calo.") under a full-width first line. Balanced, its lines come out
/// about even.
///
/// The typewriter shows only a prefix, so the breaks cannot come from the
/// prefix: they would move as each word arrived. A copy of the whole line,
/// never seen, gives the box its size; over it the line is set again in
/// that box with the untyped rest transparent, so it takes the same breaks
/// from the first letter to the last. The caret is laid over the line where
/// the typed prefix ends, outside the text, so it cannot move a break either.
class BubbleLine extends StatelessWidget {
  const BubbleLine({
    super.key,
    required this.text,
    required this.revealed,
    required this.style,
    this.caret,
  });

  /// The whole line.
  final String text;

  /// Grapheme clusters shown so far.
  final int revealed;
  final TextStyle style;

  /// Drawn after the typed prefix while the line is still typing.
  final Widget? caret;

  /// The typed prefix and the untyped rest are two runs, and the kerning
  /// across the split is lost: a line can come out a hair wider than it was
  /// measured.
  /// The typed copy gets this much more room than the box, so that hair
  /// never costs it a line.
  static const double _slack = 1;

  @override
  Widget build(BuildContext context) {
    final chars = text.characters;
    final typed = chars.take(revealed).string;
    const unseen = Color(0x00000000);
    // One span, resolved once, for the line that is painted and for the
    // painter that finds the caret's place in it: set apart, the two could
    // disagree (the Bold Text setting made one bold and not the other).
    final line = TextSpan(
      style: paintedTextStyle(context, style),
      children: [
        TextSpan(text: typed),
        TextSpan(
          text: chars.skip(revealed).string,
          style: const TextStyle(color: unseen),
        ),
      ],
    );
    final scaler = MediaQuery.textScalerOf(context);
    final locale = Localizations.maybeLocaleOf(context);
    return Stack(
      clipBehavior: Clip.none,
      children: [
        BalancedText(text, style: style.copyWith(color: unseen), hug: true),
        Positioned(
          left: 0,
          top: 0,
          right: -_slack,
          bottom: 0,
          child: RichText(text: line, textScaler: scaler, locale: locale),
        ),
        if (caret != null)
          Positioned(
            left: 0,
            top: 0,
            right: -_slack,
            bottom: 0,
            child: _CaretAt(
              line: line,
              offset: typed.length,
              scaler: scaler,
              locale: locale,
              child: caret!,
            ),
          ),
      ],
    );
  }
}

/// Lays [child] over the line at the end of its typed prefix.
///
/// The caret is not a span in the text: a widget in a line is a place the
/// line may break, and a word being typed split there, sat on the line above
/// for a few frames and jumped back down.
class _CaretAt extends StatelessWidget {
  const _CaretAt({
    required this.line,
    required this.offset,
    required this.scaler,
    required this.locale,
    required this.child,
  });

  /// The span the line beside it paints, with the same scaler and locale.
  final TextSpan line;
  final TextScaler scaler;
  final Locale? locale;

  /// Where the typed prefix ends, in UTF-16 code units.
  final int offset;
  final Widget child;

  @override
  Widget build(BuildContext context) => LayoutBuilder(
    builder: (context, box) {
      final painter = TextPainter(
        text: line,
        textDirection: Directionality.of(context),
        textScaler: scaler,
        locale: locale,
      )..layout(maxWidth: box.maxWidth);
      final at = painter.getOffsetForCaret(
        TextPosition(offset: offset),
        Rect.zero,
      );
      final height = painter.preferredLineHeight;
      painter.dispose();
      return Stack(
        clipBehavior: Clip.none,
        children: [
          Positioned(
            left: at.dx,
            top: at.dy,
            child: SizedOverflowBox(
              size: Size(0, height),
              alignment: Alignment.centerLeft,
              child: child,
            ),
          ),
        ],
      );
    },
  );
}
