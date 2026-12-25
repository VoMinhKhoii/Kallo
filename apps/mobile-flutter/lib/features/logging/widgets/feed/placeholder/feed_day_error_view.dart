import 'package:flutter/material.dart';

import '../../terminal/logging_day_error_state.dart';

class FeedDayErrorView extends StatelessWidget {
  const FeedDayErrorView({
    super.key,
    this.header,
    required this.reserve,
    required this.busy,
    required this.onRetry,
  });

  final Widget? header;
  final double reserve;
  final bool busy;
  final VoidCallback onRetry;

  static const double _roomyHeight = 440;

  @override
  Widget build(BuildContext context) => CustomScrollView(
    physics: const AlwaysScrollableScrollPhysics(),
    keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
    slivers: [
      if (header != null) SliverToBoxAdapter(child: header),
      SliverLayoutBuilder(
        builder:
            (_, constraints) => SliverFillRemaining(
              hasScrollBody: false,
              child: Padding(
                padding: EdgeInsets.only(bottom: reserve),
                child: LoggingDayErrorState(
                  busy: busy,
                  onRetry: onRetry,
                  tight:
                      constraints.viewportMainAxisExtent -
                          constraints.precedingScrollExtent -
                          reserve <
                      _roomyHeight,
                ),
              ),
            ),
      ),
    ],
  );
}
