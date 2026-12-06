import { describe, expect, it } from 'vitest';
import {
  KALLO_APP_STORE_URL,
  launchPrizeEmail,
  launchWelcomeEmail,
  missionCompleteEmail,
  missionReminderEmail,
  waitlistLaunchEmail,
} from '@/lib/infra/email/templates/launch';

const LOCALES = ['en', 'vi'] as const;
const KINDS = ['log_meals', 'invite_friends'] as const;

function all() {
  return LOCALES.flatMap((locale) => [
    waitlistLaunchEmail(locale, { trialDays: 7 }),
    launchWelcomeEmail(locale, { luckyNumber: 42 }),
    launchPrizeEmail(locale),
    ...KINDS.map((kind) => missionCompleteEmail(locale, kind)),
    ...KINDS.map((kind) => missionReminderEmail(locale, kind)),
  ]);
}

describe('launch emails', () => {
  it('render html and text with the App Store link for every locale and kind', () => {
    for (const email of all()) {
      expect(email.subject.length).toBeGreaterThan(0);
      expect(email.html).toContain(KALLO_APP_STORE_URL);
      expect(email.text).toContain(KALLO_APP_STORE_URL);
      expect(email.html).not.toMatch(/[—–]/);
    }
  });

  it('puts the lucky number in the subject and the body', () => {
    for (const locale of LOCALES) {
      const email = launchWelcomeEmail(locale, { luckyNumber: 537 });
      expect(email.subject).toContain('537');
      expect(email.html).toContain('>537</p>');
    }
  });

  it('states the trial length only when there is one', () => {
    expect(waitlistLaunchEmail('en', { trialDays: 7 }).text).toContain(
      '7 days of Premium'
    );
    expect(waitlistLaunchEmail('vi', { trialDays: 7 }).text).toContain(
      '7 ngày Premium'
    );
    expect(waitlistLaunchEmail('en', { trialDays: 0 }).text).not.toContain(
      'starts with'
    );
  });

  it('gives each mission email its own subject', () => {
    for (const locale of LOCALES) {
      const subjects = [
        ...KINDS.map((kind) => missionCompleteEmail(locale, kind).subject),
        missionReminderEmail(locale, 'log_meals').subject,
      ];
      expect(new Set(subjects).size).toBe(subjects.length);
    }
  });
});
