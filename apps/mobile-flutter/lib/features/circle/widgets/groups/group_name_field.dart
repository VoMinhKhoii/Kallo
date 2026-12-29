import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/cupertino.dart';

import '../../../../theme/calm_tokens.dart';
import '../../../../theme/kallo_theme.dart';

class GroupNameField extends StatelessWidget {
  const GroupNameField({
    required this.controller,
    required this.onChanged,
    super.key,
  });

  final TextEditingController controller;
  final VoidCallback onChanged;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      Text(tr('groups.createGroup.nameLabel'), style: kGroupLabel()),
      const SizedBox(height: KalloSpacing.sp2),
      CupertinoTextField(
        controller: controller,
        maxLength: 60,
        textCapitalization: TextCapitalization.sentences,
        textInputAction: TextInputAction.next,
        onChanged: (_) => onChanged(),
        placeholder: tr('groups.createGroup.namePlaceholder'),
        style: dashBody(),
        placeholderStyle: dashBody(color: kInkMuted),
        cursorColor: kInk,
        padding: const EdgeInsets.all(KalloSpacing.sp3),
        decoration: BoxDecoration(
          color: kCardSurface,
          borderRadius: BorderRadius.circular(KalloRadii.containerLg),
        ),
      ),
    ],
  );
}
