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
import { AiConsentRow } from '@/components/settings/privacy/ai-consent-row';
import type { AiConsentGate } from '@/lib/domain/privacy/consent-gate';
import {
  AI_CONSENT_TEXT_DATE,
  type AiConsentStatus,
} from '@/lib/domain/privacy/consent-status';

const holder: { gate: AiConsentGate | null } = { gate: null };

function NextAiRequest() {
  const { gate } = useAiConsent();
  holder.gate = gate;
  return <p>{gate.consented ? 'goes out' : 'asks first'}</p>;
}

function renderRow(initialStatus: AiConsentStatus) {
  render(
    <AiConsentProvider initialStatus={initialStatus}>
      <AiConsentRow />
      <NextAiRequest />
    </AiConsentProvider>
  );
  return screen.getByRole('switch');
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((settle) => {
    resolve = settle;
  });
  return { promise, resolve };
}

beforeEach(() => {
  setAiProcessingConsent.mockReset();
  readAiProcessingConsent.mockReset();
  toastError.mockReset();
  holder.gate = null;
});
afterEach(cleanup);

describe('AiConsentRow — switching off', () => {
  it('shows a consent to an older text as on, where it can be withdrawn in one tap', async () => {
    setAiProcessingConsent.mockResolvedValue({ aiProcessingConsentedAt: null });
    const toggle = renderRow('outdated');
    expect(toggle).toBeChecked();

    await userEvent.click(toggle);

    expect(setAiProcessingConsent).toHaveBeenCalledExactlyOnceWith(false);
    expect(toggle).not.toBeChecked();
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });

  it('says it is turning off while saving, and holds AI requests until it knows', async () => {
    const save = deferred<{ aiProcessingConsentedAt: string | null }>();
    setAiProcessingConsent.mockReturnValueOnce(save.promise);
    const toggle = renderRow('current');

    await userEvent.click(toggle);

    expect(screen.getByRole('status')).toHaveTextContent('turningOff');
    expect(toggle).toBeDisabled();
    let sent: boolean | null = null;
    act(() => {
      void holder.gate?.ensure().then((ok) => {
        sent = ok;
      });
    });
    expect(sent).toBeNull();

    await act(async () => {
      save.resolve({ aiProcessingConsentedAt: null });
    });

    expect(screen.queryByRole('status')).toBeNull();
    expect(await screen.findByRole('alertdialog')).toBeInTheDocument();
    expect(sent).toBeNull();
  });

  it('restores the switch with a red line, not a toast, when the server still has it on', async () => {
    setAiProcessingConsent.mockRejectedValueOnce(new Error('rejected'));
    readAiProcessingConsent.mockResolvedValueOnce({
      aiProcessingConsentedAt: AI_CONSENT_TEXT_DATE.toISOString(),
    });
    const toggle = renderRow('current');

    await userEvent.click(toggle);

    expect(await screen.findByRole('alert')).toHaveTextContent('offFailed');
    expect(toggle).toBeChecked();
    expect(toggle).toBeEnabled();
    expect(toastError).not.toHaveBeenCalled();
    expect(screen.getByText('goes out')).toBeInTheDocument();
  });

  it('trusts the saved choice when the reply to a withdrawal was lost', async () => {
    setAiProcessingConsent.mockRejectedValueOnce(new Error('lost'));
    readAiProcessingConsent.mockResolvedValueOnce({
      aiProcessingConsentedAt: null,
    });
    const toggle = renderRow('current');

    await userEvent.click(toggle);

    await waitFor(() => expect(toggle).not.toBeChecked());
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByText('asks first')).toBeInTheDocument();
  });

  it('claims neither on nor off when it cannot check, pauses AI and offers a retry', async () => {
    setAiProcessingConsent.mockRejectedValueOnce(new Error('lost'));
    const read = deferred<{ aiProcessingConsentedAt: string | null }>();
    readAiProcessingConsent
      .mockRejectedValueOnce(new Error('offline'))
      .mockReturnValueOnce(read.promise);
    const toggle = renderRow('current');

    await userEvent.click(toggle);

    expect(await screen.findByRole('alert')).toHaveTextContent('unknown');
    expect(screen.queryByRole('switch')).toBeNull();
    expect(screen.getByText('asks first')).toBeInTheDocument();

    const check = screen.getByRole('button', { name: 'checkAgain' });
    await userEvent.click(check);
    expect(check).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByRole('alert')).toHaveTextContent('unknown');
    await userEvent.click(check);
    expect(readAiProcessingConsent).toHaveBeenCalledTimes(2);
    expect(setAiProcessingConsent).toHaveBeenCalledTimes(1);

    await act(async () => read.resolve({ aiProcessingConsentedAt: null }));

    expect(await screen.findByRole('switch')).not.toBeChecked();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('AiConsentRow — switching on', () => {
  it('opens the full notice and writes nothing until Continue', async () => {
    setAiProcessingConsent.mockResolvedValue({
      aiProcessingConsentedAt: AI_CONSENT_TEXT_DATE.toISOString(),
    });
    const toggle = renderRow('none');

    await userEvent.click(toggle);

    expect(await screen.findByRole('alertdialog')).toBeInTheDocument();
    expect(screen.getByText('shared')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'privacyLink' })).toBeVisible();
    expect(setAiProcessingConsent).not.toHaveBeenCalled();
    expect(toggle).not.toBeChecked();

    await userEvent.click(screen.getByRole('button', { name: 'continue' }));

    expect(setAiProcessingConsent).toHaveBeenCalledExactlyOnceWith(true);
    await waitFor(() => expect(toggle).toBeChecked());
  });

  it('leaves the switch off and writes nothing on Not now', async () => {
    const toggle = renderRow('none');

    await userEvent.click(toggle);
    await userEvent.click(
      await screen.findByRole('button', { name: 'notNow' })
    );

    expect(setAiProcessingConsent).not.toHaveBeenCalled();
    expect(toggle).not.toBeChecked();
  });
});
