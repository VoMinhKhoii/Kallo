import 'package:flutter/cupertino.dart';
import 'package:flutter/services.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../../theme/calm_tokens.dart';
import '../../../theme/kallo_colors.dart';
import '../../../theme/kallo_theme.dart';
import 'morph/kallo_morph_menu.dart';

class KalloPullDownOption<T> {
  const KalloPullDownOption({
    required this.value,
    required this.label,
    this.detail,
  });

  final T value;
  final String label;
  final String? detail;
}

class KalloPullDown<T> extends StatelessWidget {
  const KalloPullDown({
    super.key,
    required this.value,
    required this.display,
    required this.options,
    required this.onChanged,
    this.semanticLabel,
  });

  final T value;
  final String display;
  final List<KalloPullDownOption<T>> options;
  final ValueChanged<T>? onChanged;
  final String? semanticLabel;

  @override
  Widget build(BuildContext context) => KalloMorphMenu(
    label: semanticLabel,
    root: KalloMorphMenuPage(
      rows: [
        for (final option in options)
          KalloMorphMenuRow(
            label: option.label,
            detail: option.detail,
            checked: option.value == value,
            onPick: () {
              if (option.value != value) onChanged?.call(option.value);
            },
          ),
      ],
    ),
    builder: _button,
  );

  Widget _button(BuildContext context, KalloMorphMenuHandle menu) {
    final enabled = onChanged != null && options.length > 1;
    void open() {
      HapticFeedback.lightImpact();
      menu.toggle();
    }

    return Semantics(
      key: menu.triggerKey,
      button: true,
      enabled: enabled,
      expanded: enabled ? menu.isOpen : null,
      label: semanticLabel,
      value: display,
      onTap: enabled ? open : null,
      excludeSemantics: true,
      child: CupertinoButton(
        onPressed: enabled ? open : null,
        padding: EdgeInsets.zero,
        minimumSize: const Size.square(KalloIcons.hit),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Flexible(
              child: Text(
                display,
                style: dashBody(),
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
              ),
            ),
            if (enabled) ...[
              const SizedBox(width: KalloSpacing.sp1),
              Icon(
                LucideIcons.chevronsUpDown300,
                size: KalloIcons.tertiary,
                color: KalloColors.textMuted,
              ),
            ],
          ],
        ),
      ),
    );
  }
}
