import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {
  removeVoiceSample,
  submitVoice,
  voiceEligibility,
} from '../voice-client';

vi.mock('@/lib/infra/supabase/browser-session', () => ({
  ensureFreshBrowserSession: vi.fn(),
}));

const owner = '60000000-2222-4000-8000-000000000000';
const send = vi.fn<typeof fetch>();

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('AbortSignal', class {});
  vi.stubGlobal('fetch', send);
  send.mockReset();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it('keeps the confirmed owner when removing a sample without static AbortSignal methods', async () => {
  send.mockResolvedValue(Response.json({ ok: true }));
  await removeVoiceSample(owner);
  const [, init] = send.mock.calls[0];
  expect(init?.method).toBe('DELETE');
  expect(JSON.parse(String(init?.body))).toEqual({ userId: owner });
  vi.advanceTimersByTime(15000);
  expect(init?.signal?.aborted).toBe(false);
});

it.each([
  ['GET', 10000],
  ['POST', 30000],
  ['DELETE', 15000],
] as const)(
  'aborts a stalled %s and leaves the parent running',
  async (method, ms) => {
    const parent = new AbortController();
    send.mockImplementation(async (_, init) => {
      const signal = init!.signal!;
      return new Promise<Response>((_resolve, reject) => {
        signal.addEventListener('abort', () => reject(signal.reason));
      });
    });
    const pending =
      method === 'GET'
        ? voiceEligibility(owner, parent.signal)
        : method === 'POST'
          ? submitVoice(owner, 'clip', false, null, parent.signal)
          : removeVoiceSample(owner);
    await Promise.resolve();
    const [, init] = send.mock.calls[0];
    vi.advanceTimersByTime(ms - 1);
    expect(init?.signal?.aborted).toBe(false);
    vi.advanceTimersByTime(1);
    await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
    expect(parent.signal.aborted).toBe(false);
  }
);

it('stops reading an upload response when the dialog closes', async () => {
  const parent = new AbortController();
  let reading = false;
  send.mockImplementation(async (_url, init) => {
    const response = Response.json({});
    response.json = () =>
      new Promise((_resolve, reject) => {
        reading = true;
        init?.signal?.addEventListener('abort', () =>
          reject(init.signal?.reason)
        );
      });
    return response;
  });
  const pending = submitVoice(owner, 'clip', false, null, parent.signal);
  await vi.advanceTimersByTimeAsync(1);
  expect(reading).toBe(true);
  parent.abort();
  await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
});
