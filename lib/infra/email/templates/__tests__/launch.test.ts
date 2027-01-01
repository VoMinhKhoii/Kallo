// @vitest-environment jsdom

import { describe, expect, it } from 'vitest';
import { APP_DESTINATION_PATHS } from '@/lib/app-links/associations';
import {
  launchPrizeEmail,
  launchWelcomeEmail,
  missionCompleteEmail,
  missionReminderEmail,
} from '@/lib/infra/email/templates/launch';

const LOCALES = ['en', 'vi'] as const;
const KINDS = ['log_meals', 'invite_friends'] as const;
const DEADLINE = 'Dec 15, 2026, 8:00 AM GMT+7';
const LEFT = { en: '2 days', vi: '2 ngày' } as const;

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
    mission_reminder_invite_friends: 'Send invites now',
  },
  vi: {
    launch_welcome: 'Ghi lại bữa ăn đầu tiên',
    launch_prize: 'Mở Kallo',
    mission_complete_log_meals: 'Mở Vòng kết nối',
    mission_complete_invite_friends: 'Mở Vòng kết nối',
    mission_reminder_log_meals: 'Ghi bữa ăn ngay',
    mission_reminder_invite_friends: 'Gửi lời mời ngay',
  },
} as const;

function all() {
  return LOCALES.flatMap((locale) => [
    launchWelcomeEmail(locale, {
      luckyNumber: 42,
      missionsOpen: true,
      trialDays: 7,
    }),
    launchPrizeEmail(locale, { luckyNumber: 42 }),
    ...KINDS.map((kind) =>
      missionCompleteEmail(locale, kind, { circleDeadline: DEADLINE })
    ),
    ...KINDS.map((kind) =>
      missionReminderEmail(locale, kind, {
        deadline: DEADLINE,
        timeLeft: LEFT[locale],
      })
    ),
  ]);
}

