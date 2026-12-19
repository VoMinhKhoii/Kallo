import 'package:flutter_test/flutter_test.dart';
import 'package:kallo_mobile/models/logging/streaming.dart';

StreamErrorEvent _refused(int status, String code) => StreamErrorEvent(
  code: code,
  message: 'refused',
  retryable: false,
  status: status,
);

void main() {
  group('classifyPreStreamRefusal', () {
    test('a plain 403 is an error, not a consent prompt', () {
      // The origin lock, a WAF or Cloud Run — whatever code the client
      // derived from a body that was not ours.
      for (final code in ['HTTP_ERROR', 'FORBIDDEN', 'NOT_AUTHENTICATED']) {
        expect(classifyPreStreamRefusal(403, code), PreStreamRefusal.error);
        final event = _refused(403, code);
        expect(event.isAiConsentRequired, isFalse);
        expect(event.isPaymentRequired, isFalse);
      }
    });

    test('a 403 carrying ai_consent_required asks for consent', () {
      expect(
        classifyPreStreamRefusal(403, 'ai_consent_required'),
        PreStreamRefusal.consentRequired,
      );
      expect(_refused(403, 'ai_consent_required').isAiConsentRequired, isTrue);
    });

    test('a 402 is paymentRequired, whatever the code', () {
      expect(
        classifyPreStreamRefusal(402, 'feature_locked'),
        PreStreamRefusal.paymentRequired,
      );
      expect(_refused(402, 'anything').isPaymentRequired, isTrue);
    });

    test('only a 429 RATE_LIMITED daily_limit is the daily limit', () {
      expect(
        classifyPreStreamRefusal(429, 'RATE_LIMITED', 'daily_limit'),
        PreStreamRefusal.dailyLimit,
      );
      expect(
        classifyPreStreamRefusal(429, 'RATE_LIMITED'),
        PreStreamRefusal.rateLimited,
      );
      expect(
        classifyPreStreamRefusal(429, 'RATE_LIMITED', 'in_flight'),
        PreStreamRefusal.rateLimited,
      );
      expect(
        classifyPreStreamRefusal(429, 'OCR_RATE_LIMITED', 'daily_limit'),
        PreStreamRefusal.error,
      );
      expect(
        classifyPreStreamRefusal(503, 'RATE_LIMITED', 'daily_limit'),
        PreStreamRefusal.error,
      );
      final event = StreamErrorEvent.fromJson({
        'code': 'RATE_LIMITED',
        'message': 'used up',
        'retryable': true,
        'status': 429,
        'reason': 'daily_limit',
      });
      expect(event.refusal, PreStreamRefusal.dailyLimit);
      expect(event.toJson()['reason'], 'daily_limit');
    });

    test('a transport error with no status is an error', () {
      expect(
        classifyPreStreamRefusal(null, 'CONNECTION_ERROR'),
        PreStreamRefusal.error,
      );
    });
  });
}
