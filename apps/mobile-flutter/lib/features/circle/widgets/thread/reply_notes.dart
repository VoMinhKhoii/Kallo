import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';

import '../../../../theme/calm_tokens.dart';
import '../../../../theme/kallo_colors.dart';
import '../../../../theme/kallo_theme.dart';
import '../../logic/circle_spacing.dart';
import '../../logic/replies/reply_draft.dart';

class ReplyNotes extends StatelessWidget {
  const ReplyNotes({
    required this.controller,
    required this.unconfirmed,
    super.key,
  });

  static const double textInset = kReplyDockGap * 2 + kReplyAvatar;

  final TextEditingController controller;
  final bool unconfirmed;

  @override
  Widget build(BuildContext context) {
    return ValueListenableBuilder<TextEditingValue>(
      valueListenable: controller,
      builder: (context, value, _) {
        final counted = replyCountShown(value.text);
        if (!counted && !unconfirmed) return const SizedBox.shrink();
        final count = replyLength(value.text);
        final over = count > kReplyMaxLength;
        return Padding(
          padding: const EdgeInsets.only(
            left: textInset,
            right: kReplyDockGap,
            top: KalloSpacing.sp1,
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            spacing: KalloSpacing.sp1,
            children: [
              if (counted)
                Semantics(
                  key: const Key('reply-count'),
                  container: true,
                  label: tr(
                    'groups.feed.replyCount',
                    namedArgs: {'count': '$count', 'max': '$kReplyMaxLength'},
                  ),
                  liveRegion: over,
                  excludeSemantics: true,
                  child: Text(
                    '$count / $kReplyMaxLength',
                    style: dashMeta(
                      color: over ? KalloColors.danger : kInkMuted,
                      tabular: true,
                    ),
                  ),
                ),
              if (unconfirmed)
                Semantics(
                  liveRegion: true,
                  child: Text(
                    tr('groups.feed.replyUnconfirmed'),
                    key: const Key('reply-unconfirmed'),
                    style: dashMeta(color: KalloColors.danger),
                  ),
                ),
            ],
          ),
        );
      },
    );
  }
}
