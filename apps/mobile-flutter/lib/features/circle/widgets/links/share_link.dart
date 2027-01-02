import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/cupertino.dart';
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
    final label = widget.label;
    final shown = _url.replaceFirst(RegExp('^https?://'), '');
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        ConstrainedBox(
          constraints: BoxConstraints(minHeight: label == null ? 44 : 60),
          child: Row(
            children: [
              Expanded(
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    if (label != null) Text(label, style: dashMeta()),
                    if (_copyFailed)
                      SelectableText(shown, style: dashBody())
                    else
                      Text(
                        shown,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: dashBody(),
                      ),
                  ],
                ),
              ),
              Semantics(
                label: tr('groups.invite.copy'),
                child: CupertinoButton(
                  minimumSize: const Size.square(KalloIcons.hit),
                  padding: EdgeInsets.zero,
                  alignment: Alignment.centerRight,
                  onPressed: _copy,
                  child: Icon(
                    LucideIcons.copy300,
                    size: KalloIcons.size,
                    color: kInkMuted,
                  ),
                ),
              ),
            ],
          ),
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
