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
import userEvent from '@testing-library/user-event';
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
  guard: vi.fn(),
  paywall: vi.fn(),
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

vi.mock('@/components/billing/premium-guard-provider', () => ({
  usePremiumGuard: calls.guard,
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

function mount(quick?: { draft: string; sendLabel: string }) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const composer = (date: string, disabled = false) => (
    <QueryClientProvider client={client}>
      <MealInput
        userId={userId}
        selectedDate={date}
        quick={quick}
        onSubmit={calls.submit}
        disabled={disabled}
      />
    </QueryClientProvider>
  );
  const { rerender } = render(composer('2026-12-29'));
  fireEvent.change(screen.getByRole('textbox'), {
    target: { value: 'coffee' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'open' }));
  return {
    nextDay: () => rerender(composer('2026-12-30')),
    analyzing: (active: boolean) => rerender(composer('2026-12-29', active)),
  };
}

async function press(name: string) {
  const button = await screen.findByRole('button', { name });
  await act(async () => {
    fireEvent.click(button);
  });
}

async function recording() {
  await screen.findByRole('button', { name: 'send' });
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(screen.queryByRole('textbox')).toBeNull();
}

async function reachLimit() {
  await recording();
  await act(async () =>
    calls.start.mock.calls[0][1](Promise.resolve('sample-pcm'))
  );
}

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
  calls.guard.mockReturnValue({
    locked: () => false,
    requirePremium: () => true,
  });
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

it('dictates into a quick bar without analyzing or changing the saved Log draft', async () => {
  const key = `nham:meal-input-draft:${userId}:2026-12-29`;
  localStorage.setItem(key, 'Breakfast');
  mount({ draft: '', sendLabel: 'Send meal' });
  await recording();
  await press('send');
  const field = await screen.findByDisplayValue('coffee bún bò');
  expect(field).toHaveFocus();
  expect(calls.submit).not.toHaveBeenCalled();
  fireEvent.change(field, { target: { value: 'coffee bún bò không hành' } });
  fireEvent(window, new Event('beforeunload'));
  await press('Send meal');
  expect(calls.submit).toHaveBeenCalledOnce();
  expect(localStorage.getItem(key)).toBe('Breakfast');
  expect(localStorage.length).toBe(1);
});

function locked(mode: 'normal' | 'manual', free: boolean, sells = true) {
  calls.guard.mockReturnValue({
    locked: () => free,
    voiceLocked: sells,
    openPaywall: calls.paywall,
  });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MealInput userId={userId} mode={mode} onSubmit={calls.submit} />
    </QueryClientProvider>
  );
}

it.each([
  ['free', 'normal'],
  ['free', 'manual'],
  ['complimentary', 'normal'],
] as const)(
  'opens the paywall from the microphone for a %s account in %s mode',
  async (account, mode) => {
    locked(mode, account === 'free');
    await press('open');
    expect(calls.paywall).toHaveBeenCalledOnce();
    expect(calls.track.mock.calls).toEqual([
      ['voice_meal', { stage: 'opened' }],
      ['voice_meal', { stage: 'failed', reason: 'paid' }],
    ]);
    expect(calls.send).not.toHaveBeenCalledWith(
      '/api/v1/logging/voice',
      expect.anything()
    );
    expect(calls.start).not.toHaveBeenCalled();
    expect(calls.consent).not.toHaveBeenCalled();
  }
);

it.each([
  ['complimentary Premium', false, true],
  ['purchases off', true, false],
])('hides the microphone in manual mode with %s', (_, free, sells) => {
  locked('manual', free, sells);
  expect(screen.queryByRole('button', { name: 'open' })).toBeNull();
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
    await recording();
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
  await waitFor(() => expect(calls.consent).toHaveBeenCalledOnce());
  await screen.findByRole('textbox');
  expect(calls.start).not.toHaveBeenCalled();
  expect(screen.getByRole('textbox')).toHaveValue('coffee');
  expect(calls.track).toHaveBeenCalledWith('voice_meal', {
    stage: 'cancelled',
  });
});

it.each([false, true])(
  'one check appends to the editable meal without submitting, sharing %s',
  async (share) => {
    vi.stubGlobal('AbortSignal', class {});
    mount();
    await recording();
    expect(calls.consent).toHaveBeenCalledOnce();
    expect(calls.start).toHaveBeenCalledOnce();
    expect(screen.queryByRole('checkbox')).toBeNull();
    if (share) {
      await press('info');
      const optIn = screen.getByRole('checkbox');
      expect(optIn).not.toBeChecked();
      fireEvent.click(optIn);
      await press('info');
      expect(screen.getByText('sharing')).toBeVisible();
    }
    expect(calls.send).toHaveBeenCalledOnce();
    await press('send');
    const text = await screen.findByRole('textbox');
    expect(text).toHaveFocus();
    expect(text).toHaveValue('coffee bún bò');
    expect(calls.send).toHaveBeenCalledTimes(2);
    expect(JSON.parse(calls.send.mock.calls[1][1].body)).toEqual({
      userId,
      consent: VOICE_CONSENT,
      reviewEpoch,
      shareForReview: share,
      pcm: 'sample-pcm',
    });
    expect(calls.track).toHaveBeenCalledWith('voice_meal', { stage: 'used' });
    fireEvent.change(text, { target: { value: 'coffee bún bò không' } });
    fireEvent.change(text, { target: { value: 'coffee bún bò không hành' } });
    expect(text).toHaveValue('coffee bún bò không hành');
    expect(calls.submit).not.toHaveBeenCalled();
    expect(
      calls.track.mock.calls.filter(([, props]) => props.stage === 'edited')
    ).toHaveLength(1);
    expect(JSON.stringify(calls.track.mock.calls)).not.toMatch(
      /coffee|sample-pcm|bún bò/
    );
  }
);

it('shows an editor only when the draft would overflow and never silently truncates', async () => {
  mount();
  await recording();
  calls.send.mockResolvedValueOnce(
    Response.json({ text: 'a'.repeat(500), shared: false })
  );
  await press('send');
  expect(screen.getByRole('button', { name: 'use' })).toBeDisabled();
  const editor = screen.getByRole('textbox', { name: 'hint' });
  expect(editor).toHaveValue('a'.repeat(500));
  fireEvent.change(editor, { target: { value: 'hai quả trứng' } });
  await press('use');
  const field = screen.getByRole('textbox');
  expect(field).toHaveValue('coffee hai quả trứng');
  expect(calls.track).toHaveBeenCalledWith('voice_meal', { stage: 'edited' });
  fireEvent.change(field, { target: { value: 'coffee hai quả trứng ốp la' } });
  expect(
    calls.track.mock.calls.filter(([, props]) => props.stage === 'edited')
  ).toHaveLength(1);
  expect(calls.submit).not.toHaveBeenCalled();
});

it.each([{ isComposing: true }, { keyCode: 229 }])(
  'leaves an overflow correction intact on composing Escape %o',
  async (composition) => {
    mount();
    await recording();
    calls.send.mockResolvedValueOnce(
      Response.json({ text: 'a'.repeat(500), shared: false })
    );
    await press('send');
    const editor = screen.getByRole('textbox', { name: 'hint' });
    fireEvent.change(editor, { target: { value: 'phở bò tái' } });
    fireEvent.keyDown(editor, { key: 'Escape', ...composition });
    expect(screen.getByRole('textbox', { name: 'hint' })).toHaveValue(
      'phở bò tái'
    );
    expect(calls.close).not.toHaveBeenCalled();
    fireEvent.keyDown(editor, { key: 'Escape' });
    expect(screen.getByRole('textbox')).toHaveValue('coffee');
    expect(calls.close).toHaveBeenCalledOnce();
  }
);

it.each(['preparing', 'sending', 'review', 'failed'])(
  'keeps Escape available after keyboard submission during %s',
  async (stage) => {
    const user = userEvent.setup();
    const clip = Promise.withResolvers<string>();
    const response = Promise.withResolvers<Response>();
    calls.start.mockImplementationOnce(async (signal, finish) => {
      signal.addEventListener('abort', calls.close);
      return () => finish(clip.promise);
    });
    mount();
    await recording();
    if (stage !== 'preparing') calls.send.mockReturnValueOnce(response.promise);
    screen.getByRole('button', { name: 'send' }).focus();
    await user.keyboard('{Enter}');
    if (stage !== 'preparing')
      await act(async () => clip.resolve('sample-pcm'));
    if (stage === 'review' || stage === 'failed') {
      await act(async () =>
        response.resolve(
          stage === 'review'
            ? Response.json({ text: 'a'.repeat(500), shared: false })
            : new Response(null, { status: 429 })
        )
      );
    }
    if (stage === 'review')
      expect(screen.getByRole('textbox', { name: 'hint' })).toBeVisible();
    else
      expect(
        screen.getByText(stage === 'failed' ? 'error.limit' : stage)
      ).toBeVisible();
    await user.keyboard('{Enter}');
    expect(screen.queryByRole('button', { name: 'open' })).toBeNull();
    await user.keyboard('{Escape}');
    expect(screen.getByRole('button', { name: 'open' })).toHaveFocus();
    expect(screen.getByRole('textbox')).toHaveValue('coffee');
    expect(calls.close).toHaveBeenCalledOnce();
    if (stage === 'preparing')
      await act(async () => clip.resolve('sample-pcm'));
    expect(calls.send).toHaveBeenCalledTimes(stage === 'preparing' ? 1 : 2);
    if (stage === 'sending')
      expect(calls.send.mock.calls[1][1].signal.aborted).toBe(true);
    expect(calls.submit).not.toHaveBeenCalled();
  }
);

it('discards a take with Escape and resets sharing on the next mic tap', async () => {
  const user = userEvent.setup();
  mount();
  await recording();
  await press('info');
  await user.click(screen.getByRole('checkbox'));
  await user.keyboard('{Escape}');
  expect(screen.queryByRole('checkbox')).toBeNull();
  await user.keyboard('{Escape}');
  expect(calls.close).toHaveBeenCalledOnce();
  expect(screen.getByRole('textbox')).toHaveValue('coffee');
  await press('open');
  await recording();
  await press('info');
  expect(screen.getByRole('checkbox')).not.toBeChecked();
  expect(calls.send).toHaveBeenCalledTimes(2);
});

it('does not offer sharing to an ineligible account', async () => {
  calls.send.mockResolvedValueOnce(
    Response.json({ userId, reviewEpoch: null, canShare: false })
  );
  mount();
  await recording();
  await press('info');
  expect(screen.getByText('disclosure')).toBeVisible();
  expect(screen.queryByRole('checkbox')).toBeNull();
});

it('drops recording state on page exit', async () => {
  mount();
  await recording();
  fireEvent(window, new Event('pagehide'));
  expect(screen.getByRole('textbox')).toHaveValue('coffee');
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
  await waitFor(() => expect(calls.consent).toHaveBeenCalledOnce());
  switchTabs();
  expect(calls.start).not.toHaveBeenCalled();
  expect(calls.track).not.toHaveBeenCalledWith('voice_meal', {
    stage: 'cancelled',
  });
  await act(async () => consent.resolve(true));
  expect(screen.getByRole('button', { name: 'send' })).toBeVisible();
  expect(calls.start).toHaveBeenCalledOnce();
  await press('cancel');
  expect(screen.getByRole('textbox')).toHaveValue('coffee');
  expect(calls.send).toHaveBeenCalledOnce();
});

it('never requests a microphone if consent completes in a hidden tab', async () => {
  const consent = Promise.withResolvers<boolean>();
  calls.consent.mockReturnValueOnce(consent.promise);
  mount();
  await waitFor(() => expect(calls.consent).toHaveBeenCalledOnce());
  const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
  try {
    await act(async () => consent.resolve(true));
    expect(calls.start).not.toHaveBeenCalled();
    expect(screen.getByRole('textbox')).toHaveValue('coffee');
  } finally {
    hidden.mockRestore();
  }
});

it('aborts microphone startup when switching tabs after consent', async () => {
  const permission = Promise.withResolvers<() => void>();
  calls.start.mockReturnValueOnce(permission.promise);
  mount();
  await waitFor(() => expect(calls.start).toHaveBeenCalledOnce());
  const [signal] = calls.start.mock.calls[0];
  switchTabs();
  expect(signal.aborted).toBe(true);
  await act(async () => permission.resolve(() => undefined));
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(calls.send).toHaveBeenCalledOnce();
});

it('stops a live microphone when switching tabs', async () => {
  mount();
  await recording();
  switchTabs();
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(calls.close).toHaveBeenCalledOnce();
  expect(calls.send).toHaveBeenCalledOnce();
});

it('keeps a stopped clip unsent when switching tabs during decoding', async () => {
  const clip = Promise.withResolvers<string>();
  mount();
  await recording();
  act(() => {
    void calls.start.mock.calls[0][1](clip.promise);
  });
  expect(screen.getByText('preparing')).toBeVisible();
  switchTabs();
  await act(async () => clip.resolve('sample-pcm'));
  expect(screen.getByText('ready')).toBeVisible();
  expect(calls.send).toHaveBeenCalledOnce();
});

it('keeps an automatic stop local and a pending transcription alive on tab switches', async () => {
  mount();
  await reachLimit();
  expect(screen.getByText('ready')).toBeVisible();
  switchTabs();
  expect(calls.send).toHaveBeenCalledOnce();
  const response = Promise.withResolvers<Response>();
  calls.send.mockReturnValueOnce(response.promise);
  await press('send');
  expect(screen.getByText('sending')).toBeVisible();
  switchTabs();
  expect(calls.send.mock.calls[1][1].signal.aborted).toBe(false);
  response.resolve(Response.json({ text: 'bún bò', shared: false }));
  const draft = await screen.findByDisplayValue('coffee bún bò');
  fireEvent.change(draft, { target: { value: 'coffee bún bò không hành' } });
  switchTabs();
  expect(screen.getByRole('textbox')).toHaveValue('coffee bún bò không hành');
  expect(calls.send).toHaveBeenCalledTimes(2);
  expect(calls.submit).not.toHaveBeenCalled();
});

it.each(['close', 'pagehide'])(
  'aborts a pending transcription on %s and ignores the late response',
  async (action) => {
    mount();
    await recording();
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
    const { nextDay } = mount();
    await reachLimit();
    if (transcribed) {
      calls.send.mockResolvedValueOnce(
        Response.json({ text: 'a'.repeat(500), shared: false })
      );
      await press('send');
      const review = await screen.findByDisplayValue('a'.repeat(500));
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

it.each(['recording', 'ready', 'sending', 'editing'])(
  'shows an interruption and protects the draft when feed analysis starts during %s',
  async (stage) => {
    const { analyzing } = mount();
    const response = Promise.withResolvers<Response>();
    if (stage === 'recording') await recording();
    else await reachLimit();
    if (stage === 'sending') {
      calls.send.mockReturnValueOnce(response.promise);
      await press('send');
    }
    if (stage === 'editing') {
      calls.send.mockResolvedValueOnce(
        Response.json({ text: 'a'.repeat(500), shared: false })
      );
      await press('send');
      fireEvent.change(screen.getByRole('textbox', { name: 'hint' }), {
        target: { value: 'phở bò không hành' },
      });
    }
    analyzing(true);
    expect(screen.getByText('error.changed')).toBeVisible();
    expect(calls.close).toHaveBeenCalledOnce();
    expect(screen.queryByRole('button', { name: 'send' })).toBeNull();
    if (stage === 'sending') {
      expect(calls.send.mock.calls[1][1].signal.aborted).toBe(true);
      await act(async () =>
        response.resolve(Response.json({ text: 'bún bò', shared: false }))
      );
    }
    analyzing(false);
    expect(screen.getByText('error.changed')).toBeVisible();
    if (stage === 'editing') {
      expect(screen.getByRole('textbox', { name: 'copy' })).toHaveValue(
        'phở bò không hành'
      );
      expect(screen.getByRole('textbox', { name: 'copy' })).toHaveAttribute(
        'readonly'
      );
      expect(screen.queryByRole('button', { name: 'use' })).toBeNull();
    }
    await press('close');
    expect(screen.getByRole('textbox')).toHaveValue('coffee');
    expect(calls.send).toHaveBeenCalledTimes(
      ['sending', 'editing'].includes(stage) ? 2 : 1
    );
    expect(calls.submit).not.toHaveBeenCalled();
  }
);

it('releases a live microphone without uploading when the date changes', async () => {
  const { nextDay } = mount();
  await recording();
  nextDay();
  expect(await screen.findByText('error.changed')).toBeVisible();
  expect(calls.close).toHaveBeenCalledOnce();
  expect(calls.send).toHaveBeenCalledOnce();
  expect(calls.submit).not.toHaveBeenCalled();
  await press('close');
});

it('leaves the draft in place if the operating system declines the mic', async () => {
  calls.start.mockRejectedValueOnce(
    new DOMException('blocked', 'NotAllowedError')
  );
  mount();
  expect(await screen.findByText('error.permission')).toBeVisible();
  expect(screen.queryByRole('dialog')).toBeNull();
  await press('cancel');
  expect(screen.getByRole('textbox')).toHaveValue('coffee');
  expect(calls.send).toHaveBeenCalledOnce();
  expect(calls.submit).not.toHaveBeenCalled();
});

it('cancels access before the microphone or a consent dialog can appear', async () => {
  const access = Promise.withResolvers<Response>();
  calls.send.mockReturnValueOnce(access.promise);
  mount();
  await waitFor(() => expect(calls.send).toHaveBeenCalledOnce());
  await press('cancel');
  await act(async () =>
    access.resolve(Response.json({ userId, canShare: true, reviewEpoch }))
  );
  expect(calls.consent).not.toHaveBeenCalled();
  expect(calls.start).not.toHaveBeenCalled();
  expect(screen.getByRole('textbox')).toHaveValue('coffee');
});

it('never sends a confirmed clip after cancelling while the browser decodes it', async () => {
  const audio = Promise.withResolvers<string>();
  const finishOnce = vi.fn();
  calls.start.mockImplementationOnce(async (_signal, finish) => () => {
    finishOnce();
    return finish(audio.promise);
  });
  mount();
  await recording();
  const button = screen.getByRole('button', { name: 'send' });
  act(() => {
    fireEvent.click(button);
    fireEvent.click(button);
  });
  expect(finishOnce).toHaveBeenCalledOnce();
  await press('cancel');
  await act(async () => audio.resolve('sample-pcm'));
  expect(calls.send).toHaveBeenCalledOnce();
  expect(screen.getByRole('textbox')).toHaveValue('coffee');
});

it('aborts a pending transcript if the original text changes underneath it', async () => {
  const response = Promise.withResolvers<Response>();
  mount();
  await recording();
  calls.send.mockReturnValueOnce(response.promise);
  await press('send');
  fireEvent.change(screen.getByDisplayValue('coffee'), {
    target: { value: 'tea' },
  });
  expect(await screen.findByText('error.changed')).toBeVisible();
  expect(calls.send.mock.calls[1][1].signal.aborted).toBe(true);
  await act(async () =>
    response.resolve(Response.json({ text: 'fish', shared: false }))
  );
  await press('close');
  expect(screen.getByRole('textbox')).toHaveValue('tea');
  expect(calls.submit).not.toHaveBeenCalled();
});
