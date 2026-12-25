import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../shared/widgets/surface/kallo_button.dart';
import '../../../../theme/calm_tokens.dart';
import '../../../../theme/kallo_theme.dart';
import '../../data/feed_providers.dart';

class OlderMealsFooter extends ConsumerWidget {
  const OlderMealsFooter({
    required this.scope,
    required this.loading,
    super.key,
  });

  final String? scope;
  final bool loading;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    if (loading) {
      return Padding(
        padding: const EdgeInsets.all(KalloSpacing.sp2),
        child: Text(
          tr('groups.wall.loadingMore'),
          textAlign: TextAlign.center,
          style: dashMeta(),
        ),
      );
    }
    return Padding(
      padding: const EdgeInsets.fromLTRB(
        KalloSpacing.sp2,
        KalloSpacing.sp3,
        KalloSpacing.sp2,
        KalloSpacing.sp2,
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Semantics(
            liveRegion: true,
            child: Text(
              tr('groups.wall.loadMoreError'),
              textAlign: TextAlign.center,
              style: dashBody(color: kInkMuted),
            ),
          ),
          Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              KalloButton(
                title: tr('common.retry'),
                variant: KalloButtonVariant.ghost,
                onPressed:
                    () =>
                        ref
                            .read(sharedMealFeedProvider(scope).notifier)
                            .retryLoadMore(),
              ),
            ],
          ),
        ],
      ),
    );
  }
}
