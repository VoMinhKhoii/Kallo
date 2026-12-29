// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { VOICE_CONSENT } from '@/lib/api/contracts/meals';

const calls = vi.hoisted(() => ({
  submit: vi.fn(),
  consent: vi.fn(async () => true),
  required: vi.fn(),
  close: vi.fn(),
  start: vi.fn(),
  track: vi.fn(),
  push: vi.fn(),
  send: vi.fn(),
  entitlements: vi.fn(),
}));
vi.mock('@/i18n/navigation', () => ({
  useRouter: () => ({ push: calls.push }),
}));
vi.mock('@/lib/infra/supabase/browser-session', () => ({
  ensureFreshBrowserSession: vi.fn(),
}));
vi.mock('@/components/privacy/ai-consent-provider', () => ({
  useAiConsent: () => ({
    gate: { ensure: calls.consent, onRequired: calls.required },
  }),
}));
vi.mock('@/components/shared/responsive-modal', () => ({
  ResponsiveModal: ({ children }: { children: ReactNode }) => (
    <div role="dialog">{children}</div>
  ),
}));
vi.mock('@/components/billing/premium-guard-provider', () => ({
  usePremiumGuard: () => ({ locked: () => false, requirePremium: () => true }),
}));
vi.mock('@/lib/infra/telemetry/analytics/track', () => ({
  track: calls.track,
}));
vi.mock('../recording', () => ({ startRecording: calls.start }));
vi.mock('@/components/logging/input/composer/use-touch-sheet', () => ({
  useTouchSheet: () => false,
}));

const { MealInput } =
  await import('@/components/logging/input/composer/meal-input');
const userId = 'd88c14a5-a382-4ea2-9af1-0e2499a3d77a';
const reviewEpoch = 'cc20fcdf-a316-4a9c-9727-59c5103a7334';

function mount() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const composer = (date: string) => (
    <QueryClientProvider client={client}>
      <MealInput userId={userId} selectedDate={date} onSubmit={calls.submit} />
    </QueryClientProvider>
  );
  const { rerender } = render(composer('2026-12-29'));
  fireEvent.change(screen.getByRole('textbox'), {
    target: { value: 'coffee' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'open' }));
  return () => rerender(composer('2026-12-30'));
}

async function press(name: string) {
  const button = await screen.findByRole('button', { name });
  await act(async () => {
    fireEvent.click(button);
  });
}

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
  vi.stubGlobal('fetch', calls.send);
  calls.entitlements.mockResolvedValue(
    Response.json({ userId, purchasesEnabled: true, enforcementEnabled: false })
  );
  calls.send.mockImplementation(async (url, init) => {
    if (url === '/api/v1/account/entitlements') return calls.entitlements();
    if (init.method === 'GET')
      return Response.json({ userId, canShare: true, reviewEpoch });
    const input = JSON.parse(init.body);
    return Response.json({ text: 'bún bò', shared: input.shareForReview });
  });
  calls.start.mockImplementation(async (signal, finish) => {
    signal.addEventListener('abort', calls.close);
    return () => finish(Promise.resolve('sample-pcm'));
  });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it('offers pricing without asking a free or complimentary user to record', async () => {
  calls.send.mockResolvedValueOnce(new Response(null, { status: 402 }));
  mount();
  expect(await screen.findByText('error.paid')).toBeVisible();
  expect(calls.track).toHaveBeenCalledWith('voice_meal', {
    stage: 'failed',
    reason: 'paid',
  });
  await press('plans');
  expect(calls.push).toHaveBeenCalledWith(
    expect.stringContaining('/pricing?from=')
  );
  expect(calls.start).not.toHaveBeenCalled();
  expect(calls.consent).not.toHaveBeenCalled();
});

it.each([false, true])(
  'hides plans while purchases are unknown or off, complimentary %s',
  async (complimentary) => {
    const billing = Promise.withResolvers<Response>();
    calls.entitlements.mockReturnValue(billing.promise);
    calls.send.mockResolvedValueOnce(new Response(null, { status: 402 }));
    mount();
    expect(await screen.findByText('error.paid')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'plans' })).toBeNull();
    await act(async () => {
      billing.resolve(
        Response.json({ userId, complimentary, purchasesEnabled: false })
      );
    });
    expect(screen.queryByRole('button', { name: 'plans' })).toBeNull();
    expect(calls.consent).not.toHaveBeenCalled();
    expect(calls.start).not.toHaveBeenCalled();
    await press('cancel');
    expect(calls.push).not.toHaveBeenCalled();
  }
);

