enum FeedbackProblem {
  screenshotTooLarge('settings.feedback.screenshotTooLarge'),
  photoPermission('settings.feedback.photoPermission'),
  uploadFailed('settings.feedback.uploadError'),
  unconfirmed('settings.feedback.unconfirmedError'),
  hourlyLimit('settings.feedback.rateLimitError'),
  refused('settings.feedback.error');

  const FeedbackProblem(this.messageKey);

  final String messageKey;
}
