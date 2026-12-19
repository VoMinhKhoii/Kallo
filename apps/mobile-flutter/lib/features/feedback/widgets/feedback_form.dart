import 'dart:math' as math;

import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';

import '../../../shared/widgets/form/segmented/segmented_strip.dart';
import '../../../shared/widgets/surface/kallo_button.dart';
import '../../../theme/calm_tokens.dart';
import '../../../theme/kallo_colors.dart';
import '../../../theme/kallo_theme.dart';
import '../logic/feedback_problem.dart';
import 'feedback_fields.dart';

const int kMaxFeedbackMessageLength = 4000;

/// The feedback form body.
///
/// No title and no description here: the title lives in the inline bar
/// and the description only restated it. The one label that survives is
/// "What's this about?" — a question the type control answers, not a repeat of
/// anything. The message field needs none: its placeholder already asks.
class FeedbackForm extends StatelessWidget {
  const FeedbackForm({
    super.key,
    required this.type,
    required this.onTypeChanged,
    required this.message,
    required this.image,
    required this.busy,
    required this.picking,
    required this.problem,
    required this.onPickImage,
    required this.onRemoveImage,
    required this.onSubmit,
  });

  final String type;
  final ValueChanged<String> onTypeChanged;
  final TextEditingController message;
  final XFile? image;
  final bool busy;
  final bool picking;
  final FeedbackProblem? problem;
  final VoidCallback onPickImage;
  final VoidCallback onRemoveImage;
  final VoidCallback onSubmit;

  @override
  Widget build(BuildContext context) {
    final canSubmit = message.text.trim().isNotEmpty && !busy && !picking;
    final shown = problem;
    return ListView(
      // The same shape as settings' `SettingsSpacing.rowList`
      // (`features/settings/logic/settings_spacing.dart`) — inlined rather
      // than imported, because feedback is its own feature and one page's
      // padding is not worth a cross-feature dependency. The bottom clears
      // the home indicator, which the hand-rolled sp6 used to ignore — or
      // the keyboard while it is up: this page is pushed under `/settings`,
      // which has no `Scaffold` to shrink it, so without the keyboard's
      // height here "Gửi góp ý" sat under the keys with no way to scroll it
      // out while typing (2026-09-28).
      padding: EdgeInsets.fromLTRB(
        KalloSpacing.sp3,
        KalloSpacing.sp2,
        KalloSpacing.sp3,
        KalloSpacing.sp8 +
            math.max(
              MediaQuery.viewPaddingOf(context).bottom,
              MediaQuery.viewInsetsOf(context).bottom,
            ),
      ),
      keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
      children: [
        Text(tr('settings.feedback.typeLabel'), style: dashMeta()),
        const SizedBox(height: KalloSpacing.sp2),
        // The app's segmented control, each kind told apart by its glyph as
        // much as its word — the pill strip onboarding uses, not a row of
        // bordered chips.
        AbsorbPointer(
          absorbing: busy,
          child: SegmentedStrip(
            options: [
              for (final kind in kFeedbackTypes)
                OptionStripItem(
                  value: kind.value,
                  label: tr('settings.feedback.types.${kind.value}'),
                  icon: kind.icon,
                ),
            ],
            activeIndex: kFeedbackTypes.indexWhere((k) => k.value == type),
            onChange: onTypeChanged,
          ),
        ),
        const SizedBox(height: KalloSpacing.sp4),

        _MessageField(controller: message, type: type, busy: busy),
        const SizedBox(height: 4),
        Align(
          alignment: Alignment.centerRight,
          child: Text(
            '${message.text.characters.length} / $kMaxFeedbackMessageLength',
            style: dashMeta(tabular: true),
          ),
        ),
        const SizedBox(height: KalloSpacing.sp2),

        FeedbackScreenshotField(
          file: image,
          onAdd: busy || picking ? null : onPickImage,
          onRemove: busy ? null : onRemoveImage,
        ),

        if (shown != null) ...[
          const SizedBox(height: KalloSpacing.sp3),
          Semantics(
            liveRegion: true,
            child: Text(
              tr(shown.messageKey),
              textAlign: TextAlign.center,
              style: dashMeta(color: KalloColors.danger),
            ),
          ),
        ],

        const SizedBox(height: KalloSpacing.sp5),
        KalloButton(
          title: tr(
            problem == FeedbackProblem.screenshotTooLarge
                ? 'settings.feedback.submitWithoutScreenshot'
                : 'settings.feedback.submit',
          ),
          loading: busy,
          disabled: !canSubmit,
          onPressed: canSubmit ? onSubmit : null,
        ),
      ],
    );
  }
}

/// The message box.
///
/// Deliberately NOT [KalloTextField]: that primitive is the app's full-round
/// 52pt single-line input pill, and this field is six lines tall. It borrows
/// the CARD idiom instead — card surface, `KalloRadii.xxxl` (22, the app's
/// card radius, not the 12 it used to draw), one hairline border, 16/12
/// padding, body text — so a multi-line field reads as the card it is.
class _MessageField extends StatelessWidget {
  const _MessageField({
    required this.controller,
    required this.type,
    required this.busy,
  });

  final TextEditingController controller;
  final String type;
  final bool busy;

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: BoxDecoration(
        color: KalloColors.elev,
        borderRadius: BorderRadius.circular(KalloRadii.xxxl),
        border: Border.all(color: KalloColors.borderSoft),
      ),
      padding: const EdgeInsets.symmetric(
        horizontal: KalloSpacing.sp4,
        vertical: KalloSpacing.sp3,
      ),
      child: TextField(
        controller: controller,
        enabled: !busy,
        maxLines: 6,
        maxLength: kMaxFeedbackMessageLength,
        cursorColor: kInk,
        style: dashBody(),
        decoration: InputDecoration(
          isDense: true,
          counterText: '',
          // All four, plus filled:false. The app theme sets `filled: true`
          // and an OutlineInputBorder on `enabledBorder`, so clearing only
          // `border` left the field painting its own box INSIDE this
          // container — the nested-card look.
          filled: false,
          border: InputBorder.none,
          enabledBorder: InputBorder.none,
          focusedBorder: InputBorder.none,
          disabledBorder: InputBorder.none,
          contentPadding: EdgeInsets.zero,
          hintText: tr('settings.feedback.placeholder.$type'),
          hintStyle: dashBody(color: kInkMuted),
        ),
      ),
    );
  }
}
