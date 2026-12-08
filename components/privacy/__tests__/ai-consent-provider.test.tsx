import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { setAiProcessingConsent } = vi.hoisted(() => ({
  setAiProcessingConsent: vi.fn(),
}));
vi.mock('@/lib/actions/privacy/ai-consent', () => ({ setAiProcessingConsent }));

import {
  AiConsentProvider,
  useAiConsent,
} from '@/components/privacy/ai-consent-provider';
import { AiConsentRow } from '@/components/settings/privacy/ai-consent-row';
import type { AiConsentGate } from '@/lib/domain/privacy/consent-gate';
import type { AiConsentStatus } from '@/lib/domain/privacy/consent-version';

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
      <AiConsentRow />
    </AiConsentProvider>
  );
  return () => {
    if (!holder.gate) throw new Error('provider did not render');
    return holder.gate;
  };
}

beforeEach(() => {
  setAiProcessingConsent.mockReset();
});
afterEach(cleanup);

describe('AiConsentProvider', () => {
  it('lets a consented user straight through without asking', async () => {
    const gate = renderProvider('current');

    await expect(gate().ensure()).resolves.toBe(true);
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });

  it('asks once, records consent on Continue, and resolves true', async () => {
    setAiProcessingConsent.mockResolvedValue({
      aiProcessingConsentedAt: '2026-09-25T12:10:00.000Z',
    });
    const gate = renderProvider('none');

    let answer: Promise<boolean> = Promise.resolve(false);
    act(() => {
      answer = gate().ensure();
    });
    expect(await screen.findByRole('alertdialog')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'continue' }));

    await expect(answer).resolves.toBe(true);
    expect(setAiProcessingConsent).toHaveBeenCalledWith(true, 2);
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
      aiProcessingConsentedAt: '2026-09-25T12:10:00.000Z',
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
      aiProcessingConsentedAt: '2026-12-08T12:10:00.000Z',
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
    expect(setAiProcessingConsent).toHaveBeenCalledExactlyOnceWith(true, 2);
    await expect(gate().ensure()).resolves.toBe(true);
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });

  it('shows an older consent as on in settings, where it can be withdrawn', async () => {
    setAiProcessingConsent.mockResolvedValue({ aiProcessingConsentedAt: null });
    renderProvider('outdated');
    const toggle = screen.getByRole('switch');
    expect(toggle).toBeChecked();

    await userEvent.click(toggle);

    expect(setAiProcessingConsent).toHaveBeenCalledExactlyOnceWith(false, 2);
    expect(toggle).not.toBeChecked();
  });

  it('still asks for the new text after a withdrawal failed to save', async () => {
    setAiProcessingConsent.mockRejectedValue(new Error('offline'));
    const gate = renderProvider('outdated');
    const toggle = screen.getByRole('switch');

    await userEvent.click(toggle);

    expect(toggle).toBeChecked();
    expect(gate().consented).toBe(false);
  });
});
