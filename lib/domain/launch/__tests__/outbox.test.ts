import { describe, expect, it, vi } from 'vitest';
import { LAUNCH_EMAIL_KINDS } from '../outbox';

const execute = vi.hoisted(() => vi.fn());
vi.mock('@/lib/infra/db/client', () => ({ db: { execute } }));

describe('launch email profile preferences', () => {
  it.each(
    LAUNCH_EMAIL_KINDS
  )('renders $name for each recipient independently', async ({ claim }) => {
    const base = {
      lucky_number: 89,
      ends_at: '2026-12-20T12:00:00Z',
      deadline: '2026-12-20T12:00:00Z',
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
    const greetings = ['Chào An & <Mai>,', 'Hi Minh Khôi,', 'Chào bạn,', 'Hi,'];
    expect(results).toHaveLength(4);
    for (const [i, { message }] of results.entries()) {
      expect(message.template?.locale).toBe(recipients[i].locale ?? 'en');
      expect(message.template?.vars.greeting).toBe(greetings[i]);
      expect(message.text).toContain(greetings[i]);
      expect(message.html).not.toMatch(/<Mai>|privaterelay|Hi there|Hi ,/);
    }
    expect(results[0].message.html).toContain('Chào An &amp; &lt;Mai&gt;,');
  });
});
