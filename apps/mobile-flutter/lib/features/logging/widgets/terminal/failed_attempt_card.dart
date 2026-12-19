import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';

import '../../logic/logging_spacing.dart';
import '../../../../theme/calm_tokens.dart';
import '../../../../theme/kallo_colors.dart';
import '../../../../theme/kallo_theme.dart';
import 'terminal_card_buttons.dart';

String failedAttemptExplanation({
  required bool retryable,
  bool dailyLimit = false,
  String? rateLimitMessage,
}) {
  if (dailyLimit) return 'logging.failedAttempt.dailyLimit.card'.tr();
  if (rateLimitMessage != null) return rateLimitMessage;
  return (retryable
          ? 'logging.failedAttempt.message'
          : 'logging.failedAttempt.cannotRetry')
      .tr();
}

class FailedAttemptCard extends StatelessWidget {
  const FailedAttemptCard({
    super.key,
    required this.rawInput,
    this.rateLimitMessage,
    required this.retryable,
    required this.onRetry,
    required this.onDiscard,
    this.dailyLimit = false,
  });

  final String rawInput;
  final String? rateLimitMessage;
  final bool retryable;
  final bool dailyLimit;
  final VoidCallback onRetry;
  final VoidCallback onDiscard;

  @override
  Widget build(BuildContext context) {
    final canRetry = retryable && !dailyLimit;
    return Container(
      padding: LoggingSpacing.card,
      decoration: BoxDecoration(
        color: KalloColors.elev,
        borderRadius: BorderRadius.circular(KalloRadii.card),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(rawInput, style: dashBody()),
          const SizedBox(height: KalloSpacing.sp2),
          Semantics(
            liveRegion: true,
            child: Text(
              failedAttemptExplanation(
                retryable: retryable,
                dailyLimit: dailyLimit,
                rateLimitMessage: rateLimitMessage,
              ),
              style: dashMeta(color: KalloColors.danger),
            ),
          ),
          const SizedBox(height: KalloSpacing.sp2),
          Row(
            children: [
              if (canRetry) ...[
                Expanded(
                  child: TerminalTextAction(
                    label: 'logging.failedAttempt.tryAgain'.tr(),
                    onTap: onRetry,
                  ),
                ),
                Container(width: 1, height: 16, color: kHairline),
              ],
              Expanded(
                child: TerminalTextAction(
                  label: 'logging.discard'.tr(),
                  onTap: onDiscard,
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}
