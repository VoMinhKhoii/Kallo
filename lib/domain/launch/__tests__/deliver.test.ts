import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/infra/db/client', () => ({ db: {} }));

import { Errors } from '@/lib/core/errors/catalog';
import type { ClaimedEmail, LaunchEmailKind } from '@/lib/domain/launch/outbox';
import { deliver, EMAIL_BUDGET_PER_TICK } from '@/lib/domain/launch/tick';
import { EmailProviderUnreachableError } from '@/lib/infra/email/send';

const message = { subject: 's', html: '<p>h</p>', text: 't' };

function queueKind(name: string, addresses: Array<string | null>) {
  const queue = addresses.map((to, index) => ({
    key: `${name}-${index}`,
    to,
    message,
  }));
  const released: string[] = [];
  const kind: LaunchEmailKind = {
    name,
    claim: vi.fn(
      async (limit: number) => queue.splice(0, limit) as ClaimedEmail[]
    ),
    release: vi.fn(async (key: string) => {
      released.push(key);
    }),
  };
  return { kind, queue, released };
}

describe('launch email delivery', () => {
  it('drains each kind in order and counts what was sent', async () => {
    const first = queueKind('prize', ['a@x.test', 'b@x.test']);
    const second = queueKind('welcome', ['c@x.test']);
    const send = vi.fn(async (_input: { to: string }) => ({
      id: 'id',
      skipped: false,
    }));

    const result = await deliver([first.kind, second.kind], new Date(), send);

    expect(result).toEqual({
      emailsSent: 3,
      emailsFailed: 0,
      throttled: false,
    });
    expect(send.mock.calls.map(([input]) => input.to)).toEqual([
      'a@x.test',
      'b@x.test',
      'c@x.test',
    ]);
  });

  it('gives a throttled email back to the queue and stops the tick', async () => {
    const first = queueKind('welcome', ['a@x.test', 'busy@x.test', 'c@x.test']);
    const second = queueKind('reminder', ['d@x.test']);
    const send = vi.fn(async ({ to }: { to: string }) => {
      if (to === 'busy@x.test') {
        throw Errors.rateLimited('Email provider is busy. Please try again.');
      }
      return { id: 'id', skipped: false };
    });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    const result = await deliver([first.kind, second.kind], new Date(), send);

    expect(result).toEqual({ emailsSent: 2, emailsFailed: 0, throttled: true });
    expect(first.released).toEqual(['welcome-1']);
    expect(second.kind.claim).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it('keeps a permanently refused email marked and moves on to the next', async () => {
    const only = queueKind('welcome', ['bounced@x.test', 'next@x.test']);
    const send = vi.fn(async ({ to }: { to: string }) => {
      if (to === 'bounced@x.test') {
        throw Errors.internal(
          new Error('bounced'),
          'Could not send the email.'
        );
      }
      return { id: 'id', skipped: false };
    });
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});

    const result = await deliver([only.kind], new Date(), send);

    expect(result).toEqual({
      emailsSent: 1,
      emailsFailed: 1,
      throttled: false,
    });
    expect(only.released).toEqual([]);
    error.mockRestore();
  });

  it('gives an email back to the queue and stops when no provider can be reached', async () => {
    const only = queueKind('prize', ['a@x.test', 'b@x.test']);
    const send = vi.fn(async () => {
      throw new EmailProviderUnreachableError(new TypeError('fetch failed'));
    });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    const result = await deliver([only.kind], new Date(), send);

    expect(result).toEqual({ emailsSent: 0, emailsFailed: 0, throttled: true });
    expect(only.released).toEqual(['prize-0', 'prize-1']);
    warn.mockRestore();
  });

  it('skips a row with no address without sending', async () => {
    const only = queueKind('welcome', [null]);
    const send = vi.fn();

    const result = await deliver([only.kind], new Date(), send);

    expect(result).toEqual({
      emailsSent: 0,
      emailsFailed: 0,
      throttled: false,
    });
    expect(send).not.toHaveBeenCalled();
  });

  it('sends no more than the per-tick budget', async () => {
    const only = queueKind(
      'welcome',
      Array.from(
        { length: EMAIL_BUDGET_PER_TICK + 20 },
        (_, i) => `u${i}@x.test`
      )
    );
    const send = vi.fn(async () => ({ id: 'id', skipped: false }));

    const result = await deliver([only.kind], new Date(), send);

    expect(result.emailsSent).toBe(EMAIL_BUDGET_PER_TICK);
    expect(only.queue).toHaveLength(20);
  });
});