function cardParagraphs(html: string) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const paragraphs = [...doc.querySelectorAll('.copy p')].filter(
    (p) => !p.querySelector('a.fallback')
  );
  expect(paragraphs.length).toBeGreaterThan(0);
  return paragraphs.map((p) => {
    for (const br of p.querySelectorAll('br')) br.replaceWith('\n');
    for (const link of p.querySelectorAll('a')) {
      link.replaceWith(`${link.textContent} (${link.href})`);
    }
    return p.textContent.trim().replace(/\n\s+/g, '\n');
  });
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
      expect(email.html).toContain(`<a class="fallback" href="${link}"`);
    }
  });

  it('labels each button with the action its link opens', () => {
    for (const email of all()) {
      const { key = '', locale = 'en' } = email.template ?? {};
      const label = BUTTONS[locale][key as keyof (typeof BUTTONS)['en']];
      const link = `https://kallo.fit/${locale}/${ROUTES[key]}`;
      expect(APP_DESTINATION_PATHS).toContain(new URL(link).pathname);
      const doc = new DOMParser().parseFromString(email.html, 'text/html');
      expect(doc.querySelector('.cta a')?.getAttribute('href')).toBe(link);
      expect(email.html).toContain(`>${label}</a>`);
      expect(email.text).toContain(`${label}\n${link}`);
    }
  });

  it('uses the black light-mode button, the cream dark one and the signed-off letter', () => {
    for (const email of all()) {
      const locale = email.template?.locale;
      expect(email.html).toContain(
        'class="cta" style="background-color:#141413;border-radius:12px"'
      );
      expect(email.html).toMatch(
        /font-family:-apple-system,[^"]*font-size:17px[^"]*color:#ffffff/
      );
      expect(email.html).toContain('.cta{background-color:#fefbf6!important}');
      expect(email.html).not.toMatch(/#695e4e|#c9a87c|<h1/);
      const [closing, team] =
        locale === 'vi'
          ? ['Thân mến,', 'Đội ngũ Kallo']
          : ['Warmly,', 'The Kallo team'];
      expect(email.html).toContain(`${closing}<br>${team}`);
      expect(email.text).toContain(`${closing}\n${team}`);
      for (const part of [email.subject, email.text]) {
        expect(part).not.toMatch(/#\d/);
      }
      expect(email.html).not.toContain('#42');
      for (const part of [email.subject, email.html, email.text]) {
        expect(part).not.toMatch(/reply|Regards|undefined|\*\*/i);
      }
    }
  });

  it('keeps every paragraph of the HTML in the plain text', () => {
    for (const email of all()) {
      for (const line of cardParagraphs(email.html)) {
        expect(email.text, email.template?.key).toContain(line);
      }
    }
  });

  it('greets by name and escapes it', () => {
    const email = missionCompleteEmail('en', 'invite_friends', {
      greeting: 'Hi An & <Mai>,',
    });
    expect(email.html).toContain('Hi An &amp; &lt;Mai&gt;,');
    expect(email.html).not.toContain('<Mai>');
    expect(email.text).toContain('Hi An & <Mai>,');
  });

  it('puts the lucky number in the subject and the body without a hash', () => {
    for (const locale of LOCALES) {
      const email = launchWelcomeEmail(locale, { luckyNumber: 537 });
      expect(email.subject).toContain(' 537 ');
      expect(email.html).toContain('>537</span>');
      const prize = launchPrizeEmail(locale, { luckyNumber: 537 });
      expect(prize.subject).toContain(' 537 ');
      expect(prize.html).toContain('<strong>537</strong>');
      expect(prize.text).toContain(' 537 ');
    }
  });

  it('explains the weekly draw in two steps', () => {
    const en = launchWelcomeEmail('en', { luckyNumber: 42 }).text;
    expect(en).toContain('Every week, we’ll announce 5 winning numbers. ');
    expect(en).toContain(
      '1. Comment the lucky number from this email on any Kallo launch post on LinkedIn ('
    );
    expect(en).toContain('screenshot of this email and the email address');
    expect(en).toContain('30 more days of Kallo Premium');
    const vi = launchWelcomeEmail('vi', { luckyNumber: 42 }).text;
    expect(vi).toContain('5 con số trúng thưởng');
    expect(vi).toContain('1. Bình luận con số may mắn trong email này');
    expect(vi).toContain('30 ngày Kallo Premium miễn phí');
  });

  it('links each platform in the HTML and spells the link out in plain text', () => {
    const shared = {
      LinkedIn: 'https://www.linkedin.com/company/kallo-fit/',
      X: 'https://x.com/vmkhoiii',
      Instagram: 'https://www.instagram.com/kallo.fit/',
      Facebook: 'https://www.facebook.com/profile.php?id=61598276939892',
    };
    const links = {
      en: { ...shared, Threads: 'https://www.threads.com/@mkhoi.prv' },
      vi: { ...shared, Threads: 'https://www.threads.com/@kallo.fit' },
    };
    for (const locale of LOCALES) {
      const email = launchWelcomeEmail(locale, { luckyNumber: 42 });
      const doc = new DOMParser().parseFromString(email.html, 'text/html');
      const found = Object.fromEntries(
        [...doc.querySelectorAll('.copy ol a')].map((a) => [
          a.textContent,
          a.getAttribute('href'),
        ])
      );
      expect(found).toEqual(links[locale]);
      for (const [name, url] of Object.entries(links[locale])) {
        expect(email.text).toContain(`${name} (${url})`);
      }
    }
  });

  it('keeps the two numbered steps and omits the save-email reminder', () => {
    for (const locale of LOCALES) {
      const email = launchWelcomeEmail(locale, { luckyNumber: 89 });
      const doc = new DOMParser().parseFromString(email.html, 'text/html');
      const steps = doc.querySelectorAll('.copy ol > li');
      expect(steps).toHaveLength(2);
      steps.forEach((step, index) => {
        expect(email.text.replace(/ \(https:[^)]+\)/g, '')).toContain(
          `${index + 1}. ${step.textContent}`
        );
      });
      for (const part of [email.html, email.text]) {
        expect(part).not.toMatch(
          /Keep this email|Each account gets|giữ lại email|mỗi tài khoản/i
        );
      }
    }
  });

  it('mentions the welcome trial only with its real length', () => {
    for (const locale of LOCALES) {
      const trial = launchWelcomeEmail(locale, {
        luckyNumber: 42,
        trialDays: 14,
      });
      expect(trial.text).toMatch(
        locale === 'en' ? /14-day free trial/ : /14 ngày dùng thử/
      );
      expect(trial.html).toContain(
        locale === 'en'
          ? '<strong>14-day free trial of Kallo Premium</strong>'
          : '<strong>14 ngày dùng thử Kallo Premium miễn phí</strong>'
      );
      expect(trial.template?.vars.welcome_offer).toMatch(/14/);
      const none = launchWelcomeEmail(locale, {
        luckyNumber: 42,
        trialDays: null,
      });
      expect(none.text).not.toMatch(/trial|dùng thử/);
    }
  });

  it('mentions open missions briefly without duplicating reminder details', () => {
    for (const locale of LOCALES) {
      const active = launchWelcomeEmail(locale, {
        luckyNumber: 42,
        missionsOpen: true,
      });
      expect(active.text).toContain(
        locale === 'en'
          ? 'missions in the app 🎁 We hope'
          : 'nhiệm vụ ngay trong ứng dụng 🎁 Chúc bạn'
      );
      expect(active.text).not.toMatch(
        /3 meals|3 bữa|7 days of Premium|7 ngày Premium/
      );
      const closed = launchWelcomeEmail(locale, {
        luckyNumber: 42,
        missionsOpen: false,
      });
      expect(closed.text).not.toMatch(/mission|nhiệm vụ/i);
      expect(closed.template?.vars.mission_details).toBe('');
    }
  });

  it('nudges the Circle mission after the meal mission only while it is open', () => {
    for (const locale of LOCALES) {
      const open = missionCompleteEmail(locale, 'log_meals', {
        circleDeadline: DEADLINE,
      });
      expect(open.text).toContain(DEADLINE);
      expect(open.text).toMatch(
        /7 extra days of Kallo Premium|7 ngày Kallo Premium/
      );
      const done = missionCompleteEmail(locale, 'log_meals');
      expect(done.text).not.toMatch(/Mission 2 yet|chưa hoàn thành/);
      expect(done.template?.vars.circle_mission).toBe('');
      const friends = missionCompleteEmail(locale, 'invite_friends');
      expect(friends.html).toContain(
        'href="https://www.threads.net/@kallo.fit"'
      );
      expect(friends.text).toContain(
        'Threads (https://www.threads.net/@kallo.fit)'
      );
    }
  });

  it('shows the real time left and deadline in reminders', () => {
    for (const locale of LOCALES) {
      for (const kind of KINDS) {
        const email = missionReminderEmail(locale, kind, {
          deadline: DEADLINE,
          timeLeft: locale === 'en' ? '5 hours' : '5 giờ',
        });
        expect(email.subject).toMatch(/5 hours|5 giờ/);
        expect(email.text).toContain(DEADLINE);
        expect(email.text).not.toMatch(/ends in 2 days|sau 2 ngày/);
        expect(email.text).toMatch(
          /7 (more )?days of Kallo Premium|7 ngày Kallo Premium/
        );
      }
    }
  });

  it('gives each mission email its own subject', () => {
    for (const locale of LOCALES) {
      const subjects = [
        ...KINDS.map((kind) => missionCompleteEmail(locale, kind).subject),
        ...KINDS.map(
          (kind) =>
            missionReminderEmail(locale, kind, {
              deadline: DEADLINE,
              timeLeft: LEFT[locale],
            }).subject
        ),
      ];
      expect(new Set(subjects).size).toBe(subjects.length);
    }
  });
});
