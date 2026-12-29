import { describe, expect, it, vi } from 'vitest';
import { LAUNCH_EMAIL_KINDS, timeLeft } from '../outbox';

const execute = vi.hoisted(() => vi.fn());
vi.mock('@/lib/infra/db/client', () => ({ db: { execute } }));

describe('launch email profile preferences', () => {
  it('rounds the time left to days or whole hours', () => {
    const end = new Date('2026-12-15T01:00:00Z');
    const at = (hours: number) => new Date(end.getTime() - hours * 3_600_000);
    expect(timeLeft('en', end, at(47.75))).toBe('2 days');
    expect(timeLeft('en', end, at(30))).toBe('1 day');
    expect(timeLeft('en', end, at(5.5))).toBe('5 hours');
    expect(timeLeft('en', end, at(0.2))).toBe('1 hour');
    expect(timeLeft('vi', end, at(47.75))).toBe('2 ngày');
    expect(timeLeft('vi', end.toISOString(), at(5.5))).toBe('5 giờ');
  });

  it.each(LAUNCH_EMAIL_KINDS)(
    'renders $name for each recipient independently',
    async ({ claim }) => {
      const base = {
        lucky_number: 89,
        ends_at: '2026-12-20T12:00:00Z',
        missions_open: true,
        time_zone: 'Asia/Ho_Chi_Minh',
        kind: 'log_meals',
        email: 'a@example.test',
      };
      const recipients = [
        { ...base, locale: 'vi', display_name: '  An  & <Mai> ' },
        { ...base, locale: 'en', display_name: 'Minh Khôi' },
        { ...base, locale: 'vi', display_name: '  ' },
        { ...base, locale: null, display_name: 'id@privaterelay.appleid.com' },
      ];
      execute.mockResolvedValueOnce(recipients);
      const results = await claim(4, new Date());
      const greetings = [
        'Chào An & <Mai>,',
        'Hi Minh Khôi,',
        'Chào bạn,',
        'Hi,',
      ];
      expect(results).toHaveLength(4);
      for (const [i, { message }] of results.entries()) {
        const locale = recipients[i].locale ?? 'en';
        expect(message.template?.locale).toBe(locale);
        expect(message.html).toContain(`<html lang="${locale}">`);
        const link = message.html.match(
          /<a class="fallback" href="([^"]+)"/
        )?.[1];
        expect(link).toMatch(
          new RegExp(
            `^https://kallo[.]fit/${locale}/(logging|dashboard|circle)$`
          )
        );
        expect(message.text).toContain(link);
        expect(message.text).toContain(
          locale === 'vi' ? 'Đội ngũ Kallo' : 'The Kallo team'
        );
        expect(message.template?.vars.greeting).toBe(greetings[i]);
        expect(message.text).toContain(greetings[i]);
        expect(message.html).not.toMatch(/<Mai>|privaterelay|Hi there|Hi ,/);
      }
      expect(results[0].message.html).toContain('Chào An &amp; &lt;Mai&gt;,');
    }
  );

  it('fills each email from the claimed row', async () => {
    const now = new Date('2026-12-20T07:00:00Z');
    const row = {
      email: 'a@example.test',
      locale: 'en',
      display_name: 'An',
      lucky_number: 89,
      time_zone: 'Asia/Ho_Chi_Minh',
      missions_open: true,
      trial_days: 7,
      kind: 'log_meals',
      ends_at: '2026-12-20T12:00:00Z',
      other_ends_at: '2026-12-20T12:00:00Z',
    };
    const render = async (name: string, extra = {}) => {
      const kind = LAUNCH_EMAIL_KINDS.find((k) => k.name === name);
      execute.mockResolvedValueOnce([{ ...row, ...extra }]);
      const [claimed] = (await kind?.claim(1, now)) ?? [];
      return claimed.message;
    };
    const prize = await render('prize');
    expect(prize.subject).toContain('Your number 89 won');
    const welcome = await render('welcome');
    expect(welcome.text).toContain('7-day free trial');
    expect(welcome.text).toContain('completing missions in the app');
    expect(welcome.text).not.toContain('Dec 20, 2026');
    const noTrial = await render('welcome', { trial_days: null });
    expect(noTrial.text).not.toContain('trial');
    const complete = await render('mission_complete');
    expect(complete.text).toContain('If you haven’t finished Mission 2 yet');
    const closed = await render('mission_complete', { other_ends_at: null });
    expect(closed.text).not.toContain('Mission 2 yet');
    const reminder = await render('mission_reminder');
    expect(reminder.subject).toContain('5 hours left');
    expect(reminder.text).toContain(
      'Mission 1 ends in 5 hours, on Dec 20, 2026'
    );
  });
});
