import 'package:flutter/cupertino.dart';
import 'package:flutter/services.dart';

import '../../../shared/widgets/dialog/kallo_alert_surface.dart';
import '../../../shared/widgets/dialog/kallo_confirm_actions.dart';
import '../../../shell/window/window_layout.dart';
import '../../../shell/window/window_regions.dart';
import '../../../theme/calm_tokens.dart';
import '../../../theme/kallo_colors.dart';
import '../../../theme/kallo_theme.dart';
import 'choice_link.dart';

const Key kChoiceDialogSurface = Key('choice-dialog-surface');

Future<T?> showChoiceDialog<T>(BuildContext context, WidgetBuilder builder) {
  HapticFeedback.lightImpact();
  return showGeneralDialog<T>(
    context: context,
    barrierDismissible: true,
    barrierLabel: CupertinoLocalizations.of(context).modalBarrierDismissLabel,
    barrierColor: kKalloAlertBarrier,
    transitionDuration: kKalloAlertFade,
    transitionBuilder: kalloAlertTransition,
    useRootNavigator: true,
    pageBuilder: (dialogContext, _, __) => builder(dialogContext),
  );
}

class ChoiceDialog extends StatelessWidget {
  const ChoiceDialog({
    super.key,
    required this.title,
    required this.body,
    required this.note,
    required this.acceptLabel,
    required this.declineLabel,
    required this.saving,
    required this.onAccept,
    required this.onDecline,
    this.linkLabel,
    this.onLink,
    this.error,
  });

  final String title;
  final String body;
  final String note;
  final String acceptLabel;
  final String declineLabel;
  final KalloConfirmAnswer? saving;
  final VoidCallback onAccept;
  final VoidCallback onDecline;
  final String? linkLabel;
  final VoidCallback? onLink;
  final String? error;

  @override
  Widget build(BuildContext context) {
    final frame = WindowRegions(
      WindowLayout.of(context),
    ).dialogFrame(kKalloAlertMaxWidth);
    final link = linkLabel;
    final error = this.error;
    return Padding(
      padding: frame.padding,
      child: LayoutBuilder(
        builder:
            (context, screen) => Center(
              child: Padding(
                padding: const EdgeInsets.symmetric(vertical: KalloSpacing.sp6),
                child: SizedBox(
                  key: kChoiceDialogSurface,
                  width: kalloAlertWidth(
                    screen.maxWidth,
                  ).clamp(0, frame.maxWidth),
                  child: KalloAlertSurface(
                    child: DefaultTextStyle(
                      style: dashBody().copyWith(
                        decoration: TextDecoration.none,
                      ),
                      child: SingleChildScrollView(
                        child: Column(
                          mainAxisSize: MainAxisSize.min,
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            Padding(
                              padding: EdgeInsets.fromLTRB(
                                kKalloAlertTextInset,
                                KalloSpacing.sp5,
                                kKalloAlertTextInset,
                                link == null
                                    ? KalloSpacing.sp6
                                    : KalloSpacing.sp4,
                              ),
                              child: Semantics(
                                container: true,
                                child: Column(
                                  mainAxisSize: MainAxisSize.min,
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Semantics(
                                      header: true,
                                      child: Text(title, style: kSheetTitle()),
                                    ),
                                    const SizedBox(height: KalloSpacing.sp2),
                                    Text(body, style: dashBody()),
                                    const SizedBox(height: KalloSpacing.sp2),
                                    Text(
                                      note,
                                      style: dashBody(color: kInkMuted),
                                    ),
                                    if (link != null)
                                      ChoiceLink(
                                        label: link,
                                        onTap: saving == null ? onLink : null,
                                      ),
                                  ],
                                ),
                              ),
                            ),
                            if (error != null)
                              Padding(
                                padding: const EdgeInsets.fromLTRB(
                                  kKalloAlertTextInset,
                                  0,
                                  kKalloAlertTextInset,
                                  KalloSpacing.sp4,
                                ),
                                child: Semantics(
                                  liveRegion: true,
                                  child: Text(
                                    error,
                                    style: dashMeta(color: KalloColors.danger),
                                  ),
                                ),
                              ),
                            Padding(
                              padding: const EdgeInsets.fromLTRB(
                                kKalloAlertActionInset,
                                0,
                                kKalloAlertActionInset,
                                kKalloAlertActionInset,
                              ),
                              child: KalloConfirmActions(
                                confirmLabel: acceptLabel,
                                cancelLabel: declineLabel,
                                destructive: false,
                                saving: saving,
                                onConfirm: onAccept,
                                onCancel: onDecline,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            ),
      ),
    );
  }
}
