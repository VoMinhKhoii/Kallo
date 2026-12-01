/// How Log fits the window it is given: when its macros draw as bar rows,
/// and when the shell's capsule already stands beside the page.
library;

import 'package:flutter/widgets.dart';

import '../../../shell/window/window_layout.dart';

/// Between the calorie dial and the bar rows beside it.
const double kMacroBarsGap = 20;

/// True in a short, wide window (a phone on its side, iPhone Duo's outer
/// display turned sideways), where the summary draws the calorie dial with
/// the three macros as bar rows beside it. Three dials in a row spread that
/// width and stood far from the calorie dial.
///
/// Two panes keep the row of four dials: the near pane is a phone's column.
bool logMacroBars(BuildContext context) => WindowLayout.of(context).shortWide;

/// True when the shell's capsule stands in the control column beside this
/// page, so the tabs, Today among them, are a tap away and a back chevron
/// says the same thing twice.
///
/// Read off the route: Log's page is transparent exactly when it leaves the
/// column to the shell (`LogPage`), and opaque everywhere else, a window
/// with no column and a Log opened with no tab under it included.
bool logBesideCapsule(BuildContext context) =>
    ModalRoute.of(context)?.opaque == false;
