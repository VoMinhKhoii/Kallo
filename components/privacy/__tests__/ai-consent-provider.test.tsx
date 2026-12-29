// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { setAiProcessingConsent, readAiProcessingConsent, toastError } =
  vi.hoisted(() => ({
    setAiProcessingConsent: vi.fn(),
    readAiProcessingConsent: vi.fn(),
    toastError: vi.fn(),
  }));
vi.mock('@/lib/actions/privacy/ai-consent', () => ({
  setAiProcessingConsent,
  readAiProcessingConsent,
}));
vi.mock('sonner', () => ({ toast: { error: toastError } }));

import {
  AiConsentProvider,
  useAiConsent,
} from '@/components/privacy/ai-consent-provider';
import type { AiConsentGate } from '@/lib/domain/privacy/consent-gate';
import {
  AI_CONSENT_TEXT_DATE,
  type AiConsentStatus,
} from '@/lib/domain/privacy/consent-status';

/** Exposes the provider's gate to the test through a ref-like holder. */
function Probe({ onGate }: { onGate: (gate: AiConsentGate) => void }) {
  onGate(useAiConsent().gate);
  return null;
}

function renderProvider(initialStatus: AiConsentStatus) {
  const holder: { gate: AiConsentGate | null } = { gate: null };
  render(
    <AiConsentProvider initialStatus={initialStatus}>
      <Probe
        onGate={(gate) => {
          holder.gate = gate;
        }}
      />
    </AiConsentProvider>
  );
  return () => {
    if (!holder.gate) throw new Error('provider did not render');
    return holder.gate;
  };
}

beforeEach(() => {
  setAiProcessingConsent.mockReset();
  readAiProcessingConsent.mockReset();
  toastError.mockReset();
});

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((settle) => {
    resolve = settle;
  });
  return { promise, resolve };
}
afterEach(cleanup);

