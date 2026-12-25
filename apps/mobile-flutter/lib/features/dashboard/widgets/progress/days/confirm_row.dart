import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/widgets.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../../../../theme/calm_tokens.dart';
import '../page/progress_metrics.dart';

class ConfirmRow extends StatelessWidget {
  const ConfirmRow({super.key, required this.count, required this.onTap});

  final int count;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => Semantics(
    button: true,
    child: GestureDetector(
      behavior: HitTestBehavior.opaque,
      onTap: onTap,
      child: SizedBox(
        height: ProgressMetrics.of(context).confirmRow,
        child: Row(
          children: [
            Expanded(
              child: Align(
                alignment: Alignment.centerLeft,
                child: FittedBox(
                  fit: BoxFit.scaleDown,
                  child: Text(
                    plural('dashboard.progressView.toConfirm', count),
                    maxLines: 1,
                    style: dashBody(),
                  ),
                ),
              ),
            ),
            Transform.translate(
              offset: const Offset(5, 0),
              child: Icon(
                LucideIcons.chevronRight300,
                size: 18,
                color: kInkMuted,
              ),
            ),
          ],
        ),
      ),
    ),
  );
}
