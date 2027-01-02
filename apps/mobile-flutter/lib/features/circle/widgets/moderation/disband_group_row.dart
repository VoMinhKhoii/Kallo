import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../../../models/social/chat_group.dart';
import '../../../../shared/widgets/list/grouped_list_card.dart';
import '../../../../shared/widgets/list/list_row.dart';
import '../../logic/groups/disband_group_flow.dart';

class DisbandGroupRow extends ConsumerStatefulWidget {
  const DisbandGroupRow({required this.group, super.key});
  final ChatGroupDetail group;
  @override
  ConsumerState<DisbandGroupRow> createState() => _DisbandGroupRowState();
}

class _DisbandGroupRowState extends ConsumerState<DisbandGroupRow> {
  bool _deleting = false;
  Future<void> _confirm() async {
    if (_deleting) return;
    final sheet = ModalRoute.of(context);
    final deleted = await disbandGroupFlow(
      context,
      widget.group,
      onConfirmed: () => setState(() => _deleting = true),
      onDeleted: () async {
        if (sheet == null || !sheet.isCurrent) return;
        sheet.navigator?.pop();
        await sheet.completed;
      },
    );
    if (!deleted && mounted && _deleting) setState(() => _deleting = false);
  }

  @override
  Widget build(BuildContext context) => GroupedListCard(
    children: [
      ListRow(
        icon: LucideIcons.trash2300,
        label: tr('groups.info.disband'),
        danger: true,
        onTap: _deleting ? null : _confirm,
      ),
    ],
  );
}
