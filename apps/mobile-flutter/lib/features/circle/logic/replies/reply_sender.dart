import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:uuid/uuid.dart';

import '../../data/feed_mutations.dart';
import 'reply_draft.dart';

enum ReplyOutcome { posted, unconfirmed, failed }

class ReplySender extends ChangeNotifier {
  ReplySender(this._draft, {String Function()? newId})
    : _newId = newId ?? const Uuid().v4 {
    _draft.addListener(_onDraftChanged);
  }

  final TextEditingController _draft;
  final String Function() _newId;
  ReplyAttempt? _attempt;
  bool _submitting = false;
  bool _unconfirmed = false;
  bool _disposed = false;

  bool get submitting => _submitting;

  bool get unconfirmed => _unconfirmed;

  void _onDraftChanged() {
    if (_attempt == null || _attempt?.text == _draft.text) return;
    _attempt = null;
    if (!_unconfirmed) return;
    _unconfirmed = false;
    notifyListeners();
  }

  Future<ReplyOutcome?> send(
    ProviderContainer ref, {
    required String shareId,
    String? scope,
  }) async {
    final text = _draft.text;
    if (text.trim().isEmpty || _submitting || replyTooLong(text)) return null;
    final attempt = replyAttemptFor(text, _attempt, _newId);
    _attempt = attempt;
    _submitting = true;
    _unconfirmed = false;
    notifyListeners();
    var outcome = ReplyOutcome.posted;
    try {
      await createShareReply(
        ref,
        shareId: shareId,
        body: text.trim(),
        replyId: attempt.replyId,
        scope: scope,
      );
    } catch (error) {
      outcome =
          replyOutcomeUnknown(error)
              ? ReplyOutcome.unconfirmed
              : ReplyOutcome.failed;
    }
    if (_disposed) return null;
    final current = _draft.text == text;
    if (outcome == ReplyOutcome.posted) {
      _attempt = null;
      if (current) _draft.clear();
    }
    _submitting = false;
    _unconfirmed = outcome == ReplyOutcome.unconfirmed && current;
    notifyListeners();
    return outcome;
  }

  @override
  void dispose() {
    _disposed = true;
    _draft.removeListener(_onDraftChanged);
    super.dispose();
  }
}
