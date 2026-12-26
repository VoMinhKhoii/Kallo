import 'dart:async';

import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/gestures.dart' show kDoubleTapTimeout;
import 'package:flutter/widgets.dart';

import '../../../../shared/logic/display_format.dart';
import '../../../../shared/widgets/sheet/kallo_sheet_header.dart';
import '../../../../shared/widgets/sheet/sheet_capsule_button.dart';
import '../../../../theme/calm_tokens.dart';

class AwaitingDayHeader extends StatefulWidget {
  const AwaitingDayHeader({
    super.key,
    required this.title,
    required this.pending,
    required this.onSkip,
  });

  final String title;
  final bool pending;
  final VoidCallback onSkip;

  @override
  State<AwaitingDayHeader> createState() => _AwaitingDayHeaderState();
}

class _AwaitingDayHeaderState extends State<AwaitingDayHeader> {
  Timer? _justSkipped;

  @override
  void dispose() {
    _justSkipped?.cancel();
    super.dispose();
  }

  void _skip() {
    setState(
      () =>
          _justSkipped = Timer(
            kDoubleTapTimeout,
            () => setState(() => _justSkipped = null),
          ),
    );
    widget.onSkip();
  }

  @override
  Widget build(BuildContext context) => KalloSheetHeader(
    titleWidget: FittedBox(
      fit: BoxFit.scaleDown,
      child: Text(widget.title, maxLines: 1, style: kSheetTitle()),
    ),
    closeEnabled: !widget.pending,
    trailing: IgnorePointer(
      ignoring: _justSkipped != null,
      child: SheetCapsuleButton(
        label: tr('dashboard.adherenceHeatmap.dayDialog.skip'),
        onTap: widget.pending ? null : _skip,
      ),
    ),
  );
}

class AwaitingDayNote extends StatelessWidget {
  const AwaitingDayNote({super.key, required this.calories});

  final double? calories;

  @override
  Widget build(BuildContext context) => Text(
    'logging.feedArea.partialDayNotice.confirmBody'.tr(
      namedArgs: {
        'calories': formatCount((calories ?? 0).round(), localeOf(context)),
      },
    ),
    style: dashMeta(color: kInkMuted),
  );
}
