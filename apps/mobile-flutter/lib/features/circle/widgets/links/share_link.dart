import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:share_plus/share_plus.dart';

import '../../../../services/env/env.dart';
import '../../../../shared/regional/regional.dart';
import '../../../../shared/widgets/surface/kallo_button.dart';
import '../../../../shared/widgets/toast/top_toast.dart';
import '../../../../theme/calm_tokens.dart';
import '../../../../theme/kallo_colors.dart';
import '../../../../theme/kallo_theme.dart';
import '../../data/links/invites.dart';
import '../invite/invite_controls.dart';

class ShareLink extends StatefulWidget {
  const ShareLink({
    required this.link,
    required this.text,
    this.label,
    super.key,
  });

  final InviteLink link;
  final String text;
  final String? label;

  @override
  State<ShareLink> createState() => _ShareLinkState();
}

class _ShareLinkState extends State<ShareLink> {
  bool _copyFailed = false;

  String get _url => '${Env.webBaseUrl}/i/${widget.link.code}';

  Future<void> _copy() async {
    try {
      await Clipboard.setData(ClipboardData(text: _url));
    } on PlatformException {
      if (mounted) setState(() => _copyFailed = true);
      return;
    }
    if (!mounted) return;
    setState(() => _copyFailed = false);
    showTopToast(context, tr('groups.invite.linkCopied'));
  }

  Future<void> _share(BuildContext button) async {
    final box = button.findRenderObject() as RenderBox;
    try {
      await Share.share(
        '${widget.text}\n$_url',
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
    final shown = _url.replaceFirst(RegExp('^https?://'), '');
    final copy = InviteGlyphAction(
      icon: LucideIcons.copy300,
      semanticsLabel: tr('groups.invite.copy'),
      onTap: _copy,
    );
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (widget.label case final label?)
          InviteValueRow(
            label: label,
            value: shown,
            selectable: _copyFailed,
            actions: [copy],
          )
        else
          Row(
            children: [
              Expanded(
                child:
                    _copyFailed
                        ? SelectableText(shown, style: dashBody())
                        : Text(shown, style: dashBody()),
              ),
              copy,
            ],
          ),
        Semantics(
          liveRegion: _copyFailed,
          child: Text(
            _copyFailed
                ? tr('groups.invite.copyFailed')
                : tr(
                  'groups.invite.expires',
                  namedArgs: {
                    'date': context.regional.day(widget.link.expiresAt),
                  },
                ),
            style: dashMeta(color: _copyFailed ? KalloColors.danger : null),
          ),
        ),
        const SizedBox(height: KalloSpacing.sp4),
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
