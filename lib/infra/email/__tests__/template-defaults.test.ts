import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/infra/db/client', () => ({ db: {} }));

import { templateDefaultRows } from '@/lib/infra/email/template-defaults';
import {
  fillPlaceholders,
  overrideProblem,
} from '@/lib/infra/email/template-overrides';
import {
  launchPrizeEmail,
  launchWelcomeEmail,
  missionCompleteEmail,
  missionReminderEmail,
} from '@/lib/infra/email/templates/launch';
import { escapeHtml } from '@/lib/infra/email/templates/layout';
import { EMAIL_TEMPLATE_KEYS } from '@/lib/infra/email/templates/ref';

describe('email template defaults for the admin console', () => {
  const rows = templateDefaultRows();

  it('lists every template key in both languages', () => {
    expect(rows).toHaveLength(EMAIL_TEMPLATE_KEYS.length * 2);
    expect(new Set(rows.map((r) => `${r.key}:${r.locale}`)).size).toBe(
      rows.length
    );
  });

  it('keeps the site link without the old tagline in both formats', () => {
    for (const row of rows) {
      for (const part of [row.defaultHtml, row.defaultText]) {
        expect(part).toContain('https://kallo.fit');
        expect(part).not.toMatch(
          /without the guesswork|(?:không còn|không) phải đoán/i
        );
      }
    }
  });

  it('uses the adaptive in-card wordmark and localized support footer for every template', () => {
    for (const row of rows) {
      const html = row.defaultHtml;
      const [outer, card] = html.split('<td class="copy"');
      expect(outer.split('<body')[1]).not.toMatch(/<img|background/);
      expect(outer).toContain('max-width:740px');
      expect(outer).toContain('mix-blend-mode:difference');
      expect(outer).toContain('background-color:#2c2416');
      expect(card).toContain('background-color:#f0eae0');
      expect(card).toContain('kallo-wordmark-ink.png" alt=""');
      expect(card).toContain('kallo-wordmark-white.png" alt=""');
      expect(card).toContain('mailto:support@kallo.fit');
      expect(row.defaultText).toContain('support@kallo.fit');
      if (row.key.startsWith('auth_otp') || row.key === 'launch_welcome') {
        expect(card).toContain('lining-nums tabular-nums');
      }
    }
  });

  it('previews localized trial copy and missions in the admin console', () => {
    for (const row of rows.filter((r) => r.key === 'launch_welcome')) {
      const samples = Object.fromEntries(
        row.variables.map((v) => [v.name, 'example' in v ? v.example : ''])
      );
      expect(samples.offer_benefit).toContain(
        row.locale === 'en' ? '7-day free trial' : '7 ngày dùng thử'
      );
      expect(samples.mission_details).toContain(
        row.locale === 'en' ? 'missions' : 'nhiệm vụ'
      );
    }
  });

  it('fills an unedited launch default back into the built-in email', () => {
    const sends = (['en', 'vi'] as const).flatMap((locale) => [
      launchWelcomeEmail(locale, {
        luckyNumber: 42,
        trialDays: 7,
        missionsOpen: true,
        greeting: 'Hi <An>,',
      }),
      launchWelcomeEmail(locale, {
        luckyNumber: 89,
        trialDays: null,
        missionsOpen: false,
      }),
      launchPrizeEmail(locale, { luckyNumber: 42 }),
      missionCompleteEmail(locale, 'log_meals', {
        circleDeadline: 'Dec 15, 2026',
      }),
      missionCompleteEmail(locale, 'invite_friends'),
      ...(['log_meals', 'invite_friends'] as const).map((kind) =>
        missionReminderEmail(locale, kind, {
          deadline: 'Dec 15, 2026',
          timeLeft: '5 hours',
        })
      ),
    ]);
    for (const sent of sends) {
      const ref = sent.template;
      if (!ref) throw new Error('missing template ref');
      const row = rows.find(
        (r) => r.key === ref.key && r.locale === ref.locale
      );
      if (!row) throw new Error(`missing default for ${ref.key}`);
      const raw = (value: string) => value;
      expect(fillPlaceholders(row.defaultSubject, ref.vars, raw)).toBe(
        sent.subject
      );
      expect(fillPlaceholders(row.defaultHtml, ref.vars, escapeHtml)).toBe(
        sent.html
      );
      expect(fillPlaceholders(row.defaultText, ref.vars, raw)).toBe(sent.text);
    }
  });

  it('renders defaults with placeholders that would pass as an edited version', () => {
    for (const row of rows) {
      const problem = overrideProblem(row.key, {
        subject: row.defaultSubject,
        html: row.defaultHtml,
        text: row.defaultText,
      });
      expect(problem, `${row.key}:${row.locale}`).toBeNull();
      expect(row.description.length).toBeGreaterThan(10);
    }
  });
});
