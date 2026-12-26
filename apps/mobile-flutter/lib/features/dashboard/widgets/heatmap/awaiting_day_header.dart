import 'dart:async';

import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/gestures.dart' show kDoubleTapTimeout;
import 'package:flutter/widgets.dart';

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
  final VoidCallback? onSkip;

  @override
  State<AwaitingDayHeader> createState() => _AwaitingDayHeaderState();
}

class _AwaitingDayHeaderState extends State<AwaitingDayHeader> {
  Timer? _dayTurned;

  @override
  void didUpdateWidget(AwaitingDayHeader old) {
    super.didUpdateWidget(old);
    if (old.title != widget.title && _dayTurned == null) _lock();
  }

  @override
  void dispose() {
    _dayTurned?.cancel();
    super.dispose();
  }

  void _lock() {
    _dayTurned = Timer(
      kDoubleTapTimeout,
      () => setState(() => _dayTurned = null),
    );
  }

  void _skip() {
    if (_dayTurned != null) return;
    setState(_lock);
    widget.onSkip?.call();
  }

  @override
  Widget build(BuildContext context) => KalloSheetHeader(
    titleWidget: FittedBox(
      fit: BoxFit.scaleDown,
      child: Text(widget.title, maxLines: 1, style: kSheetTitle()),
    ),
    closeEnabled: !widget.pending,
    trailing:
        widget.onSkip == null
            ? null
            : IgnorePointer(
              ignoring: _dayTurned != null,
              child: SheetCapsuleButton(
                key: ValueKey(widget.title),
                label: tr('dashboard.adherenceHeatmap.dayDialog.skip'),
                onTap: widget.pending ? null : _skip,
              ),
            ),
  );
}