describe('AiConsentProvider', () => {
  it('lets a consented user straight through without asking', async () => {
    const gate = renderProvider('current');

    await expect(gate().ensure()).resolves.toBe(true);
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });

  it('asks once, records consent on Continue, and resolves true', async () => {
    setAiProcessingConsent.mockResolvedValue({
      aiProcessingConsentedAt: AI_CONSENT_TEXT_DATE.toISOString(),
    });
    const gate = renderProvider('none');

    let answer: Promise<boolean> = Promise.resolve(false);
    act(() => {
      answer = gate().ensure();
    });
    expect(await screen.findByRole('alertdialog')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'continue' }));

    await expect(answer).resolves.toBe(true);
    expect(setAiProcessingConsent).toHaveBeenCalledWith(true);
    // Consent is now on record: the next AI action is not asked again.
    await expect(gate().ensure()).resolves.toBe(true);
  });

  it('sends nothing and resolves false on Not now', async () => {
    const gate = renderProvider('none');

    let answer: Promise<boolean> = Promise.resolve(true);
    act(() => {
      answer = gate().ensure();
    });
    await userEvent.click(
      await screen.findByRole('button', { name: 'notNow' })
    );

    await expect(answer).resolves.toBe(false);
    expect(setAiProcessingConsent).not.toHaveBeenCalled();
  });

  it('re-asks when the server reports consent missing, and resolves with the answer', async () => {
    setAiProcessingConsent.mockResolvedValue({
      aiProcessingConsentedAt: AI_CONSENT_TEXT_DATE.toISOString(),
    });
    const gate = renderProvider('current');

    let answer: Promise<boolean> = Promise.resolve(false);
    act(() => {
      answer = gate().onRequired();
    });
    expect(await screen.findByRole('alertdialog')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'continue' }));

    // True lets the caller re-send the request the server refused.
    await expect(answer).resolves.toBe(true);
  });

  it('resolves a server re-ask false on Not now', async () => {
    const gate = renderProvider('current');

    let answer: Promise<boolean> = Promise.resolve(true);
    act(() => {
      answer = gate().onRequired();
    });
    await userEvent.click(
      await screen.findByRole('button', { name: 'notNow' })
    );

    await expect(answer).resolves.toBe(false);
    // The cached answer is forgotten: the next AI action asks again.
    act(() => {
      void gate().ensure();
    });
    expect(await screen.findByRole('alertdialog')).toBeInTheDocument();
  });

  it('asks someone who agreed to an older text once, then never again', async () => {
    setAiProcessingConsent.mockResolvedValue({
      aiProcessingConsentedAt: AI_CONSENT_TEXT_DATE.toISOString(),
    });
    const gate = renderProvider('outdated');
    expect(gate().consented).toBe(false);

    let answer: Promise<boolean> = Promise.resolve(false);
    act(() => {
      answer = gate().ensure();
    });
    await userEvent.click(
      await screen.findByRole('button', { name: 'continue' })
    );

    await expect(answer).resolves.toBe(true);
    expect(setAiProcessingConsent).toHaveBeenCalledExactlyOnceWith(true);
    await expect(gate().ensure()).resolves.toBe(true);
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });

  it('tells someone with an older consent what changed, and nobody else', async () => {
    const outdated = renderProvider('outdated');
    act(() => {
      void outdated().ensure();
    });
    expect(await screen.findByText('updated')).toBeInTheDocument();
    cleanup();

    const none = renderProvider('none');
    act(() => {
      void none().ensure();
    });
    await screen.findByRole('alertdialog');
    expect(screen.queryByText('updated')).toBeNull();
  });

  it('keeps the dialog open with a lasting error when the save fails, and retries only on Continue', async () => {
    setAiProcessingConsent.mockRejectedValueOnce(new Error('offline'));
    readAiProcessingConsent.mockResolvedValueOnce({
      aiProcessingConsentedAt: null,
    });
    const gate = renderProvider('none');
    let settled = false;
    act(() => {
      void gate()
        .ensure()
        .then(() => {
          settled = true;
        });
    });

    await userEvent.click(
      await screen.findByRole('button', { name: 'continue' })
    );

    expect(await screen.findByRole('alert')).toHaveTextContent('error');
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
    expect(toastError).not.toHaveBeenCalled();
    expect(settled).toBe(false);
    expect(gate().consented).toBe(false);
    expect(setAiProcessingConsent).toHaveBeenCalledOnce();

    setAiProcessingConsent.mockResolvedValueOnce({
      aiProcessingConsentedAt: AI_CONSENT_TEXT_DATE.toISOString(),
    });
    await userEvent.click(screen.getByRole('button', { name: 'continue' }));

    await waitFor(() => expect(settled).toBe(true));
    expect(setAiProcessingConsent).toHaveBeenCalledTimes(2);
    expect(gate().consented).toBe(true);
  });

  it('counts a lost save as a grant only when the server has it stored', async () => {
    setAiProcessingConsent.mockRejectedValueOnce(new Error('lost'));
    readAiProcessingConsent.mockResolvedValueOnce({
      aiProcessingConsentedAt: new Date().toISOString(),
    });
    const gate = renderProvider('none');
    let answer: Promise<boolean> = Promise.resolve(false);
    act(() => {
      answer = gate().ensure();
    });

    await userEvent.click(
      await screen.findByRole('button', { name: 'continue' })
    );

    await expect(answer).resolves.toBe(true);
    expect(readAiProcessingConsent).toHaveBeenCalledOnce();
  });

  it('keeps a review separate from a concurrent send and rejects an old saved choice', async () => {
    const gate = renderProvider('none');
    setAiProcessingConsent.mockResolvedValueOnce({
      aiProcessingConsentedAt: '2026-12-08T12:10:00.000Z',
    });
    let review!: Promise<boolean>;
    act(() => {
      review = gate().review();
    });
    await expect(gate().ensure()).resolves.toBe(false);
    await userEvent.click(screen.getByRole('button', { name: 'continue' }));
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(gate().consented).toBe(false);
    const later = screen.getByRole('button', { name: 'notNow' });
    expect(later).toHaveAttribute('data-variant', 'secondary');
    await userEvent.click(later);
    await expect(review).resolves.toBe(false);
  });

  it('locks both answers and Escape while saving, and writes once', async () => {
    const save = deferred<{ aiProcessingConsentedAt: string | null }>();
    setAiProcessingConsent.mockReturnValueOnce(save.promise);
    const gate = renderProvider('none');
    act(() => {
      void gate().ensure();
    });
    const proceed = await screen.findByRole('button', { name: 'continue' });

    await userEvent.click(proceed);
    await userEvent.click(proceed);
    await userEvent.keyboard('{Escape}');

    expect(proceed).toBeDisabled();
    expect(screen.getByRole('button', { name: 'notNow' })).toBeDisabled();
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
    expect(setAiProcessingConsent).toHaveBeenCalledOnce();

    await act(async () => {
      save.resolve({
        aiProcessingConsentedAt: AI_CONSENT_TEXT_DATE.toISOString(),
      });
    });
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
  });

  it('stops asking after a refusal until a new action, and lets the person review voluntarily', async () => {
    setAiProcessingConsent.mockResolvedValue({
      aiProcessingConsentedAt: AI_CONSENT_TEXT_DATE.toISOString(),
    });
    const gate = renderProvider('current');

    act(() => gate().onRefused());

    expect(gate().consented).toBe(false);
    expect(screen.queryByRole('alertdialog')).toBeNull();

    let reviewed: Promise<boolean> = Promise.resolve(false);
    act(() => {
      reviewed = gate().review();
    });
    await userEvent.click(
      await screen.findByRole('button', { name: 'continue' })
    );
    await expect(reviewed).resolves.toBe(true);
    expect(gate().consented).toBe(true);
  });
});
