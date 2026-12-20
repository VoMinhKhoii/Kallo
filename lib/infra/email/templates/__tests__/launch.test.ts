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

const ROUTES: Record<string, string> = {
  launch_welcome: 'logging',
  launch_prize: 'dashboard',
  mission_complete_log_meals: 'circle',
  mission_complete_invite_friends: 'circle',
  mission_reminder_log_meals: 'logging',
  mission_reminder_invite_friends: 'circle',
};

const BUTTONS = {
  en: {
    launch_welcome: 'Log your first meal',
    launch_prize: 'Open Kallo',
    mission_complete_log_meals: 'Open your Circle',
    mission_complete_invite_friends: 'Open your Circle',
    mission_reminder_log_meals: 'Log a meal now',
    mission_reminder_invite_friends: 'Open your Circle',
  },
  vi: {
    launch_welcome: 'Ghi lại bữa ăn đầu tiên',
    launch_prize: 'Mở Kallo',
    mission_complete_log_meals: 'Mở Vòng kết nối',
    mission_complete_invite_friends: 'Mở Vòng kết nối',
    mission_reminder_log_meals: 'Ghi bữa ăn ngay',
    mission_reminder_invite_friends: 'Mở Vòng kết nối',
  },
} as const;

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
      const route = ROUTES[email.template?.key ?? ''];
      const link = `https://kallo.fit/${locale}/${route}`;
      for (const part of [email.html, email.text]) {
        expect(part).toContain(link);
        expect(part).toContain(locale === 'vi' ? 'Chào bạn,' : 'Hi,');
        expect(part).not.toContain('apps.apple.com');
      }
      expect(email.html).not.toMatch(/[—–]/);
    }
  });

  it('labels each button with the action its link opens', () => {
    for (const email of all()) {
      const { key = '', locale = 'en' } = email.template ?? {};
      const label = BUTTONS[locale][key as keyof (typeof BUTTONS)['en']];
      const link = `https://kallo.fit/${locale}/${ROUTES[key]}`;
      expect(email.html).toContain(`href="${link}"`);
      expect(email.html).toContain(`>${label}</a>`);
      expect(email.text).toContain(`${label}\n${link}`);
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