it.each([false, true])(
  'keeps an expired subscription in the composer after upload, purchases %s',
  async (purchasesEnabled) => {
    calls.entitlements.mockResolvedValue(
      Response.json({ userId, purchasesEnabled })
    );
    mount();
    await press('start');
    await press('stop');
    calls.send.mockResolvedValueOnce(new Response(null, { status: 402 }));
    await press('send');
    expect(calls.push).not.toHaveBeenCalled();
    expect(await screen.findByText('error.paid')).toBeVisible();
    if (purchasesEnabled) await press('plans');
    else {
      expect(screen.queryByRole('button', { name: 'plans' })).toBeNull();
      await press('cancel');
    }
    expect(calls.push).toHaveBeenCalledTimes(purchasesEnabled ? 1 : 0);
    expect(screen.getByRole('textbox')).toHaveValue('coffee');
    expect(calls.submit).not.toHaveBeenCalled();
    expect(calls.close).toHaveBeenCalledOnce();
  }
);

it('keeps the draft and microphone untouched when AI consent is declined', async () => {
  calls.consent.mockResolvedValueOnce(false);
  mount();
  await press('start');
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(calls.start).not.toHaveBeenCalled();
  expect(screen.getByRole('textbox')).toHaveValue('coffee');
  expect(calls.track).toHaveBeenCalledWith('voice_meal', {
    stage: 'cancelled',
  });
});

it.each([false, true])(
  'appends only edited text and never auto-submits, sharing %s',
  async (share) => {
    vi.stubGlobal('AbortSignal', class {});
    mount();
    await press('start');
    await press('stop');
    const checkbox = await screen.findByRole('checkbox');
    expect(checkbox).not.toBeChecked();
    expect(calls.send).toHaveBeenCalledOnce();
    if (share) fireEvent.click(checkbox);
    await press('send');
    const text = await screen.findByDisplayValue('bún bò');
    expect(calls.send).toHaveBeenCalledTimes(2);
    expect(JSON.parse(calls.send.mock.calls[1][1].body)).toEqual({
      userId,
      consent: VOICE_CONSENT,
      reviewEpoch,
      shareForReview: share,
      pcm: 'sample-pcm',
    });
    fireEvent.change(text, { target: { value: 'a'.repeat(500) } });
    expect(screen.getByRole('button', { name: 'use' })).toBeDisabled();
    fireEvent.change(text, { target: { value: 'bún bò không hành' } });
    await press('use');
    expect(screen.getByRole('textbox')).toHaveValue('coffee bún bò không hành');
    expect(calls.submit).not.toHaveBeenCalled();
    expect(calls.track).toHaveBeenCalledWith('voice_meal', {
      stage: 'used',
      edited: true,
    });
    expect(JSON.stringify(calls.track.mock.calls)).not.toMatch(
      /coffee|sample-pcm|bún bò/
    );
  }
);

it('does not carry a previous opt-in over to a retake', async () => {
  mount();
  await press('start');
  await press('stop');
  fireEvent.click(await screen.findByRole('checkbox'));
  await press('retry');
  await press('stop');
  expect(await screen.findByRole('checkbox')).not.toBeChecked();
  expect(calls.send).toHaveBeenCalledOnce();
});

it('does not offer sharing to an ineligible account', async () => {
  calls.send.mockResolvedValueOnce(
    Response.json({ userId, reviewEpoch: null, canShare: false })
  );
  mount();
  await press('start');
  await press('stop');
  expect(await screen.findByText('ready')).toBeVisible();
  expect(screen.queryByRole('checkbox')).toBeNull();
});

it('drops recording state on page exit', async () => {
  mount();
  await press('start');
  await screen.findByRole('button', { name: 'stop' });
  fireEvent(window, new Event('pagehide'));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(calls.close).toHaveBeenCalledOnce();
  expect(calls.send).toHaveBeenCalledOnce();
  expect(calls.submit).not.toHaveBeenCalled();
});

it('rejects an access response for another account before asking for audio', async () => {
  calls.send.mockResolvedValueOnce(
    Response.json({ userId: reviewEpoch, reviewEpoch: null, canShare: true })
  );
  mount();
  expect(await screen.findByText('error.network')).toBeVisible();
  await press('cancel');
  expect(calls.start).not.toHaveBeenCalled();
  expect(calls.track.mock.calls).toEqual([
    ['voice_meal', { stage: 'opened' }],
    ['voice_meal', { stage: 'failed', reason: 'network' }],
  ]);
});

function switchTabs() {
  const hidden = vi.spyOn(document, 'hidden', 'get');
  try {
    hidden.mockReturnValue(true);
    fireEvent(document, new Event('visibilitychange'));
    hidden.mockReturnValue(false);
    fireEvent(document, new Event('visibilitychange'));
  } finally {
    hidden.mockRestore();
  }
}

it('keeps the session while reading the consent policy in another tab', async () => {
  const consent = Promise.withResolvers<boolean>();
  calls.consent.mockReturnValueOnce(consent.promise);
  mount();
  await press('start');
  switchTabs();
  expect(calls.start).not.toHaveBeenCalled();
  expect(calls.track).not.toHaveBeenCalledWith('voice_meal', {
    stage: 'cancelled',
  });
  await act(async () => consent.resolve(true));
  expect(screen.getByRole('button', { name: 'stop' })).toBeVisible();
  expect(calls.start).toHaveBeenCalledOnce();
  await press('cancel');
  expect(screen.getByRole('textbox')).toHaveValue('coffee');
  expect(calls.send).toHaveBeenCalledOnce();
});

