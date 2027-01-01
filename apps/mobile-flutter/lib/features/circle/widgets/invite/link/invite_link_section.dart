import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:share_plus/share_plus.dart';

import '../../../../../models/social/circle.dart';
import '../../../../../services/env/env.dart';
import '../../../../../shared/widgets/surface/kallo_button.dart';
import '../../../../../shared/widgets/toast/top_toast.dart';
import '../../../../../theme/calm_tokens.dart';
import '../../../../../theme/kallo_colors.dart';
import '../../../../../theme/kallo_theme.dart';
import '../invite_controls.dart';
import 'invite_link_editor.dart';

String inviteLinkFor(BuildContext context, String handle) =>
    '${Env.webBaseUrl}/${context.locale.languageCode}/invite/$handle';

class InviteLinkSection extends StatefulWidget {
  const InviteLinkSection({super.key, required this.profile});

  final CircleProfile profile;

  @override
  State<InviteLinkSection> createState() => _InviteLinkSectionState();
}

class _InviteLinkSectionState extends State<InviteLinkSection> {
  bool _editing = false;
  bool _copyFailed = false;

  String get _link => inviteLinkFor(context, widget.profile.handle);

  Future<void> _copy() async {
    try {
      await Clipboard.setData(ClipboardData(text: _link));
    } on PlatformException {
      if (mounted) setState(() => _copyFailed = true);
      return;
    }
    if (!mounted) return;
    HapticFeedback.lightImpact();
    setState(() => _copyFailed = false);
    showTopToast(context, tr('groups.invite.linkCopied'));
  }

  Future<void> _share(BuildContext button) async {
    final box = button.findRenderObject() as RenderBox;
    try {
      await Share.share(
        "${tr('groups.invite.shareText')}\n$_link",
        sharePositionOrigin: box.localToGlobal(Offset.zero) & box.size,
      );
    } catch (_) {
      if (button.mounted) {
        showTopToast(
          button,
          tr('groups.invite.shareError'),
          variant: TopToastVariant.error,
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_editing) {
      return InviteLinkEditor(
        handle: widget.profile.handle,
        onClose: () => setState(() => _editing = false),
      );
    }
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        InviteValueRow(
          label: tr('groups.invite.yourLink'),
          value: _link,
          selectable: _copyFailed,
          actions: [
            InviteGlyphAction(
              icon: LucideIcons.pencil300,
              semanticsLabel: tr('groups.invite.editTitle'),
              onTap:
                  () => setState(() {
                    _editing = true;
                    _copyFailed = false;
                  }),
            ),
            InviteGlyphAction(
              icon: LucideIcons.copy300,
              semanticsLabel: tr('groups.invite.copy'),
              onTap: _copy,
            ),
          ],
        ),
        const SizedBox(height: KalloSpacing.sp2),
        Semantics(
          liveRegion: _copyFailed,
          child: Text(
            _copyFailed
                ? tr('groups.invite.copyFailed')
                : tr('groups.invite.description'),
            style: dashMeta(color: _copyFailed ? KalloColors.danger : null),
          ),
        ),
        const SizedBox(height: KalloSpacing.sp3),
        Builder(
          builder:
              (button) => KalloButton(
                title: tr('groups.invite.shareLink'),
                onPressed: () => _share(button),
              ),
        ),
      ],
    );
  }
}
