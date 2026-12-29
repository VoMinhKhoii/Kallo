// @vitest-environment jsdom
import { act, render } from '@testing-library/react';
import { Activity } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type TurnstileState, useTurnstile } from '@/hooks/auth/use-turnstile';
import type { TurnstileRenderOptions } from '@/lib/infra/security/turnstile-script';
import {
  resetTurnstileLoader,
  TURNSTILE_ANSWER_DEADLINE_MS,
} from '@/lib/infra/security/turnstile-script';

let options: TurnstileRenderOptions | undefined;
const api = {
  render: vi.fn((_el: HTMLElement, opts: TurnstileRenderOptions) => {
    options = opts;
    return 'widget-1';
  }),
  reset: vi.fn(),
  remove: vi.fn(),
};

let state: TurnstileState;

function Host({ siteKey }: { siteKey: string | null }) {
  state = useTurnstile(siteKey, 'vi');
  return <div ref={state.containerRef} />;
}

async function mount(siteKey: string | null) {
  const view = render(<Host siteKey={siteKey} />);
  await act(async () => {});
  return view;
}

beforeEach(() => {
  vi.clearAllMocks();
  options = undefined;
  window.turnstile = api;
});

afterEach(() => {
  delete window.turnstile;
  resetTurnstileLoader();
});

describe('useTurnstile', () => {
  it('renders an invisible-unless-needed widget and holds its token', async () => {
    await mount('site-key');

    expect(api.render).toHaveBeenCalledTimes(1);
    expect(options).toMatchObject({
      sitekey: 'site-key',
      action: 'auth-email',
      appearance: 'interaction-only',
      language: 'vi',
    });
    expect(state.required).toBe(true);
    expect(state.token).toBeNull();

    act(() => options?.callback?.('tok-1'));
    expect(state.token).toBe('tok-1');
  });

  it('spends the token on reset and asks the widget for a fresh one', async () => {
    await mount('site-key');
    act(() => options?.callback?.('tok-1'));

    act(() => state.reset());

    expect(state.token).toBeNull();
    expect(api.reset).toHaveBeenCalledWith('widget-1');
  });

  it('drops an expired token and reports a failed check', async () => {
    await mount('site-key');
    act(() => options?.callback?.('tok-1'));

    act(() => options?.['expired-callback']?.());
    expect(state.token).toBeNull();

    act(() => options?.['error-callback']?.('300010'));
    expect(state.failed).toBe(true);
  });

  it('tracks when Cloudflare shows its checkbox', async () => {
    await mount('site-key');

    act(() => options?.['before-interactive-callback']?.());
    expect(state.interactive).toBe(true);
    act(() => options?.['after-interactive-callback']?.());
    expect(state.interactive).toBe(false);
  });

  it('stops waiting for a check that never answers, but not for a person at the checkbox', async () => {
    vi.useFakeTimers();
    try {
      await mount('site-key');
      act(() => options?.['before-interactive-callback']?.());
      act(() => vi.advanceTimersByTime(TURNSTILE_ANSWER_DEADLINE_MS * 2));
      expect(state.failed).toBe(false);

      act(() => options?.['after-interactive-callback']?.());
      act(() => vi.advanceTimersByTime(TURNSTILE_ANSWER_DEADLINE_MS));
      expect(state.failed).toBe(true);

      act(() => options?.callback?.('late'));
      expect(state).toMatchObject({ failed: false, token: 'late' });
    } finally {
      vi.useRealTimers();
    }
  });

  it('starts a retry from a clean slate, and lets a late checkbox hold the send', async () => {
    await mount('site-key');
    act(() => options?.['error-callback']?.('300010'));
    act(() => state.reset());
    expect(state.failed).toBe(false);

    act(() => options?.['error-callback']?.('300010'));
    act(() => options?.['before-interactive-callback']?.());
    expect(state).toMatchObject({ failed: false, interactive: true });
  });

  it('loads the script again when a retry follows a failed load', async () => {
    delete window.turnstile;
    vi.spyOn(console, 'error').mockImplementation(() => {});
    await mount('site-key');
    const script = () =>
      document.head.querySelector<HTMLScriptElement>(
        'script[src*="turnstile"]'
      );
    await act(async () => script()?.onerror?.(new Event('error')));
    expect(state.failed).toBe(true);
    expect(script()).toBeNull();

    act(() => state.reset());
    expect(script()).not.toBeNull();
    window.turnstile = api;
    await act(async () => script()?.onload?.(new Event('load')));
    act(() => options?.callback?.('tok-1'));
    expect(state).toMatchObject({ failed: false, token: 'tok-1' });
  });

  it('asks for the script again when the first request hung', async () => {
    delete window.turnstile;
    vi.useFakeTimers();
    try {
      await mount('site-key');
      const scripts = () =>
        document.head.querySelectorAll('script[src*="turnstile"]').length;
      const before = scripts();
      act(() => vi.advanceTimersByTime(TURNSTILE_ANSWER_DEADLINE_MS));
      expect(state.failed).toBe(true);

      act(() => state.reset());
      expect(scripts()).toBe(before + 1);
    } finally {
      vi.useRealTimers();
    }
  });

  it('forgets the checkbox of a page that was hidden and shown again', async () => {
    const page = (mode: 'visible' | 'hidden') => (
      <Activity mode={mode}>
        <Host siteKey="site-key" />
      </Activity>
    );
    const view = render(page('visible'));
    await act(async () => {});
    act(() => options?.['before-interactive-callback']?.());
    expect(state.interactive).toBe(true);

    await act(async () => view.rerender(page('hidden')));
    await act(async () => view.rerender(page('visible')));
    expect(state.interactive).toBe(false);
  });

  it('does nothing without a site key (local dev)', async () => {
    await mount(null);

    expect(api.render).not.toHaveBeenCalled();
    expect(state.required).toBe(false);
  });

  it('removes the widget on unmount', async () => {
    const view = await mount('site-key');

    view.unmount();

    expect(api.remove).toHaveBeenCalledWith('widget-1');
  });
});