it('never requests a microphone if consent completes in a hidden tab', async () => {
  const consent = Promise.withResolvers<boolean>();
  calls.consent.mockReturnValueOnce(consent.promise);
  mount();
  await press('start');
  const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
  try {
    await act(async () => consent.resolve(true));
    expect(calls.start).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).toBeNull();
  } finally {
    hidden.mockRestore();
  }
});

it('aborts microphone startup when switching tabs after consent', async () => {
  const permission = Promise.withResolvers<() => void>();
  calls.start.mockReturnValueOnce(permission.promise);
  mount();
  await press('start');
  const [signal] = calls.start.mock.calls[0];
  switchTabs();
  expect(signal.aborted).toBe(true);
  await act(async () => permission.resolve(() => undefined));
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(calls.send).toHaveBeenCalledOnce();
});

it('stops a live microphone when switching tabs', async () => {
  mount();
  await press('start');
  switchTabs();
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(calls.close).toHaveBeenCalledOnce();
  expect(calls.send).toHaveBeenCalledOnce();
});

it('keeps a stopped clip unsent when switching tabs during decoding', async () => {
  const clip = Promise.withResolvers<string>();
  calls.start.mockImplementationOnce(
    async (_signal, finish) => () => finish(clip.promise)
  );
  mount();
  await press('start');
  await press('stop');
  expect(screen.getByText('preparing')).toBeVisible();
  switchTabs();
  await act(async () => clip.resolve('sample-pcm'));
  expect(screen.getByText('ready')).toBeVisible();
  expect(calls.send).toHaveBeenCalledOnce();
});

it('keeps stopped audio, pending transcription and edits while switching tabs', async () => {
  mount();
  await press('start');
  await press('stop');
  await screen.findByText('ready');
  switchTabs();
  expect(calls.send).toHaveBeenCalledOnce();
  const response = Promise.withResolvers<Response>();
  calls.send.mockReturnValueOnce(response.promise);
  await press('send');
  expect(screen.getByText('sending')).toBeVisible();
  switchTabs();
  expect(calls.send.mock.calls[1][1].signal.aborted).toBe(false);
  response.resolve(Response.json({ text: 'bún bò', shared: false }));
  const review = await screen.findByDisplayValue('bún bò');
  expect(screen.getByDisplayValue('coffee')).toBeVisible();
  fireEvent.change(review, { target: { value: 'bún bò không hành' } });
  switchTabs();
  await press('use');
  expect(screen.getByRole('textbox')).toHaveValue('coffee bún bò không hành');
  expect(calls.send).toHaveBeenCalledTimes(2);
  expect(calls.submit).not.toHaveBeenCalled();
});

it.each(['close', 'pagehide'])(
  'aborts a pending transcription on %s and ignores the late response',
  async (action) => {
    mount();
    await press('start');
    await press('stop');
    const response = Promise.withResolvers<Response>();
    calls.send.mockReturnValueOnce(response.promise);
    await press('send');
    switchTabs();
    if (action === 'close') await press('close');
    else fireEvent(window, new Event('pagehide'));
    expect(calls.send.mock.calls[1][1].signal.aborted).toBe(true);
    await act(async () => {
      response.resolve(Response.json({ text: 'bún bò', shared: false }));
    });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('textbox')).toHaveValue('coffee');
    expect(calls.send).toHaveBeenCalledTimes(2);
    expect(calls.submit).not.toHaveBeenCalled();
  }
);

it.each([false, true])(
  'protects the new day on rollover, transcript ready %s',
  async (transcribed) => {
    const nextDay = mount();
    await press('start');
    await press('stop');
    await screen.findByText('ready');
    if (transcribed) {
      await press('send');
      const review = await screen.findByDisplayValue('bún bò');
      fireEvent.change(review, { target: { value: 'bún bò không hành' } });
    }
    nextDay();
    expect(await screen.findByText('error.changed')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'use' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'send' })).toBeNull();
    if (transcribed)
      expect(screen.getByDisplayValue('bún bò không hành')).toHaveAttribute(
        'readonly'
      );
    expect(calls.send).toHaveBeenCalledTimes(transcribed ? 2 : 1);
    expect(calls.submit).not.toHaveBeenCalled();
    await press('close');
    expect(screen.queryByRole('dialog')).toBeNull();
  }
);

it('releases a live microphone without uploading when the date changes', async () => {
  const nextDay = mount();
  await press('start');
  await screen.findByRole('button', { name: 'stop' });
  nextDay();
  expect(await screen.findByText('error.changed')).toBeVisible();
  expect(calls.close).toHaveBeenCalledOnce();
  expect(calls.send).toHaveBeenCalledOnce();
  expect(calls.submit).not.toHaveBeenCalled();
  await press('close');
});
