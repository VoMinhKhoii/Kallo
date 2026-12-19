import '../../../../models/http/api_error.dart';

const int kReplyMaxLength = 500;

const int kReplyCountFrom = 450;

typedef ReplyAttempt = ({String text, String replyId});

int replyLength(String draft) => draft.trim().length;

bool replyTooLong(String draft) => replyLength(draft) > kReplyMaxLength;

bool replyCountShown(String draft) => replyLength(draft) >= kReplyCountFrom;

bool replyOutcomeUnknown(Object error) =>
    error is! ApiError || error.status == 408 || error.status >= 500;

ReplyAttempt replyAttemptFor(
  String text,
  ReplyAttempt? previous,
  String Function() newId,
) =>
    previous != null && previous.text == text
        ? previous
        : (text: text, replyId: newId());
