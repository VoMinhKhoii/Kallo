export const AI_CONSENT_VERSION = 2;

export type AiConsentStatus = 'none' | 'outdated' | 'current';

interface AiConsentRecord {
  aiProcessingConsentedAt: Date | null;
  aiProcessingConsentVersion: number | null;
}

export function aiConsentStatus(
  profile: AiConsentRecord | null
): AiConsentStatus {
  if (!profile?.aiProcessingConsentedAt) return 'none';
  return (profile.aiProcessingConsentVersion ?? 1) >= AI_CONSENT_VERSION
    ? 'current'
    : 'outdated';
}
