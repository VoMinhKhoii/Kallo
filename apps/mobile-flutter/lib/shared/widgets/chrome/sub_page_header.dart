import 'package:flutter/widgets.dart';

import '../panes/detail_pane.dart';
import 'inline_nav_bar.dart';
import 'page_header.dart';

/// The header of a page opened from a list (a Settings page, Edit circle,
/// Send feedback): beside the list, the large left title a detail pane wears
/// (as the Circle thread's "Replies" does beside its feed), level with the
/// list's own title across the fold; pushed over the list in one column, the
/// inline bar with its back chevron and the small centred title that says
/// the page is one level down.
class SubPageHeader extends StatelessWidget {
  const SubPageHeader({
    super.key,
    required this.title,
    required this.parentTitle,
  });

  final String title;

  /// The list's title, for the back chevron's label.
  final String parentTitle;

  @override
  Widget build(BuildContext context) =>
      DetailPane.of(context)
          ? PageHeader(title: title)
          : InlineNavBar(title: title, parentTitle: parentTitle);
}
