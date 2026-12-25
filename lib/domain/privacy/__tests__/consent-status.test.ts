import { describe, expect, it } from 'vitest';
import { hasAiConsent } from '@/lib/domain/privacy/ai-consent';
import {
  AI_CONSENT_TEXT_DATE,
  aiConsentStatus,
} from '@/lib/domain/privacy/consent-status';

const justBefore = new Date(AI_CONSENT_TEXT_DATE.getTime() - 1);

describe('aiConsentStatus', () => {
  it('is none without a profile or a consent', () => {
    expect(aiConsentStatus(null)).toBe('none');
    expect(aiConsentStatus({ aiProcessingConsentedAt: null })).toBe('none');
  });

  it('is outdated for a consent from before the current text', () => {
    expect(aiConsentStatus({ aiProcessingConsentedAt: justBefore })).toBe(
      'outdated'
    );
  });

  it('is current for a consent given since', () => {
    expect(
      aiConsentStatus({ aiProcessingConsentedAt: AI_CONSENT_TEXT_DATE })
    ).toBe('current');
  });
});

describe('the server gate', () => {
  it('accepts an outdated consent, so released iPhone builds keep working', () => {
    expect(hasAiConsent({ aiProcessingConsentedAt: justBefore })).toBe(true);
  });
});
