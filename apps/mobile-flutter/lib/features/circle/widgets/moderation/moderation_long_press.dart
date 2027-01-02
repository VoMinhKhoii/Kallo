import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../../../models/social/circle.dart';
import '../../../../models/social/moderation.dart';
import '../../../../shared/widgets/menu/kallo_hold_menu.dart';
import '../../../../shared/widgets/menu/morph/kallo_morph_menu.dart';
import '../../logic/moderation_flows.dart';

class ModerationLongPress extends ConsumerStatefulWidget {
  const ModerationLongPress({
    super.key,
    required this.kind,
    required this.targetId,
    required this.author,
    required this.isSelf,
    this.actions = const [],
    required this.child,
  });

  final ReportTargetKind kind;
  final String targetId;
  final CircleProfile author;
  final bool isSelf;
  final List<KalloMorphMenuRow> actions;
  final Widget child;

  @override
  ConsumerState<ModerationLongPress> createState() =>
      _ModerationLongPressState();
}

class _ModerationLongPressState extends ConsumerState<ModerationLongPress> {
  bool _busy = false;

  Future<void> _run(Future<void> Function() flow) async {
    setState(() => _busy = true);
    try {
      await flow();
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    if (widget.isSelf && widget.actions.isEmpty) return widget.child;
    final author = widget.author;
    return KalloHoldMenu(
      enabled: !_busy,
      plate: true,
      rows: [
        ...widget.actions,
        if (!widget.isSelf) ...[
          KalloMorphMenuRow(
            label: tr(
              widget.kind == ReportTargetKind.reply
                  ? 'groups.moderation.reportReply'
                  : 'groups.moderation.reportPost',
            ),
            icon: LucideIcons.flag300,
            onPick:
                () => _run(
                  () => reportFlow(
                    context,
                    ref,
                    kind: widget.kind,
                    targetId: widget.targetId,
                    author: author,
                  ),
                ),
          ),
          KalloMorphMenuRow(
            label: tr(
              'groups.moderation.blockName',
              namedArgs: {'name': author.label},
            ),
            icon: LucideIcons.ban300,
            onPick: () => _run(() => blockFlow(context, ref, author)),
          ),
        ],
      ],
      child: widget.child,
    );
  }
}
