import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';

import '../../../../shared/widgets/typography/meta_action.dart';
import '../../../../theme/calm_tokens.dart';
import '../../../../theme/kallo_colors.dart';
import '../../logic/feed/analysis/analysis_attempt.dart';
import '../../logic/logging_spacing.dart';
import '../relog/mention_text_controller.dart';

class ConsentKeptNote extends StatelessWidget {
  const ConsentKeptNote({
    super.key,
    required this.attempt,
    required this.composer,
    required this.onReview,
  });

  final AnalysisAttempt attempt;
  final MentionTextEditingController composer;
  final VoidCallback onReview;

  @override
  Widget build(BuildContext context) => ListenableBuilder(
    listenable: composer,
    builder: (context, _) {
      if (!attempt.owns(composer.snapshot())) return const SizedBox.shrink();
      return Padding(
        padding: const EdgeInsets.only(bottom: LoggingSpacing.block),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Semantics(
              liveRegion: true,
              child: Text(
                'logging.aiConsent.noteKept'.tr(),
                textAlign: TextAlign.center,
                style: dashMeta(color: KalloColors.danger),
              ),
            ),
            MetaAction(
              label: 'logging.aiConsent.review'.tr(),
              color: kInk,
              onTap: onReview,
            ),
          ],
        ),
      );
    },
  );
}
