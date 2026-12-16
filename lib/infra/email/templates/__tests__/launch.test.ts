import { describe, expect, it } from 'vitest';
import {
  launchPrizeEmail,
  launchWelcomeEmail,
  missionCompleteEmail,
  missionReminderEmail,
} from '@/lib/infra/email/templates/launch';

const LOCALES = ['en', 'vi'] as const;
const KINDS = ['log_meals', 'invite_friends'] as const;
const DEADLINE = 'Dec 15, 2026, 8:00 AM GMT+7';

function all() {
  return LOCALES.flatMap((locale) => [
    launchWelcomeEmail(locale, { luckyNumber: 42 }),
    launchPrizeEmail(locale),
    ...KINDS.map((kind) => missionCompleteEmail(locale, kind)),
    ...KINDS.map((kind) => missionReminderEmail(locale, kind, DEADLINE)),
  ]);
}

describe('launch emails', () => {
  it('render html and text with a localized app link for every locale and kind', () => {
    for (const email of all()) {
      expect(email.subject.length).toBeGreaterThan(0);
      const locale = email.template?.locale;
      const link = `https://kallo.fit/${locale}/logging`;
      for (const part of [email.html, email.text]) {
        expect(part).toContain(link);
        expect(part).toContain(locale === 'vi' ? 'Chào bạn,' : 'Hi,');
        expect(part).not.toContain('apps.apple.com');
      }
      expect(email.html).not.toMatch(/[—–]/);
    }
  });

  it('puts the lucky number in the subject and the body', () => {
    for (const locale of LOCALES) {
      const email = launchWelcomeEmail(locale, { luckyNumber: 537 });
      expect(email.subject).toContain('537');
      expect(email.html).toContain('>537</span>');
    }
  });

  it('describes both missions during launch and omits expired offers', () => {
    for (const locale of LOCALES) {
      const active = launchWelcomeEmail(locale, {
        luckyNumber: 42,
        deadline: DEADLINE,
      });
      expect(active.text).toContain(locale === 'en' ? '14 days' : '14 ngày');
      expect(active.text).toContain(
        locale === 'en' ? 'any order' : 'thứ tự bất kỳ'
      );
      expect(active.text).toContain(
        locale === 'en' ? '7 days of Premium' : '7 ngày Premium'
      );
      expect(active.html).toContain(DEADLINE);
      const closed = launchWelcomeEmail(locale, {
        luckyNumber: 42,
        deadline: null,
      });
      expect(closed.text).not.toMatch(/14 days|14 ngày/);
      for (const kind of KINDS) {
        expect(missionReminderEmail(locale, kind, DEADLINE).text).toContain(
          DEADLINE
        );
        expect(missionCompleteEmail(locale, kind).text).not.toMatch(
          /next mission|last mission|tiếp theo|cuối cùng/i
        );
      }
    }
  });

  it('gives each mission email its own subject', () => {
    for (const locale of LOCALES) {
      const subjects = [
        ...KINDS.map((kind) => missionCompleteEmail(locale, kind).subject),
        ...KINDS.map(
          (kind) => missionReminderEmail(locale, kind, DEADLINE).subject
        ),
      ];
      expect(new Set(subjects).size).toBe(subjects.length);
    }
  });
});
