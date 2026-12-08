import { describe, expect, it } from 'vitest';
import { hasAiConsent } from '@/lib/domain/privacy/ai-consent';
import {
  AI_CONSENT_VERSION,
  aiConsentStatus,
} from '@/lib/domain/privacy/consent-version';

const aiProcessingConsentedAt = new Date('2026-09-25T12:00:00Z');

describe('aiConsentStatus', () => {
  it('is none without a profile or a consent, whatever the version says', () => {
    expect(aiConsentStatus(null)).toBe('none');
    expect(
      aiConsentStatus({
        aiProcessingConsentedAt: null,
        aiProcessingConsentVersion: AI_CONSENT_VERSION,
      })
    ).toBe('none');
  });

  it('is outdated for a consent given before versions, however recent', () => {
    expect(
      aiConsentStatus({
        aiProcessingConsentedAt: new Date('2030-01-01T00:00:00Z'),
        aiProcessingConsentVersion: null,
      })
    ).toBe('outdated');
  });

  it('is current for a consent to the current text', () => {
    expect(
      aiConsentStatus({
        aiProcessingConsentedAt,
        aiProcessingConsentVersion: AI_CONSENT_VERSION,
      })
    ).toBe('current');
  });
});

describe('the server gate', () => {
  it('accepts an outdated consent, so released iPhone builds keep working', () => {
    const profile = {
      aiProcessingConsentedAt,
      aiProcessingConsentVersion: null,
    };

    expect(aiConsentStatus(profile)).toBe('outdated');
    expect(hasAiConsent(profile)).toBe(true);
  });
});
