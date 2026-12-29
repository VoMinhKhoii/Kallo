import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';

import '../../../theme/calm_tokens.dart';
import '../../../theme/kallo_theme.dart';
import 'morph/kallo_morph_menu.dart';

class KalloHoldMenu extends StatelessWidget {
  const KalloHoldMenu({
    super.key,
    required this.child,
    required this.rows,
    this.header,
    this.enabled = true,
    this.plate = false,
  });

  final Widget child;
  final List<KalloMorphMenuRow> rows;
  final String? header;
  final bool enabled;
  final bool plate;

  static const EdgeInsets _plateInset = EdgeInsets.all(KalloSpacing.sp3);

  @override
  Widget build(BuildContext context) => KalloMorphMenu(
    root: KalloMorphMenuPage(rows: rows, header: header),
    held:
        plate
            ? MorphMenuHeld(
              inset: _plateInset,
              child: DecoratedBox(
                decoration: BoxDecoration(
                  color: kCardSurface,
                  borderRadius: BorderRadius.circular(KalloRadii.card),
                ),
                child: Padding(padding: _plateInset, child: child),
              ),
            )
            : MorphMenuHeld(child: child),
    builder:
        (_, menu) => GestureDetector(
          key: menu.triggerKey,
          behavior: HitTestBehavior.opaque,
          onLongPress:
              enabled
                  ? () {
                    HapticFeedback.lightImpact();
                    menu.toggle();
                  }
                  : null,
          child: child,
        ),
  );
}
