import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/widgets.dart';

import '../../../../theme/calm_tokens.dart';
import '../../../../theme/kallo_theme.dart';
import '../../data/links/invites.dart';

class InvitationWords extends StatelessWidget {
  const InvitationWords({
    required this.name,
    this.above,
    this.below,
    super.key,
  });

  factory InvitationWords.of(Invitation invitation) {
    String t(String key) =>
        tr('groups.invitation.$key', namedArgs: {'from': invitation.from});
    final from = invitation.from;
    final group = invitation.groupName;
    if (group != null) {
      return switch (invitation.status) {
        InvitationStatus.full => InvitationWords(
          name: group,
          below: t('groupFull'),
        ),
        InvitationStatus.joined => InvitationWords(
          above: t('groupJoined'),
          name: group,
        ),
        _ => InvitationWords(above: t('groupOpen'), name: group),
      };
    }
    return switch (invitation.status) {
      InvitationStatus.own => InvitationWords(name: t('friendOwn')),
      InvitationStatus.full => InvitationWords(
        name: from,
        below: t('friendFull'),
      ),
      InvitationStatus.joined => InvitationWords(
        above: t('friendJoined'),
        name: from,
      ),
      InvitationStatus.open => InvitationWords(
        name: from,
        below: t('friendOpen'),
      ),
    };
  }

  final String? above;
  final String name;
  final String? below;

  @override
  Widget build(BuildContext context) {
    Widget line(String text, TextStyle style) =>
        Text(text, style: style, textAlign: TextAlign.center);
    return MergeSemantics(
      child: Semantics(
        header: true,
        child: Column(
          spacing: KalloSpacing.sp2,
          children: [
            if (above case final text?) line(text, dashBody(color: kInkMuted)),
            line(
              name,
              dashHeadline().copyWith(
                fontSize: 36,
                height: 1.15,
                letterSpacing: -0.5,
              ),
            ),
            if (below case final text?) line(text, dashBody(color: kInkMuted)),
          ],
        ),
      ),
    );
  }
}
