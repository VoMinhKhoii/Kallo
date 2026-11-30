import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/widgets.dart';

import '../../../../shared/widgets/chrome/inline_nav_bar.dart';
import '../../../../shared/widgets/chrome/page_header.dart';
import '../../../../shared/widgets/panes/detail_pane.dart';

/// The header of a page Settings opens: beside the Settings list, the large
/// left title a detail pane wears (as the Circle thread's "Replies" does
/// beside its feed), level with "Settings" across the fold; pushed over the
/// list in one column, the inline bar with its back chevron and the small
/// centred title that says the page is one level down.
class SettingsPageHeader extends StatelessWidget {
  const SettingsPageHeader({super.key, required this.title});

  final String title;

  @override
  Widget build(BuildContext context) =>
      DetailPane.of(context)
          ? PageHeader(title: title)
          : InlineNavBar(title: title, parentTitle: tr('settings.title'));
}
