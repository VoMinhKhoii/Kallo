import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/widgets.dart';

import '../../../../shared/widgets/gauge/calorie_dial.dart';
import '../../../../shared/widgets/gauge/gauge_dial.dart';
import '../../../../shared/widgets/gauge/gauge_readout_type.dart';
import '../../../../theme/kallo_colors.dart';

class UnavailableCalorieDial extends StatelessWidget {
  const UnavailableCalorieDial({super.key});

  @override
  Widget build(BuildContext context) => GaugeDial(
    progress: 0,
    radius: kCalorieDialRadius,
    fill: KalloColors.accent,
    primary: GaugeLine('—', gaugeHeroFigure()),
    secondary: GaugeLine('Kcal', gaugeUnit()),
    tertiary: GaugeLine(
      tr(
        'dashboard.loggedOverTarget',
        namedArgs: {'logged': '—', 'target': '—'},
      ),
      gaugeDenominator(),
    ),
  );
}
