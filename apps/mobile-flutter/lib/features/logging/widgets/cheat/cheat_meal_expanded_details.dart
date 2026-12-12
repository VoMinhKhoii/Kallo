import 'package:flutter/widgets.dart';

import '../../../../models/logging/cheat.dart';
import '../../../../theme/calm_tokens.dart';
import '../../logic/logging_spacing.dart';
import '../../logic/slider_nutrition.dart';

class CheatMealExpandedDetails extends StatelessWidget {
  const CheatMealExpandedDetails({super.key, required this.sliders});

  final CheatSlidersPersisted sliders;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(top: LoggingSpacing.section),
      child: Column(
        children: [
          for (final slider in sliders.spec.sliders)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: LoggingSpacing.row),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Expanded(child: Text(slider.label, style: dashBody())),
                  const SizedBox(width: LoggingSpacing.block),
                  Expanded(
                    child: Text(
                      activeAnchorLabel(
                        slider,
                        sliders.levels[slider.key] ?? slider.defaultLevel,
                      ),
                      textAlign: TextAlign.end,
                      style: dashMeta(),
                    ),
                  ),
                ],
              ),
            ),
        ],
      ),
    );
  }
}
