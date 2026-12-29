import { describe, expect, it } from 'vitest';
import { accountStartedAt } from '@/lib/infra/supabase/account-start';

const CODE_SENT = '2027-01-10T08:00:00.000Z';
const CODE_ENTERED = '2027-01-10T08:09:30.000Z';

describe('accountStartedAt', () => {
  it('is when the first code was entered, however long that took', () => {
    expect(
      accountStartedAt({
        created_at: CODE_SENT,
        email_confirmed_at: CODE_ENTERED,
      })
    ).toBe(CODE_ENTERED);
  });

  it('is the creation time when no email was confirmed', () => {
    expect(
      accountStartedAt({ created_at: CODE_SENT, email_confirmed_at: null })
    ).toBe(CODE_SENT);
  });

  it('leaves accounts confirmed before 26 December 2026 in Vietnam alone', () => {
    const created_at = '2026-12-25T16:50:00.000Z';
    expect(
      accountStartedAt({
        created_at,
        email_confirmed_at: '2026-12-25T16:59:59.000Z',
      })
    ).toBe(created_at);
    expect(
      accountStartedAt({
        created_at,
        email_confirmed_at: '2026-12-25T17:00:00.000Z',
      })
    ).toBe('2026-12-25T17:00:00.000Z');
  });
});
