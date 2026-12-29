import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/foundation.dart' show defaultTargetPlatform;
import 'package:flutter/material.dart';

import '../../../../../theme/calm_tokens.dart';
import '../../../../../theme/kallo_colors.dart';
import '../../../../../theme/kallo_theme.dart';

class ComposerField extends StatelessWidget {
  const ComposerField({
    super.key,
    required this.controller,
    required this.controls,
    required this.focusNode,
    required this.growth,
    required this.cheat,
    this.extraControl = false,
    this.onChanged,
  });

  static const double restHeight = 52;
  static const double _besideButton = KalloSpacing.sp8;
  static const double _tallest = kDashBodyLine * 8 + KalloSpacing.sp3_5 * 2;
  static const double _caret = 20;
  static const double _iosCaretExtra = 2;

  final TextEditingController controller;
  final Widget controls;
  final FocusNode focusNode;
  final double growth;
  final bool cheat;
  final bool extraControl;
  final ValueChanged<String>? onChanged;

  @override
  Widget build(BuildContext context) => Stack(
    children: [
      Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        mainAxisSize: MainAxisSize.min,
        children: [
          Flexible(child: _field(context)),
          SizedBox(height: KalloIcons.hit * growth),
        ],
      ),
      Positioned(
        left: KalloSpacing.sp1,
        right: KalloSpacing.sp1,
        bottom: KalloSpacing.sp1,
        child: controls,
      ),
    ],
  );

  Widget _field(BuildContext context) {
    final resting = _besideButton * (1 - growth);
    final style = dashBody();
    return Transform.translate(
      offset: Offset(resting, 0),
      child: ConstrainedBox(
        constraints: const BoxConstraints(
          minHeight: restHeight,
          maxHeight: _tallest,
        ),
        child: TextField(
          controller: controller,
          onChanged: onChanged,
          focusNode: focusNode,
          maxLines: null,
          keyboardType: TextInputType.multiline,
          textInputAction: TextInputAction.newline,
          style: style,
          cursorColor: KalloColors.accent,
          cursorHeight: _cursorHeight(MediaQuery.textScalerOf(context)),
          decoration: InputDecoration(
            isCollapsed: true,
            filled: false,
            border: InputBorder.none,
            enabledBorder: InputBorder.none,
            focusedBorder: InputBorder.none,
            disabledBorder: InputBorder.none,
            contentPadding: EdgeInsets.fromLTRB(
              KalloSpacing.sp5,
              KalloSpacing.sp3_5,
              KalloSpacing.sp5 +
                  (controller.text.isEmpty
                      ? resting * 2 +
                          (extraControl ? KalloIcons.hit * (1 - growth) : 0)
                      : 0),
              KalloSpacing.sp3_5,
            ),
            hintText:
                cheat
                    ? 'logging.cheatPlaceholder'.tr()
                    : 'logging.composerPlaceholder'.tr(),
            hintMaxLines: 1,
            hintStyle: style.copyWith(color: kInkMuted),
          ),
        ),
      ),
    );
  }

  static double lineHeight(BuildContext context) =>
      MediaQuery.textScalerOf(context).scale(kDashBodyLine) +
      KalloSpacing.sp3_5 * 2;

  static double _cursorHeight(TextScaler scaler) {
    final drawn = scaler.scale(_caret);
    return switch (defaultTargetPlatform) {
      TargetPlatform.iOS || TargetPlatform.macOS => drawn - _iosCaretExtra,
      _ => drawn,
    };
  }
}
