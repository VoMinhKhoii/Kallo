import type { AiConsentSubject } from '@/lib/domain/privacy/ai-consent';

export const AI_CONSENT_TEXT_DATE = new Date('2026-12-09T00:00:00+07:00');

export type AiConsentStatus = 'none' | 'outdated' | 'current';

export function aiConsentStatus(
  profile: AiConsentSubject | null
): AiConsentStatus {
  const consentedAt = profile?.aiProcessingConsentedAt;
  if (!consentedAt) return 'none';
  return consentedAt >= AI_CONSENT_TEXT_DATE ? 'current' : 'outdated';
}
